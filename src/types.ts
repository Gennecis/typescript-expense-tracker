// The data model: the shapes of the data the app works with.
// These types only exist while compiling; they help the compiler catch mistakes.

/**
 * The only categories an expense can have. Because this is a union type,
 * the compiler rejects a typo like "Fod" anywhere in the code.
 */
export type Category = "Food" | "Transport" | "Bills" | "Entertainment" | "Other";

/** Every category, in the order the page shows them. */
export const CATEGORIES: Category[] = ["Food", "Transport", "Bills", "Entertainment", "Other"];

/** One recorded expense. */
export interface Expense {
  id: string; // unique id, used to find the expense when editing or deleting
  amountCents: number; // the amount in whole kobo (12.50 naira is 1250)
  category: Category; // must be one of the categories above
  date: string; // the day it was spent, written as "YYYY-MM-DD"
  description: string; // a short note, like "Lunch with Sam"
}

/**
 * A spending limit for a period between two dates, for example
 * 500,000 naira from 1 December 2026 to 31 May 2027.
 */
export interface Budget {
  amountCents: number; // the limit in whole kobo
  startDate: string; // the first day, written as "YYYY-MM-DD"
  endDate: string; // the last day, written as "YYYY-MM-DD"
}

/**
 * An expense before it has an id. Omit<> builds a new type from Expense
 * with the "id" field removed, so the form does not have to invent one.
 */
export type NewExpense = Omit<Expense, "id">;

/**
 * One book as it is saved: a separate set of expenses and its own budget,
 * for example one per business.
 */
export interface BookData {
  id: string; // unique id, used to switch between books
  name: string; // the name the user chose, like "Shop"
  expenses: Expense[];
  budget: Budget | null; // null means this book has no budget
}

/** Everything the app saves: all the books and which one is open. */
export interface ShelfData {
  books: BookData[];
  currentBookId: string;
}

/**
 * A backup of one book, as downloaded by "Export to JSON". It has no id,
 * because an imported backup always becomes a new book with a new id.
 */
export type BookBackup = Omit<BookData, "id">;
