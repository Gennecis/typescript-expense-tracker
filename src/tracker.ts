// The ExpenseTracker class keeps the list of expenses and the budget,
// and does all the calculations. It knows nothing about the web page.
import { CATEGORIES } from "./types";
import type { Budget, Category, Expense, NewExpense } from "./types";

/** Manages a list of expenses and a budget for a period of dates. */
export class ExpenseTracker {
  // "private" means only code inside this class can touch these fields
  private expenses: Expense[];
  private budget: Budget | null; // null means no budget is set

  /**
   * Creates a tracker, optionally starting with saved expenses and budget.
   * @param expenses expenses loaded from storage (empty by default)
   * @param budget the saved budget, or null for none
   */
  constructor(expenses: Expense[] = [], budget: Budget | null = null) {
    // Copy the array so changes here do not affect the caller's array
    this.expenses = [...expenses];
    this.budget = budget;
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
   * Sets the budget, or removes it.
   * @param budget the new budget, or null to remove it
   */
  setBudget(budget: Budget | null): void {
    this.budget = budget;
  }

  /**
   * Gets the budget.
   * @returns the budget, or null if none is set
   */
  getBudget(): Budget | null {
    return this.budget;
  }

  /**
   * Adds up the spending inside the budget's period.
   * @returns the amount spent in cents, or 0 if no budget is set
   */
  spentInBudget(): number {
    if (this.budget === null) {
      return 0;
    }

    // Copy the dates into constants; TypeScript then knows they are strings
    const { startDate, endDate } = this.budget;

    // "YYYY-MM-DD" dates compare correctly as text, so >= and <= work,
    // and both the first and the last day are included
    const inPeriod = this.expenses.filter((e) => e.date >= startDate && e.date <= endDate);
    return this.total(inPeriod);
  }

  /**
   * Works out how much of the budget is left.
   * @returns cents left; negative if spending went over; 0 if no budget is set
   */
  remaining(): number {
    if (this.budget === null) {
      return 0;
    }
    return this.budget.amountCents - this.spentInBudget();
  }

  /**
   * Checks whether spending in the budget's period is over the budget.
   * @returns true if a budget is set and spending is over it
   */
  isOverBudget(): boolean {
    return this.budget !== null && this.remaining() < 0;
  }
}
