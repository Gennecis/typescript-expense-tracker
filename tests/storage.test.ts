// Tests for saving and loading data, and for checking that loaded data
// really has the shape of an Expense before the app trusts it.
import { describe, it, expect, beforeEach } from "vitest";
import { saveData, loadData, isExpense, isExpenseList, isCents } from "../src/storage";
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

describe("isCents", () => {
  it("accepts zero or a positive whole number", () => {
    expect(isCents(0)).toBe(true);
    expect(isCents(50000)).toBe(true);
  });

  it("rejects negatives, decimals and non-numbers", () => {
    expect(isCents(-1)).toBe(false);
    expect(isCents(12.5)).toBe(false);
    expect(isCents("500")).toBe(false);
  });
});

describe("saveData and loadData", () => {
  it("saves data and loads the same data back", () => {
    saveData(store, "expenses", [lunch]);
    expect(loadData(store, "expenses", isExpenseList, [])).toEqual([lunch]);
  });

  it("works with other types too, like a number", () => {
    saveData(store, "budget", 50000);
    expect(loadData(store, "budget", isCents, 0)).toBe(50000);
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
