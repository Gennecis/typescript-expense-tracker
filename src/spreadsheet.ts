// Export to Excel. Builds the rows of a two-sheet workbook (Expenses and
// Summary) and downloads it as an .xlsx file using the write-excel-file library.
// Dates are real Excel dates and amounts are real numbers, so sorting,
// filtering and formulas like SUM work in Excel.
import writeXlsxFile from "write-excel-file/browser";
import type { Row } from "write-excel-file/browser";
import { CATEGORIES } from "./types";
import type { Expense } from "./types";
import type { ExpenseTracker } from "./tracker";
import { periodLabel } from "./dates";

/** Excel number format that shows amounts like ₦1,250.00 (the quotes mean "show this sign as-is"). */
export const NAIRA_FORMAT = '"₦"#,##0.00';

/**
 * Turns a stored date into a Date for Excel. The library reads dates in UTC,
 * so the date is made at midnight UTC; otherwise a time zone like Lagos
 * (one hour ahead of UTC) would move every date back by one day.
 * @param date the date as "YYYY-MM-DD"
 * @returns the date at midnight UTC
 */
export function toExcelDate(date: string): Date {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Makes a cell holding an amount, shown in naira in Excel.
 * @param cents the amount in kobo
 * @returns a number cell, like 1250 kobo -> 12.5 shown as ₦12.50
 */
function moneyCell(cents: number) {
  return { value: cents / 100, type: Number, format: NAIRA_FORMAT };
}

/**
 * Builds the Expenses sheet: a heading row, one row per expense and a total row.
 * @param expenses the expenses to list, in the order they should appear
 * @returns the rows of the sheet
 */
export function expenseRows(expenses: Expense[]): Row[] {
  const heading: Row = ["Date", "Description", "Category", "Amount"].map((title) => ({
    value: title,
    fontWeight: "bold" as const, // "as const" keeps the exact text "bold", which the library's type needs
  }));

  // map turns each expense into one row of four cells
  const rows: Row[] = expenses.map((e) => [
    { value: toExcelDate(e.date), type: Date, format: "dd/mm/yyyy" },
    { value: e.description },
    { value: e.category },
    moneyCell(e.amountCents),
  ]);

  // Add up the amounts in kobo first, then turn the total into naira
  const totalCents = expenses.reduce((sum, e) => sum + e.amountCents, 0);
  const totalRow: Row = [
    { value: "Total", fontWeight: "bold" },
    null, // null leaves a cell empty
    null,
    { ...moneyCell(totalCents), fontWeight: "bold" },
  ];

  return [heading, ...rows, totalRow];
}

/**
 * Builds the Summary sheet: a total for each category, the overall total,
 * and, when a budget is set, the budget period, budget, spending and remaining.
 * @param tracker the tracker holding the expenses and the budget
 * @returns the rows of the sheet
 */
export function summaryRows(tracker: ExpenseTracker): Row[] {
  const all = tracker.getAll();
  const totals = tracker.totalsByCategory(all);

  const rows: Row[] = [
    [
      { value: "Category", fontWeight: "bold" },
      { value: "Amount", fontWeight: "bold" },
    ],
  ];

  for (const category of CATEGORIES) {
    rows.push([{ value: category }, moneyCell(totals[category])]);
  }
  rows.push([
    { value: "Total", fontWeight: "bold" },
    { ...moneyCell(tracker.total(all)), fontWeight: "bold" },
  ]);

  // Budget details only when a budget is set
  const budget = tracker.getBudget();
  if (budget !== null) {
    rows.push([]); // an empty row to separate the two parts
    rows.push([{ value: "Budget period" }, { value: periodLabel(budget.startDate, budget.endDate) }]);
    rows.push([{ value: "Budget" }, moneyCell(budget.amountCents)]);
    rows.push([{ value: "Spent in period" }, moneyCell(tracker.spentInBudget())]);
    rows.push([{ value: "Remaining" }, moneyCell(tracker.remaining())]);
  }

  return rows;
}

/**
 * Builds the workbook and makes the browser download it.
 * "async" means it returns a Promise; the file is built in the background.
 * @param tracker the tracker holding the expenses and the budget
 * @param fileName the name of the downloaded file, like "expenses-2026-12-07.xlsx"
 */
export async function downloadWorkbook(tracker: ExpenseTracker, fileName: string): Promise<void> {
  await writeXlsxFile([
    {
      sheet: "Expenses",
      data: expenseRows(tracker.getAll()),
      columns: [{ width: 12 }, { width: 40 }, { width: 16 }, { width: 16 }],
    },
    {
      sheet: "Summary",
      data: summaryRows(tracker),
      columns: [{ width: 18 }, { width: 45 }],
    },
  ]).toFile(fileName);
}
