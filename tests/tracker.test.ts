// Tests for the ExpenseTracker class: adding, editing, deleting,
// filtering and totaling expenses, plus the monthly budget.
import { describe, it, expect, beforeEach } from "vitest";
import { ExpenseTracker } from "../src/tracker";

let tracker: ExpenseTracker;

// Start every test with a fresh tracker holding three expenses
beforeEach(() => {
  tracker = new ExpenseTracker();
  tracker.add({ amountCents: 1250, category: "Food", date: "2026-12-01", description: "Lunch" });
  tracker.add({ amountCents: 3000, category: "Transport", date: "2026-12-05", description: "Gas" });
  tracker.add({ amountCents: 800, category: "Food", date: "2026-11-20", description: "Snacks" });
});

describe("adding and listing", () => {
  it("gives each new expense its own id", () => {
    const ids = tracker.getAll().map((e) => e.id);
    expect(new Set(ids).size).toBe(3);
  });

  it("lists expenses newest date first", () => {
    const dates = tracker.getAll().map((e) => e.date);
    expect(dates).toEqual(["2026-12-05", "2026-12-01", "2026-11-20"]);
  });

  it("returns a copy so outside code cannot change the list", () => {
    tracker.getAll().pop();
    expect(tracker.getAll().length).toBe(3);
  });
});

describe("editing and deleting", () => {
  it("edits only the fields given", () => {
    const lunch = tracker.getAll().find((e) => e.description === "Lunch")!;
    expect(tracker.edit(lunch.id, { amountCents: 1500 })).toBe(true);

    const edited = tracker.getAll().find((e) => e.id === lunch.id)!;
    expect(edited.amountCents).toBe(1500);
    expect(edited.description).toBe("Lunch");
  });

  it("deletes an expense by id", () => {
    const gas = tracker.getAll().find((e) => e.description === "Gas")!;
    expect(tracker.remove(gas.id)).toBe(true);
    expect(tracker.getAll().length).toBe(2);
  });

  it("returns false for an id that does not exist", () => {
    expect(tracker.edit("no-such-id", { amountCents: 1 })).toBe(false);
    expect(tracker.remove("no-such-id")).toBe(false);
  });
});

describe("filtering", () => {
  it("filters by month", () => {
    expect(tracker.filter("2026-12", "All").length).toBe(2);
    expect(tracker.filter("2026-11", "All").length).toBe(1);
  });

  it("filters by category", () => {
    expect(tracker.filter("", "Food").length).toBe(2);
  });

  it("filters by month and category together", () => {
    expect(tracker.filter("2026-12", "Food").length).toBe(1);
  });
});

describe("totals", () => {
  it("adds up all expenses in a list", () => {
    expect(tracker.total(tracker.getAll())).toBe(5050);
  });

  it("totals each category, with zero for unused ones", () => {
    const totals = tracker.totalsByCategory(tracker.getAll());
    expect(totals.Food).toBe(2050);
    expect(totals.Transport).toBe(3000);
    expect(totals.Bills).toBe(0);
  });

  it("is zero when there are no expenses", () => {
    expect(new ExpenseTracker().total([])).toBe(0);
  });
});

describe("budget for a period", () => {
  it("has no budget at first", () => {
    expect(tracker.getBudget()).toBeNull();
    expect(tracker.isOverBudget()).toBe(false);
  });

  it("counts only spending inside the period", () => {
    // 20 November to 31 December 2026: 800 + 1250 + 3000 = 5050
    tracker.setBudget({ amountCents: 10000, startDate: "2026-11-20", endDate: "2026-12-31" });
    expect(tracker.spentInBudget()).toBe(5050);
    expect(tracker.remaining()).toBe(4950);

    // 1 to 4 December 2026: only the 1250 lunch
    tracker.setBudget({ amountCents: 10000, startDate: "2026-12-01", endDate: "2026-12-04" });
    expect(tracker.spentInBudget()).toBe(1250);
  });

  it("includes the first and last day of the period", () => {
    // The period starts the day of Snacks and ends the day of Gas
    tracker.setBudget({ amountCents: 10000, startDate: "2026-11-20", endDate: "2026-12-05" });
    expect(tracker.spentInBudget()).toBe(5050);
  });

  it("warns when spending goes over the budget", () => {
    tracker.setBudget({ amountCents: 4000, startDate: "2026-12-01", endDate: "2026-12-31" });
    expect(tracker.remaining()).toBe(-250);
    expect(tracker.isOverBudget()).toBe(true);
  });

  it("can remove the budget", () => {
    tracker.setBudget({ amountCents: 4000, startDate: "2026-12-01", endDate: "2026-12-31" });
    tracker.setBudget(null);
    expect(tracker.getBudget()).toBeNull();
    expect(tracker.remaining()).toBe(0);
  });
});
