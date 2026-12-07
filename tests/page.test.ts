// @vitest-environment jsdom
// Tests the whole page in a simulated browser: loads index.html and main.ts,
// then clicks and types like a user. The steps run in order in one test,
// because the page script can only be loaded once.
import { it, expect } from "vitest";
// "?raw" asks Vite for the file's text instead of running it
import html from "../index.html?raw";
import { formatDate, today } from "../src/dates";

/**
 * Finds an element on the page by id.
 * @param id the element's id
 * @returns the element, typed as an input so .value can be used
 */
function $(id: string): HTMLInputElement {
  return document.getElementById(id) as HTMLInputElement;
}

/** @returns the descriptions shown in the expense list */
function shownExpenses(): string[] {
  return [...document.querySelectorAll("#expense-list strong")].map((e) => e.textContent ?? "");
}

/** @returns the book names in the book list */
function bookNames(): string[] {
  return [...$("book-select").querySelectorAll("option")].map((o) => o.textContent ?? "");
}

/**
 * Submits a form the way pressing its submit button would.
 * @param id the form's id
 */
function submit(id: string): void {
  $(id).dispatchEvent(new Event("submit", { cancelable: true }));
}

it("moves old data into a book and keeps books separate", async () => {
  // Data saved by the app before books existed
  const tea = { id: "t1", amountCents: 500, category: "Food", date: today(), description: "Tea" };
  localStorage.setItem("expenses", JSON.stringify([tea]));

  // Load the page
  document.body.innerHTML = html.slice(html.indexOf("<main>"), html.indexOf("</main>") + 7);
  await import("../src/main");

  // The old expense is now in My first book, and the old key is gone
  expect(bookNames()).toEqual(["My first book"]);
  expect(shownExpenses()).toEqual(["Tea"]);
  expect(localStorage.getItem("expenses")).toBeNull();
  expect((document.getElementById("delete-book") as HTMLButtonElement).disabled).toBe(true);

  // Create a second book; it opens empty
  $("new-book").click();
  $("book-name").value = "Shop";
  submit("book-form");
  expect(bookNames()).toEqual(["My first book", "Shop"]);
  expect(shownExpenses()).toEqual([]);

  // Add an expense to Shop
  $("amount").value = "2000";
  $("description").value = "Shelves";
  $("date").value = formatDate(today());
  submit("expense-form");
  expect(shownExpenses()).toEqual(["Shelves"]);

  // A duplicate name is refused with a message
  $("new-book").click();
  $("book-name").value = "my first book";
  submit("book-form");
  expect($("book-error").textContent).toBe('There is already a book called "my first book".');
  $("cancel-book").click();

  // Switch back: only the first book's expense shows
  const firstId = $("book-select").querySelector("option")!.value;
  $("book-select").value = firstId;
  $("book-select").dispatchEvent(new Event("change"));
  expect(shownExpenses()).toEqual(["Tea"]);

  // Everything is saved under one key with both books
  const saved = JSON.parse(localStorage.getItem("shelf")!);
  expect(saved.books.length).toBe(2);
  expect(saved.currentBookId).toBe(firstId);
});
