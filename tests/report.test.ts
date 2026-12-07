// Tests for the terminal report: the lines it prints for a book, and reading
// a backup file from disk (which is asynchronous and can throw errors).
import { describe, it, expect } from "vitest";
import { reportLines } from "../src/report";
import { readBackup } from "../cli/readBackup";
import type { BookBackup } from "../src/types";

/** A small book with two expenses and a budget it has gone over. */
const shop: BookBackup = {
  name: "Shop",
  expenses: [
    { id: "a", amountCents: 50000, category: "Food", date: "2026-12-01", description: "Lunch" },
    { id: "b", amountCents: 150000, category: "Bills", date: "2026-12-05", description: "Light bill" },
  ],
  budget: { amountCents: 100000, startDate: "2026-12-01", endDate: "2026-12-31" },
};

describe("reportLines", () => {
  it("lists the book name and every expense, newest first", () => {
    const lines = reportLines(shop);
    expect(lines[0]).toBe("Book: Shop");
    expect(lines).toContain("05/12/2026  Bills          ₦1,500.00  Light bill");
    expect(lines).toContain("01/12/2026  Food             ₦500.00  Lunch");
    // Newest first, like the app
    const bill = lines.findIndex((l) => l.includes("Light bill"));
    const lunch = lines.findIndex((l) => l.includes("Lunch"));
    expect(bill).toBeLessThan(lunch);
  });

  it("shows totals for the categories that have spending, and the overall total", () => {
    const lines = reportLines(shop);
    expect(lines).toContain("Food             ₦500.00");
    expect(lines).toContain("Bills          ₦1,500.00");
    expect(lines.some((l) => l.startsWith("Transport"))).toBe(false);
    expect(lines).toContain("Total: ₦2,000.00");
  });

  it("shows the budget and warns when it is over", () => {
    const lines = reportLines(shop);
    expect(lines).toContain("Budget: ₦1,000.00 for 1 December 2026 to 31 December 2026 (31 days)");
    expect(lines).toContain("Spent in period: ₦2,000.00");
    expect(lines).toContain("Remaining: -₦1,000.00");
    expect(lines).toContain("Over budget!");
  });

  it("says when there are no expenses and no budget", () => {
    const lines = reportLines({ name: "Empty", expenses: [], budget: null });
    expect(lines).toContain("No expenses.");
    expect(lines).toContain("No budget set.");
    expect(lines).toContain("Total: ₦0.00");
  });
});

describe("readBackup", () => {
  it("reads the sample backup file", async () => {
    const backup = await readBackup("samples/demo-book.json");
    expect(backup.name).toBe("Demo Shop");
    expect(backup.expenses.length).toBeGreaterThan(0);
  });

  it("throws a clear error when the file does not exist", async () => {
    await expect(readBackup("samples/no-such-file.json")).rejects.toThrow(
      "Could not read samples/no-such-file.json",
    );
  });

  it("throws a clear error when the file is not a book backup", async () => {
    await expect(readBackup("package.json")).rejects.toThrow("package.json is not a book backup");
  });
});
