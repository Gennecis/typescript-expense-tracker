// @vitest-environment jsdom
// Tests the whole page in a simulated browser: loads index.html and main.ts,
// then clicks and types like a user. The steps run in order in one test,
// because the page script can only be loaded once.
import { it, expect } from "vitest";
// "?raw" asks Vite for the file's text instead of running it
import html from "../index.html?raw";
import { formatDate, monthTitle, today } from "../src/dates";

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

it("moves old data into a book, keeps books separate, edits the budget and labels filters", async () => {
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

  // --- Budget card: set, edit, cancel ---

  /** @returns true if the element with this id is hidden */
  const hidden = (id: string) => $(id).hidden;

  // No budget yet: the form shows, with no Edit or Cancel
  expect(hidden("budget-form")).toBe(false);
  expect(hidden("budget-actions")).toBe(true);
  expect(hidden("cancel-budget")).toBe(true);
  expect($("budget-submit").textContent).toBe("Set budget");

  // Set a budget: the form hides, Edit and Remove show
  $("budget-amount").value = "1000";
  $("budget-start").value = "01/12/2026";
  $("budget-end").value = "31/12/2026";
  submit("budget-form");
  expect(hidden("budget-form")).toBe(true);
  expect(hidden("budget-actions")).toBe(false);
  expect(hidden("remove-budget")).toBe(false);

  // Edit: the form opens filled in, with Save changes and Cancel
  $("edit-budget").click();
  expect(hidden("budget-form")).toBe(false);
  expect(hidden("budget-actions")).toBe(true);
  expect($("budget-amount").value).toBe("1000.00");
  expect($("budget-end").value).toBe("31/12/2026");
  expect($("budget-submit").textContent).toBe("Save changes");
  expect(hidden("cancel-budget")).toBe(false);

  // Save a new amount
  $("budget-amount").value = "2500";
  submit("budget-form");
  expect(hidden("budget-form")).toBe(true);
  expect($("budget").textContent).toBe("₦2,500.00");

  // Cancel throws away changes and puts the saved values back
  $("edit-budget").click();
  $("budget-amount").value = "9";
  $("cancel-budget").click();
  expect(hidden("budget-form")).toBe(true);
  expect($("budget").textContent).toBe("₦2,500.00");
  $("edit-budget").click();
  expect($("budget-amount").value).toBe("2500.00");
  $("cancel-budget").click();

  // Remove: back to the empty form with Set budget
  $("remove-budget").click();
  expect(hidden("budget-form")).toBe(false);
  expect($("budget-submit").textContent).toBe("Set budget");

  // --- Labels saying what the filters show ---
  const [year, month] = today().split("-").map(Number);
  expect($("bars-filter").textContent).toBe(`(${monthTitle(year, month)}, all categories)`);
  expect($("list-filter").textContent).toBe(`(${monthTitle(year, month)}, all categories)`);

  $("clear-filters").click();
  $("filter-category").value = "Food";
  $("filter-category").dispatchEvent(new Event("change"));
  expect($("bars-filter").textContent).toBe("(all months, Food)");
  expect($("list-filter").textContent).toBe("(all months, Food)");
});
