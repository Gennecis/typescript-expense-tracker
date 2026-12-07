// Money helpers. Amounts are in Nigerian Naira. The app stores every amount
// as a whole number of kobo (100 kobo = 1 naira, so 12.50 naira is stored as 1250).
// The code calls these "cents" (hundredths of the main unit). Whole numbers
// never hit floating-point errors like 0.1 + 0.2 = 0.30000000000000004.

/** The currency sign shown in front of every amount. */
export const CURRENCY_SYMBOL = "₦";

/**
 * The largest amount allowed: 1 trillion naira, in kobo. JavaScript only
 * stores whole numbers exactly up to about 9 quadrillion, so this limit
 * keeps every amount, and totals of many amounts, exact.
 */
export const MAX_CENTS = 1_000_000_000_000 * 100;

/**
 * Turns text the user typed, like "12.50", into whole kobo (1250).
 * @param text the amount in naira, as typed into the form
 * @returns the amount in kobo, or null if the text is not an amount
 *   from 0.01 to 1 trillion naira with at most two decimal places
 */
export function toCents(text: string): number | null {
  const clean = text.trim();

  // Only plain amounts: digits, then optionally a dot and 1 or 2 digits.
  // This refuses "", "abc", "-5", "12.345", "1e3", "Infinity" and ".5"
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) {
    return null;
  }

  // Read naira and kobo as separate whole numbers, so no decimal
  // rounding ever happens: "0.29" -> 0 naira and 29 kobo
  const [naira, kobo = ""] = clean.split(".");
  const cents = Number(naira) * 100 + Number(kobo.padEnd(2, "0")); // "5" -> "50" kobo

  // Refuse zero and anything over the maximum
  if (cents <= 0 || cents > MAX_CENTS) {
    return null;
  }
  return cents;
}

/**
 * Turns kobo into a naira string for display, like 123456 -> "₦1,234.56".
 * @param cents the amount in whole kobo (can be negative)
 * @returns the formatted naira amount
 */
export function formatCents(cents: number): string {
  // Divide by 100 only at display time, never when storing
  const naira = Math.abs(cents) / 100;

  // toLocaleString adds the thousands commas and keeps exactly two decimals
  const text = naira.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Put the minus sign in front of the naira sign for negative amounts
  return cents < 0 ? `-${CURRENCY_SYMBOL}${text}` : `${CURRENCY_SYMBOL}${text}`;
}
