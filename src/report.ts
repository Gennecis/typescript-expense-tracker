// A plain-text report of one book, made of lines for the terminal. The
// terminal command in cli/report.ts prints these lines with console.log.
// This file only builds the text, so it can be tested without a terminal.
import { ExpenseTracker } from "./tracker";
import { CATEGORIES } from "./types";
import type { BookBackup } from "./types";
import { formatCents } from "./money";
import { formatDate, periodLabel } from "./dates";

/**
 * Lines up a category and an amount in columns, so the amounts sit under
 * each other: the category gets 13 characters and the amount 11.
 * @param category the category name
 * @param cents the amount in kobo
 * @returns the two columns as one piece of text
 */
function columns(category: string, cents: number): string {
  return category.padEnd(13) + formatCents(cents).padStart(11);
}

/**
 * Builds the report for a book: its expenses, totals by category, and budget.
 * @param book the book's name, expenses and budget (as in a JSON backup)
 * @returns the report, one line of text per item in the list
 */
export function reportLines(book: BookBackup): string[] {
  // The same tracker class the web page uses does all the adding up
  const tracker = new ExpenseTracker(book.expenses, book.budget);
  const expenses = tracker.getAll(); // newest first
  const lines: string[] = [`Book: ${book.name}`, "", "Expenses:"];

  // One line per expense: date, category, amount, description
  if (expenses.length === 0) {
    lines.push("No expenses.");
  }
  for (const e of expenses) {
    lines.push(`${formatDate(e.date)}  ${columns(e.category, e.amountCents)}  ${e.description}`);
  }

  // Totals, leaving out categories with no spending
  lines.push("", "Spending by category:");
  const totals = tracker.totalsByCategory(expenses);
  const used = CATEGORIES.filter((category) => totals[category] > 0);
  lines.push(...used.map((category) => columns(category, totals[category])));
  lines.push(`Total: ${formatCents(tracker.total(expenses))}`, "");

  // The budget, if the book has one
  const budget = tracker.getBudget();
  if (budget === null) {
    lines.push("No budget set.");
  } else {
    lines.push(
      `Budget: ${formatCents(budget.amountCents)} for ${periodLabel(budget.startDate, budget.endDate)}`,
      `Spent in period: ${formatCents(tracker.spentInBudget())}`,
      `Remaining: ${formatCents(tracker.remaining())}`,
    );
    if (tracker.isOverBudget()) {
      lines.push("Over budget!");
    }
  }
  return lines;
}
