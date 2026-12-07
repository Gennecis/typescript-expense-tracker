// Books: separate sets of expenses, each with its own budget, so a user with
// several businesses can keep each one's money apart. The BookShelf class
// holds every book and knows which one is open. This file also loads the
// saved books, moves in data saved before books existed, and reads backups.
import { ExpenseTracker } from "./tracker";
import type { BookBackup, BookData, ShelfData } from "./types";
import { loadData, saveData, isBudget, isExpenseList } from "./storage";
import type { KeyValueStore } from "./storage";

/** One book while the app is running: its name and a tracker for its money. */
export interface Book {
  id: string;
  name: string;
  tracker: ExpenseTracker;
}

/** The name given to the first book. */
const FIRST_BOOK_NAME = "My first book";

/** Manages all the books and which one is open. */
export class BookShelf {
  private books: Book[];
  private currentId: string;

  /**
   * Builds a shelf from saved data. The data must already be checked with
   * isShelfData, so it has at least one book and a valid open book.
   * @param data the saved books and the id of the open one
   */
  constructor(data: ShelfData) {
    // Give each saved book its own tracker, filled with its expenses and budget
    this.books = data.books.map((b) => ({
      id: b.id,
      name: b.name,
      tracker: new ExpenseTracker(b.expenses, b.budget),
    }));
    this.currentId = data.currentBookId;
  }

  /**
   * Makes a shelf with one empty book. "static" means it is called on the
   * class itself, like BookShelf.fresh(), not on a shelf.
   * @returns the new shelf
   */
  static fresh(): BookShelf {
    const id = crypto.randomUUID();
    return new BookShelf({
      books: [{ id, name: FIRST_BOOK_NAME, expenses: [], budget: null }],
      currentBookId: id,
    });
  }

  /**
   * Gets the open book.
   * @returns the open book
   */
  current(): Book {
    // The constructor and remove() make sure the open book always exists,
    // so the ! (not undefined) is safe here
    return this.books.find((b) => b.id === this.currentId)!;
  }

  /**
   * Lists every book's id and name, in the order they were made.
   * @returns the ids and names
   */
  list(): { id: string; name: string }[] {
    return this.books.map((b) => ({ id: b.id, name: b.name }));
  }

  /**
   * Opens a different book.
   * @param id the id of the book to open
   * @returns true if the book exists and is now open
   */
  switchTo(id: string): boolean {
    if (!this.books.some((b) => b.id === id)) {
      return false;
    }
    this.currentId = id;
    return true;
  }

  /**
   * Checks a book name and returns it without spaces at the ends.
   * Throws an Error with a message for the user if the name cannot be used.
   * @param name the name the user typed
   * @param ignoreId a book to leave out of the duplicate check (the one being renamed)
   * @returns the cleaned-up name
   */
  private checkName(name: string, ignoreId: string | null): string {
    const clean = name.trim();
    if (clean === "") {
      throw new Error("Enter a name for the book.");
    }
    // Compare in lower case so "Shop" and "shop" count as the same name
    const taken = this.books.some(
      (b) => b.id !== ignoreId && b.name.toLowerCase() === clean.toLowerCase(),
    );
    if (taken) {
      throw new Error(`There is already a book called "${clean}".`);
    }
    return clean;
  }

  /**
   * Adds an empty book and opens it.
   * @param name the new book's name
   * @returns the new book
   */
  create(name: string): Book {
    const book: Book = {
      id: crypto.randomUUID(),
      name: this.checkName(name, null),
      tracker: new ExpenseTracker(),
    };
    this.books.push(book);
    this.currentId = book.id;
    return book;
  }

  /**
   * Changes a book's name.
   * @param id the id of the book to rename
   * @param name the new name
   */
  rename(id: string, name: string): void {
    const book = this.books.find((b) => b.id === id);
    if (book !== undefined) {
      book.name = this.checkName(name, id);
    }
  }

  /**
   * Deletes a book and everything in it. If it was open, the first other book opens.
   * @param id the id of the book to delete
   */
  remove(id: string): void {
    if (this.books.length === 1) {
      throw new Error("You must keep at least one book.");
    }
    this.books = this.books.filter((b) => b.id !== id);
    if (this.currentId === id) {
      this.currentId = this.books[0].id;
    }
  }

  /**
   * Finds a free name by adding a number: "Shop" -> "Shop (2)" -> "Shop (3)".
   * This function is recursive: if a name is taken, it calls itself to try
   * the next number, and it stops (the "base case") when a name is free.
   * @param name the name wanted
   * @param number which try this is: 1 means the plain name, 2 means "name (2)", and so on
   * @returns the name, or the name with the first free number
   */
  private uniqueName(name: string, number = 1): string {
    // The first try is the plain name; later tries add the number
    const candidate = number === 1 ? name : `${name} (${number})`;
    const taken = this.books.some((b) => b.name.toLowerCase() === candidate.toLowerCase());
    // Base case: the name is free, so stop and return it
    if (!taken) {
      return candidate;
    }
    // Recursive case: try again with the next number
    return this.uniqueName(name, number + 1);
  }

