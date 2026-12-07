// Tests for the date helpers: reading and showing dates the Nigerian way
// (DD/MM/YYYY), writing dates out in words, counting days, and today's date.
import { describe, it, expect } from "vitest";
import { formatDate, parseDate, longDate, daysInPeriod, periodLabel, today, calendarDays } from "../src/dates";

describe("formatDate", () => {
  it("shows a stored date as DD/MM/YYYY", () => {
    expect(formatDate("2026-12-07")).toBe("07/12/2026");
    expect(formatDate("2026-01-31")).toBe("31/01/2026");
  });
});

describe("parseDate", () => {
  it("reads DD/MM/YYYY day first", () => {
    expect(parseDate("01/07/2026")).toBe("2026-07-01"); // 1 July, not 7 January
    expect(parseDate("31/12/2026")).toBe("2026-12-31");
  });

  it("accepts one-digit days and months and extra spaces", () => {
    expect(parseDate(" 7/1/2026 ")).toBe("2026-01-07");
  });

  it("rejects dates that do not exist", () => {
    expect(parseDate("31/02/2026")).toBeNull(); // February has no 31st
    expect(parseDate("29/02/2026")).toBeNull(); // 2026 is not a leap year
    expect(parseDate("13/13/2026")).toBeNull(); // there is no 13th month
    expect(parseDate("00/05/2026")).toBeNull();
  });

  it("accepts 29 February in a leap year", () => {
    expect(parseDate("29/02/2028")).toBe("2028-02-29");
  });

  it("rejects text in the wrong format", () => {
    expect(parseDate("")).toBeNull();
    expect(parseDate("2026-12-07")).toBeNull();
    expect(parseDate("7 Dec 2026")).toBeNull();
    expect(parseDate("07/12/26")).toBeNull(); // the year needs four digits
  });
});

describe("longDate", () => {
  it("writes a date out with the month name", () => {
    expect(longDate("2026-12-01")).toBe("1 December 2026");
    expect(longDate("2027-05-31")).toBe("31 May 2027");
  });
});

describe("daysInPeriod", () => {
  it("counts both the first and the last day", () => {
    expect(daysInPeriod("2026-12-01", "2026-12-01")).toBe(1);
    expect(daysInPeriod("2026-12-01", "2026-12-31")).toBe(31);
  });

  it("works across years", () => {
    expect(daysInPeriod("2026-12-01", "2027-05-31")).toBe(182);
  });
});

describe("periodLabel", () => {
  it("writes out a period with its length in days", () => {
    expect(periodLabel("2026-12-01", "2027-05-31")).toBe("1 December 2026 to 31 May 2027 (182 days)");
  });

  it("says 1 day, not 1 days", () => {
    expect(periodLabel("2026-12-25", "2026-12-25")).toBe("25 December 2026 to 25 December 2026 (1 day)");
  });
});

describe("calendarDays", () => {
  it("leaves blanks before the 1st so weeks start on Monday", () => {
    // 1 December 2026 is a Tuesday, so Monday is blank
    const days = calendarDays(2026, 12);
    expect(days.slice(0, 3)).toEqual([null, 1, 2]);
  });

  it("fills the last week with blanks so every row has 7 cells", () => {
    const days = calendarDays(2026, 12);
    expect(days.length).toBe(35); // 1 blank + 31 days + 3 blanks
    expect(days.slice(-4)).toEqual([31, null, null, null]);
  });

  it("needs no blanks when a month starts on Monday and fills 4 weeks", () => {
    // 1 February 2027 is a Monday and February 2027 has 28 days
    const days = calendarDays(2027, 2);
    expect(days.length).toBe(28);
    expect(days[0]).toBe(1);
  });

  it("handles a month starting on Sunday", () => {
    // 1 March 2026 is a Sunday: six blanks, Monday to Saturday
    const days = calendarDays(2026, 3);
    expect(days.slice(0, 7)).toEqual([null, null, null, null, null, null, 1]);
  });

  it("includes 29 February in a leap year", () => {
    expect(calendarDays(2028, 2)).toContain(29);
    expect(calendarDays(2027, 2)).not.toContain(29);
  });
});

describe("today", () => {
  it("gives the date as YYYY-MM-DD with leading zeros", () => {
    // Months in Date start at 0, so 2 is March
    expect(today(new Date(2026, 2, 5))).toBe("2026-03-05");
  });
});
