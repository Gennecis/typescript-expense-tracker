// Saving and loading data as JSON text. In the browser this uses localStorage,
// so expenses are still there after the page is closed and reopened.
// Anything loaded is checked before use, because saved data can be old or broken.
import { CATEGORIES } from "./types";
import type { Budget, Category, Expense } from "./types";
import { MAX_CENTS } from "./money";
import { isStoredDate } from "./dates";

/**
 * Anything that can store text under a key. The browser's localStorage
 * already has these three methods, and the tests use a fake one.
 */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Saves any value as JSON text. <T> makes this a generic function:
 * it works for a list of expenses, a number, or any other type.
 * @param store where to save (localStorage in the browser)
 * @param key the name to save the value under
 * @param data the value to save
 */
export function saveData<T>(store: KeyValueStore, key: string, data: T): void {
  store.setItem(key, JSON.stringify(data));
}

/**
 * Loads a value saved by saveData, or returns a fallback if it is missing or invalid.
 * @param store where to load from (localStorage in the browser)
 * @param key the name the value was saved under
 * @param isValid a check that the loaded value really has type T
 * @param fallback the value to use when nothing valid is saved
 * @returns the loaded value, or the fallback
 */
export function loadData<T>(
  store: KeyValueStore,
  key: string,
  isValid: (value: unknown) => value is T,
  fallback: T,
): T {
  const text = store.getItem(key);
  if (text === null) {
    return fallback; // nothing has been saved yet
  }

  try {
    // JSON.parse gives back "unknown" data, so it must be checked before use
    const value: unknown = JSON.parse(text);
    return isValid(value) ? value : fallback;
  } catch {
    return fallback; // the saved text was not valid JSON
  }
}

/**
 * Checks that an unknown value is an allowed amount: whole kobo, more than
 * zero and no more than the maximum.
 * @param value anything
 * @returns true if it is an allowed amount
 */
function isAmount(value: unknown): boolean {
  return Number.isInteger(value) && (value as number) > 0 && (value as number) <= MAX_CENTS;
}

/**
 * Checks that an unknown value is a real date in the stored "YYYY-MM-DD" form.
 * @param value anything
 * @returns true if it is a stored date
 */
function isDate(value: unknown): boolean {
  return typeof value === "string" && isStoredDate(value);
}

/**
 * Checks that an unknown value has every field of an Expense with the right type.
 * The return type "value is Expense" tells the compiler that after this check
 * returns true, the value can be used as an Expense.
 * @param value anything, usually data read from storage
 * @returns true if the value is a valid Expense
 */
export function isExpense(value: unknown): value is Expense {
  // It must be a real object (typeof null is also "object", so check for null)
  if (typeof value !== "object" || value === null) {
    return false;
  }

  // Look at the fields without trusting them yet
  const e = value as Record<string, unknown>;

  return (
    typeof e.id === "string" &&
    isAmount(e.amountCents) && // whole kobo, above zero, not too large
    CATEGORIES.includes(e.category as Category) && // must be a known category
    isDate(e.date) && // a real date like "2026-12-07"
    typeof e.description === "string"
  );
}

/**
 * Checks that an unknown value is an array where every item is an Expense.
 * @param value anything, usually data read from storage
 * @returns true if the value is a valid list of expenses
 */
export function isExpenseList(value: unknown): value is Expense[] {
  return Array.isArray(value) && value.every(isExpense);
}

/**
 * Checks that an unknown value is a valid Budget.
 * @param value anything, usually data read from storage
 * @returns true if the value is a valid Budget
 */
export function isBudget(value: unknown): value is Budget {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const b = value as Record<string, unknown>;

  return (
    isAmount(b.amountCents) && // whole kobo, above zero, not too large
    isDate(b.startDate) &&
    isDate(b.endDate) &&
    (b.endDate as string) >= (b.startDate as string) // the period cannot end before it starts
  );
}
