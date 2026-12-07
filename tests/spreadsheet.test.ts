// Tests for building the Excel workbook: the rows of the Expenses sheet
// and the Summary sheet, before they are turned into an .xlsx file.
import { describe, it, expect, beforeEach } from "vitest";
import { toExcelDate, expenseRows, summaryRows, NAIRA_FORMAT } from "../src/spreadsheet";
import { ExpenseTracker } from "../src/tracker";

let tracker: ExpenseTracker;

beforeEach(() => {
  tracker = new ExpenseTracker();
  tracker.add({ amountCents: 1250, category: "Food", date: "2026-12-01", description: "Lunch" });
  tracker.add({ amountCents: 3000, category: "Transport", date: "2026-12-05", description: "Gas" });
});

describe("toExcelDate", () => {
  it("makes a date at midnight UTC so Excel shows the same day in every time zone", () => {
    const date = toExcelDate("2026-12-07");
    expect(date.toISOString()).toBe("2026-12-07T00:00:00.000Z");
  });
});

describe("expenseRows", () => {
  it("starts with a bold heading row", () => {
    const heading = expenseRows(tracker.getAll())[0];
    expect(heading.map((cell) => (cell as { value: string }).value)).toEqual([
      "Date",
      "Description",
      "Category",
      "Amount",
    ]);
    expect(heading.every((cell) => (cell as { fontWeight?: string }).fontWeight === "bold")).toBe(true);
  });

  it("has one row per expense, newest first, with real dates and naira amounts", () => {
    const rows = expenseRows(tracker.getAll());
    expect(rows[1]).toEqual([
      { value: toExcelDate("2026-12-05"), type: Date, format: "dd/mm/yyyy" },
      { value: "Gas" },
      { value: "Transport" },
      { value: 30, type: Number, format: NAIRA_FORMAT },
    ]);
    expect(rows[2][1]).toEqual({ value: "Lunch" });
  });

  it("ends with a bold total row", () => {
    const rows = expenseRows(tracker.getAll());
    const totalRow = rows[rows.length - 1];
    expect(totalRow[0]).toEqual({ value: "Total", fontWeight: "bold" });
    expect(totalRow[3]).toEqual({ value: 42.5, type: Number, format: NAIRA_FORMAT, fontWeight: "bold" });
  });

  it("still has a heading and a zero total when there are no expenses", () => {
    const rows = expenseRows([]);
    expect(rows.length).toBe(2);
    expect(rows[1][3]).toEqual({ value: 0, type: Number, format: NAIRA_FORMAT, fontWeight: "bold" });
  });
});

describe("summaryRows", () => {
  it("lists every category total and the overall total", () => {
    const rows = summaryRows(tracker);
    expect(rows[1]).toEqual([{ value: "Food" }, { value: 12.5, type: Number, format: NAIRA_FORMAT }]);
    expect(rows[3]).toEqual([{ value: "Bills" }, { value: 0, type: Number, format: NAIRA_FORMAT }]);
    expect(rows[6][1]).toEqual({ value: 42.5, type: Number, format: NAIRA_FORMAT, fontWeight: "bold" });
  });

  it("leaves out the budget when none is set", () => {
    // Heading + 5 categories + total
    expect(summaryRows(tracker).length).toBe(7);
  });

  it("adds the budget, spent in period and remaining when a budget is set", () => {
    tracker.setBudget({ amountCents: 4000, startDate: "2026-12-01", endDate: "2026-12-31" });
    const rows = summaryRows(tracker);
    const labels = rows.slice(8).map((row) => (row[0] as { value: string }).value);
    expect(labels).toEqual(["Budget period", "Budget", "Spent in period", "Remaining"]);
    expect((rows[8][1] as { value: string }).value).toBe("1 December 2026 to 31 December 2026 (31 days)");
    expect((rows[11][1] as { value: number }).value).toBe(-2.5); // 40 - 42.50
  });
});
