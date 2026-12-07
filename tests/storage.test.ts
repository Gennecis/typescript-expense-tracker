// Tests for saving and loading data, and for checking that loaded data
// really has the shape of an Expense before the app trusts it.
import { describe, it, expect, beforeEach } from "vitest";
import { saveData, loadData, isExpense, isExpenseList, isBudget } from "../src/storage";
import type { KeyValueStore } from "../src/storage";

/** A fake storage that keeps values in a Map, standing in for localStorage. */
class FakeStore implements KeyValueStore {
  private values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }

  removeItem(key: string): void {
    this.values.delete(key);
  }
}

const lunch = { id: "a1", amountCents: 1250, category: "Food", date: "2026-12-01", description: "Lunch" };

let store: FakeStore;

beforeEach(() => {
  store = new FakeStore();
});

describe("isExpense", () => {
  it("accepts a correctly shaped expense", () => {
    expect(isExpense(lunch)).toBe(true);
  });

  it("rejects missing fields, wrong types and unknown categories", () => {
    expect(isExpense(null)).toBe(false);
    expect(isExpense("Lunch")).toBe(false);
    expect(isExpense({ ...lunch, id: undefined })).toBe(false);
    expect(isExpense({ ...lunch, amountCents: "1250" })).toBe(false);
    expect(isExpense({ ...lunch, amountCents: 12.5 })).toBe(false);
    expect(isExpense({ ...lunch, category: "Fod" })).toBe(false);
  });

  it("rejects amounts that are zero, negative or too large", () => {
    expect(isExpense({ ...lunch, amountCents: 0 })).toBe(false);
    expect(isExpense({ ...lunch, amountCents: -500 })).toBe(false);
    expect(isExpense({ ...lunch, amountCents: 1e17 })).toBe(false);
  });

  it("rejects dates that are not real YYYY-MM-DD dates", () => {
    expect(isExpense({ ...lunch, date: "hello" })).toBe(false);
    expect(isExpense({ ...lunch, date: "01/12/2026" })).toBe(false);
    expect(isExpense({ ...lunch, date: "2026-02-31" })).toBe(false);
  });
});

describe("isExpenseList", () => {
  it("accepts an array of expenses, including an empty one", () => {
    expect(isExpenseList([lunch])).toBe(true);
    expect(isExpenseList([])).toBe(true);
  });

  it("rejects a non-array or an array with a bad item", () => {
    expect(isExpenseList(lunch)).toBe(false);
    expect(isExpenseList([lunch, { name: "bad" }])).toBe(false);
  });
});

describe("isBudget", () => {
  const budget = { amountCents: 50000, startDate: "2026-12-01", endDate: "2027-05-31" };

  it("accepts a correctly shaped budget", () => {
    expect(isBudget(budget)).toBe(true);
  });

  it("rejects bad amounts and dates", () => {
    expect(isBudget(null)).toBe(false);
    expect(isBudget(50000)).toBe(false); // an old format was just a number
    expect(isBudget({ ...budget, amountCents: 0 })).toBe(false);
    expect(isBudget({ ...budget, amountCents: 1e17 })).toBe(false);
    expect(isBudget({ ...budget, startDate: "2026-13-01" })).toBe(false);
    expect(isBudget({ ...budget, startDate: "01/12/2026" })).toBe(false);
    expect(isBudget({ ...budget, endDate: undefined })).toBe(false);
  });

  it("rejects an end date before the start date", () => {
    expect(isBudget({ ...budget, endDate: "2026-11-30" })).toBe(false);
  });

  it("rejects the old start-month-and-length format", () => {
    expect(isBudget({ amountCents: 50000, startMonth: "2026-12", months: 6 })).toBe(false);
  });
});

describe("saveData and loadData", () => {
  it("saves data and loads the same data back", () => {
    saveData(store, "expenses", [lunch]);
    expect(loadData(store, "expenses", isExpenseList, [])).toEqual([lunch]);
  });

  it("works with other types too, like a budget", () => {
    const budget = { amountCents: 50000, startDate: "2026-12-01", endDate: "2027-05-31" };
    saveData(store, "budget", budget);
    expect(loadData(store, "budget", isBudget, null)).toEqual(budget);
  });

  it("returns the fallback when nothing is saved", () => {
    expect(loadData(store, "expenses", isExpenseList, [])).toEqual([]);
  });

  it("returns the fallback instead of crashing on broken JSON", () => {
    store.setItem("expenses", "{not json");
    expect(loadData(store, "expenses", isExpenseList, [])).toEqual([]);
  });

  it("returns the fallback when saved data has the wrong shape", () => {
    store.setItem("expenses", JSON.stringify([{ name: "old format" }]));
    expect(loadData(store, "expenses", isExpenseList, [])).toEqual([]);
  });
});
