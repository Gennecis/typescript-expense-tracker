// Tests for the money helpers: turning typed-in naira into whole kobo (stored as "cents") and back.
import { describe, it, expect } from "vitest";
import { toCents, formatCents } from "../src/money";

describe("toCents", () => {
  it("turns a naira string into whole kobo", () => {
    expect(toCents("12.50")).toBe(1250);
    expect(toCents("7")).toBe(700);
  });

  it("avoids floating-point errors like 0.1 + 0.2", () => {
    // 0.29 * 100 is 28.999999999999996 in JavaScript, so rounding matters
    expect(toCents("0.29")).toBe(29);
    // The ! tells TypeScript these are not null (we know the input is valid)
    expect(toCents("0.1")! + toCents("0.2")!).toBe(30);
  });

  it("returns null for empty, non-numeric, zero or negative input", () => {
    expect(toCents("")).toBeNull();
    expect(toCents("abc")).toBeNull();
    expect(toCents("0")).toBeNull();
    expect(toCents("-5")).toBeNull();
  });
});

describe("formatCents", () => {
  it("shows kobo as a naira amount with two decimals", () => {
    expect(formatCents(1250)).toBe("₦12.50");
    expect(formatCents(5)).toBe("₦0.05");
    expect(formatCents(123456)).toBe("₦1,234.56");
  });

  it("shows negative amounts with a minus sign", () => {
    expect(formatCents(-500)).toBe("-₦5.00");
  });
});
