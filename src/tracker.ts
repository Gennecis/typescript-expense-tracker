// The ExpenseTracker class keeps the list of expenses and the monthly budget,
// and does all the calculations. It knows nothing about the web page.
import { CATEGORIES } from "./types";
import type { Category, Expense, NewExpense } from "./types";

/** Manages a list of expenses and a monthly budget. */
export class ExpenseTracker {
  // "private" means only code inside this class can touch these fields
  private expenses: Expense[];
  private budgetCents: number;

  /**
   * Creates a tracker, optionally starting with saved expenses and budget.
   * @param expenses expenses loaded from storage (empty by default)
   * @param budgetCents the monthly budget in cents (0 means no budget)
   */
  constructor(expenses: Expense[] = [], budgetCents: number = 0) {
    // Copy the array so changes here do not affect the caller's array
    this.expenses = [...expenses];
    this.budgetCents = budgetCents;
  }

  /**
   * Adds a new expense and gives it a unique id.
   * @param data the expense details from the form
   * @returns the stored expense, including its new id
   */
  add(data: NewExpense): Expense {
    // The spread (...) copies every field of data into the new object
    const expense: Expense = { id: crypto.randomUUID(), ...data };
    this.expenses.push(expense);
    return expense;
  }

  /**
   * Changes some fields of an existing expense.
   * @param id the id of the expense to change
   * @param changes only the fields to change; Partial<> makes every field optional
   * @returns true if the expense was found and changed
   */
  edit(id: string, changes: Partial<NewExpense>): boolean {
    const index = this.expenses.findIndex((e) => e.id === id);
    if (index === -1) {
      return false;
    }
    // Keep the old fields, then overwrite the ones that changed
    this.expenses[index] = { ...this.expenses[index], ...changes };
    return true;
  }

  /**
   * Deletes an expense.
   * @param id the id of the expense to delete
   * @returns true if an expense was deleted
   */
  remove(id: string): boolean {
    const before = this.expenses.length;
    // Keep every expense except the one with this id
    this.expenses = this.expenses.filter((e) => e.id !== id);
    return this.expenses.length < before;
  }

  /**
   * Gets every expense, newest date first.
   * @returns a sorted copy of the list
   */
  getAll(): Expense[] {
    // Sort a copy; "YYYY-MM-DD" dates sort correctly as plain text
    return [...this.expenses].sort((a, b) => b.date.localeCompare(a.date));
  }

  /**
   * Gets the expenses for one month and/or one category.
   * @param month "YYYY-MM", or "" for every month
   * @param category a category, or "All" for every category
   * @returns the matching expenses, newest first
   */
  filter(month: string, category: Category | "All"): Expense[] {
    return this.getAll().filter(
      (e) =>
        (month === "" || e.date.startsWith(month)) &&
        (category === "All" || e.category === category),
    );
  }

  /**
   * Adds up the amounts in a list of expenses.
   * @param list the expenses to add up
   * @returns the total in cents
   */
  total(list: Expense[]): number {
    // reduce walks the list, adding each amount to a running sum that starts at 0
    return list.reduce((sum, e) => sum + e.amountCents, 0);
  }

  /**
   * Totals a list of expenses for each category.
   * @param list the expenses to total
   * @returns an object like { Food: 2050, Transport: 3000, ... } in cents
   */
  totalsByCategory(list: Expense[]): Record<Category, number> {
    // Record<Category, number> means "an object with one number per category"
    const totals = {} as Record<Category, number>;
    for (const category of CATEGORIES) {
      totals[category] = this.total(list.filter((e) => e.category === category));
    }
    return totals;
  }

  /**
   * Sets the monthly budget.
   * @param cents the budget in cents (0 turns the budget off)
   */
  setBudget(cents: number): void {
    this.budgetCents = cents;
  }

  /**
   * Gets the monthly budget.
   * @returns the budget in cents (0 means no budget)
   */
  getBudget(): number {
    return this.budgetCents;
  }

  /**
   * Works out how much of the budget is left in a month.
   * @param month the month to check, as "YYYY-MM"
   * @returns cents left; negative if spending went over the budget
   */
  remaining(month: string): number {
    return this.budgetCents - this.total(this.filter(month, "All"));
  }

  /**
   * Checks whether a month's spending is over the budget.
   * @param month the month to check, as "YYYY-MM"
   * @returns true if a budget is set and spending is over it
   */
  isOverBudget(month: string): boolean {
    return this.budgetCents > 0 && this.remaining(month) < 0;
  }
}
