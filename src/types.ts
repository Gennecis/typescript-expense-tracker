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
  amountCents: number; // the amount in whole cents (12.50 dollars is 1250)
  category: Category; // must be one of the categories above
  date: string; // the day it was spent, written as "YYYY-MM-DD"
  description: string; // a short note, like "Lunch with Sam"
}

/**
 * An expense before it has an id. Omit<> builds a new type from Expense
 * with the "id" field removed, so the form does not have to invent one.
 */
export type NewExpense = Omit<Expense, "id">;