  /**
   * Adds a backup as a new book and opens it. It never replaces an existing
   * book; the expenses get new ids so they cannot clash with any others.
   * @param backup the backup read by parseBackup
   * @returns the new book
   */
  importBackup(backup: BookBackup): Book {
    const expenses = backup.expenses.map((e) => ({ ...e, id: crypto.randomUUID() }));
    const book: Book = {
      id: crypto.randomUUID(),
      name: this.uniqueName(backup.name.trim() || "Imported book"),
      tracker: new ExpenseTracker(expenses, backup.budget),
    };
    this.books.push(book);
    this.currentId = book.id;
    return book;
  }

  /**
   * Makes a backup of the open book for "Export to JSON".
   * @returns the open book's name, expenses and budget
   */
  backup(): BookBackup {
    const book = this.current();
    return { name: book.name, expenses: book.tracker.getAll(), budget: book.tracker.getBudget() };
  }

  /**
   * Turns the shelf into plain data that can be saved as JSON.
   * @returns every book and the id of the open one
   */
  toData(): ShelfData {
    return {
      books: this.books.map((b) => ({
        id: b.id,
        name: b.name,
        expenses: b.tracker.getAll(),
        budget: b.tracker.getBudget(),
      })),
      currentBookId: this.currentId,
    };
  }
}

/**
 * Checks that an unknown value is one saved book.
 * @param value anything, usually data read from storage
 * @returns true if it is valid BookData
 */
function isBookData(value: unknown): value is BookData {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const b = value as Record<string, unknown>;
  return (
    typeof b.id === "string" &&
    typeof b.name === "string" &&
    isExpenseList(b.expenses) &&
    (b.budget === null || isBudget(b.budget))
  );
}

/**
 * Checks that an unknown value is the saved shelf: at least one valid book,
 * and an open book that really exists.
 * @param value anything, usually data read from storage
 * @returns true if it is valid ShelfData
 */
export function isShelfData(value: unknown): value is ShelfData {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const s = value as Record<string, unknown>;
  return (
    Array.isArray(s.books) &&
    s.books.length > 0 &&
    s.books.every(isBookData) &&
    s.books.some((b: BookData) => b.id === s.currentBookId)
  );
}

/**
 * Loads the saved books. Data saved before books existed (under the old
 * "expenses" and "budget" keys) is moved into "My first book", saved under
 * the new key, and the old keys are removed.
 * @param store where to load from (localStorage in the browser)
 * @returns the loaded shelf, or a fresh one if nothing is saved
 */
export function loadShelf(store: KeyValueStore): BookShelf {
  const saved = loadData(store, "shelf", isShelfData, null);
  if (saved !== null) {
    return new BookShelf(saved);
  }

  // Saved books that cannot be read would be overwritten by the next save,
  // so keep a copy under another key first; it can still be recovered by hand
  const unreadable = store.getItem("shelf");
  if (unreadable !== null) {
    store.setItem("shelf-unreadable", unreadable);
  }

  const shelf = BookShelf.fresh();

  // Move in old data, if there is any
  if (store.getItem("expenses") !== null || store.getItem("budget") !== null) {
    const first = shelf.current();
    first.tracker = new ExpenseTracker(
      loadData(store, "expenses", isExpenseList, []),
      loadData(store, "budget", isBudget, null),
    );
    saveData(store, "shelf", shelf.toData());
    store.removeItem("expenses");
    store.removeItem("budget");
  }
  return shelf;
}

/**
 * Reads a backup file's text. Accepts a book backup ({ name, expenses, budget })
 * or an older backup that is only a list of expenses.
 * @param text the file's contents
 * @param fileName the file's name without ".json", used to name an older backup
 * @returns the backup, or null if the text is not a valid backup
 */
export function parseBackup(text: string, fileName: string): BookBackup | null {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return null; // not JSON at all
  }

  // Older backups were just a list of expenses
  if (isExpenseList(value)) {
    return { name: fileName, expenses: value, budget: null };
  }

  if (typeof value !== "object" || value === null) {
    return null;
  }
  const b = value as Record<string, unknown>;

  // Each check also tells TypeScript the field's type for the return below
  if (typeof b.name !== "string" || !isExpenseList(b.expenses)) {
    return null;
  }
  if (b.budget !== null && !isBudget(b.budget)) {
    return null;
  }
  return { name: b.name, expenses: b.expenses, budget: b.budget };
}

/**
 * Makes a book name safe to use in a file name by replacing the characters
 * that Windows and other systems do not allow, like / : * ? " < > |
 * @param name the book's name
 * @returns the safe name, or "book" if nothing is left
 */
export function safeFileName(name: string): string {
  const safe = name.replace(/[\\/:*?"<>|]/g, "-").trim();
  return safe === "" ? "book" : safe;
}
