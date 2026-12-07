// Tests for books: separate sets of expenses and budgets (one per business),
// saving and loading them, moving old data in, and importing backups.
import { describe, it, expect, beforeEach } from "vitest";
import { BookShelf, isShelfData, loadShelf, parseBackup, safeFileName } from "../src/books";
import type { KeyValueStore } from "../src/storage";
import type { Expense } from "../src/types";

/** A fake storage that keeps values in a Map, standing in for localStorage. */
class FakeStore implements KeyValueStore {
  values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

// Typed as Expense so "Food" is checked against the Category union
const lunch: Expense = { id: "a1", amountCents: 1250, category: "Food", date: "2026-12-01", description: "Lunch" };
const budget = { amountCents: 50000, startDate: "2026-12-01", endDate: "2026-12-31" };

let shelf: BookShelf;

beforeEach(() => {
  shelf = BookShelf.fresh();
});

describe("a new shelf", () => {
  it("starts with one empty book called My first book", () => {
    expect(shelf.list().map((b) => b.name)).toEqual(["My first book"]);
    expect(shelf.current().name).toBe("My first book");
    expect(shelf.current().tracker.getAll()).toEqual([]);
  });
});

describe("creating and switching books", () => {
  it("creates a book and opens it", () => {
    const shop = shelf.create("Shop");
    expect(shelf.current().id).toBe(shop.id);
    expect(shelf.list().length).toBe(2);
  });

  it("keeps each book's expenses and budget separate", () => {
    const first = shelf.current();
    first.tracker.add({ amountCents: 500, category: "Food", date: "2026-12-01", description: "Tea" });
    first.tracker.setBudget(budget);

    const shop = shelf.create("Shop");
    expect(shop.tracker.getAll()).toEqual([]);
    expect(shop.tracker.getBudget()).toBeNull();

    expect(shelf.switchTo(first.id)).toBe(true);
    expect(shelf.current().tracker.getAll().length).toBe(1);
  });

  it("returns false when switching to a book that does not exist", () => {
    expect(shelf.switchTo("no-such-id")).toBe(false);
  });

  it("trims spaces from names", () => {
    expect(shelf.create("  Farm  ").name).toBe("Farm");
  });

  it("refuses an empty name", () => {
    expect(() => shelf.create("   ")).toThrow("Enter a name for the book.");
  });

  it("refuses a name that is already used, ignoring capitals", () => {
    shelf.create("Shop");
    expect(() => shelf.create("shop")).toThrow('There is already a book called "shop".');
  });
});

describe("renaming and deleting books", () => {
  it("renames a book", () => {
    shelf.rename(shelf.current().id, "Home");
    expect(shelf.current().name).toBe("Home");
  });

  it("allows renaming a book to its own name in different capitals", () => {
    shelf.rename(shelf.current().id, "MY FIRST BOOK");
    expect(shelf.current().name).toBe("MY FIRST BOOK");
  });

  it("refuses to rename to another book's name", () => {
    const shop = shelf.create("Shop");
    expect(() => shelf.rename(shop.id, "My first book")).toThrow();
  });

  it("refuses to delete the last book", () => {
    expect(() => shelf.remove(shelf.current().id)).toThrow("You must keep at least one book.");
  });

  it("opens another book after deleting the open one", () => {
    const firstId = shelf.current().id;
    const shop = shelf.create("Shop");
    shelf.remove(shop.id);
    expect(shelf.current().id).toBe(firstId);
    expect(shelf.list().length).toBe(1);
  });
});

describe("saving and loading", () => {
  it("turns the shelf into plain data and back without losing anything", () => {
    shelf.current().tracker.add({ amountCents: 500, category: "Food", date: "2026-12-01", description: "Tea" });
    const shop = shelf.create("Shop");
    shop.tracker.setBudget(budget);

    const copy = new BookShelf(shelf.toData());
    expect(copy.list().map((b) => b.name)).toEqual(["My first book", "Shop"]);
    expect(copy.current().name).toBe("Shop");
    expect(copy.current().tracker.getBudget()).toEqual(budget);
  });

  it("checks that loaded data has the right shape", () => {
    const good = { books: [{ id: "b1", name: "Shop", expenses: [lunch], budget: null }], currentBookId: "b1" };
    expect(isShelfData(good)).toBe(true);
    expect(isShelfData({ ...good, books: [] })).toBe(false); // needs at least one book
    expect(isShelfData({ ...good, currentBookId: "b2" })).toBe(false); // open book must exist
    expect(isShelfData({ books: [{ ...good.books[0], expenses: [{ bad: 1 }] }], currentBookId: "b1" })).toBe(false);
    expect(isShelfData({ books: [{ ...good.books[0], budget: { amountCents: 5 } }], currentBookId: "b1" })).toBe(false);
  });
});

describe("loadShelf", () => {
  let store: FakeStore;

  beforeEach(() => {
    store = new FakeStore();
  });

  it("starts fresh when nothing is saved", () => {
    expect(loadShelf(store).list().map((b) => b.name)).toEqual(["My first book"]);
  });

  it("loads saved books", () => {
    store.setItem("shelf", JSON.stringify(shelf.toData()));
    expect(loadShelf(store).current().id).toBe(shelf.current().id);
  });

  it("keeps a copy of unreadable saved data instead of losing it", () => {
    store.setItem("shelf", "{broken");
    const loaded = loadShelf(store);
    expect(loaded.list().map((b) => b.name)).toEqual(["My first book"]);
    expect(store.getItem("shelf-unreadable")).toBe("{broken");
  });

  it("moves data saved before books existed into My first book, then removes the old keys", () => {
    store.setItem("expenses", JSON.stringify([lunch]));
    store.setItem("budget", JSON.stringify(budget));

    const loaded = loadShelf(store);
    expect(loaded.current().name).toBe("My first book");
    expect(loaded.current().tracker.getAll()).toEqual([lunch]);
    expect(loaded.current().tracker.getBudget()).toEqual(budget);

    // The moved data is saved under the new key and the old keys are gone
    expect(store.getItem("shelf")).not.toBeNull();
    expect(store.getItem("expenses")).toBeNull();
    expect(store.getItem("budget")).toBeNull();
  });
});

describe("backups", () => {
  it("makes a backup of the open book", () => {
    shelf.current().tracker.setBudget(budget);
    expect(shelf.backup()).toEqual({ name: "My first book", expenses: [], budget });
  });

  it("reads a book backup", () => {
    const text = JSON.stringify({ name: "Shop", expenses: [lunch], budget });
    expect(parseBackup(text, "file")).toEqual({ name: "Shop", expenses: [lunch], budget });
  });

  it("reads an older backup that is only a list of expenses, naming it after the file", () => {
    expect(parseBackup(JSON.stringify([lunch]), "expenses-2026-12-07")).toEqual({
      name: "expenses-2026-12-07",
      expenses: [lunch],
      budget: null,
    });
  });

  it("returns null for anything else", () => {
    expect(parseBackup("{not json", "file")).toBeNull();
    expect(parseBackup(JSON.stringify({ name: "Shop" }), "file")).toBeNull();
    expect(parseBackup(JSON.stringify([{ bad: 1 }]), "file")).toBeNull();
  });

  it("imports a backup as a new book with fresh ids and opens it", () => {
    const book = shelf.importBackup({ name: "Shop", expenses: [lunch], budget });
    expect(shelf.current().id).toBe(book.id);
    expect(book.tracker.getAll()[0].description).toBe("Lunch");
    expect(book.tracker.getAll()[0].id).not.toBe("a1");
    expect(book.tracker.getBudget()).toEqual(budget);
  });

  it("adds a number when an imported book's name is already used", () => {
    shelf.importBackup({ name: "My first book", expenses: [], budget: null });
    shelf.importBackup({ name: "My first book", expenses: [], budget: null });
    expect(shelf.list().map((b) => b.name)).toEqual(["My first book", "My first book (2)", "My first book (3)"]);
  });
});

describe("safeFileName", () => {
  it("replaces characters that file names cannot contain", () => {
    expect(safeFileName('Shop: "Main" / Branch?')).toBe("Shop- -Main- - Branch-");
  });

  it("uses book when nothing is left", () => {
    expect(safeFileName("   ")).toBe("book");
  });
});
