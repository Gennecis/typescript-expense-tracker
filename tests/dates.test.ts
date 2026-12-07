// Tests for the date helpers: showing dates the Nigerian way (DD/MM/YYYY),
// writing out month names, and getting today's date.
import { describe, it, expect } from "vitest";
import { formatDate, monthName, today } from "../src/dates";

describe("formatDate", () => {
  it("shows a stored date as DD/MM/YYYY", () => {
    expect(formatDate("2026-12-07")).toBe("07/12/2026");
    expect(formatDate("2026-01-31")).toBe("31/01/2026");
  });
});

describe("monthName", () => {
  it("writes out a month as name and year", () => {
    expect(monthName("2026-12")).toBe("December 2026");
    expect(monthName("2027-01")).toBe("January 2027");
  });
});

describe("today", () => {
  it("gives the date as YYYY-MM-DD with leading zeros", () => {
    // Months in Date start at 0, so 2 is March
    expect(today(new Date(2026, 2, 5))).toBe("2026-03-05");
  });
});
