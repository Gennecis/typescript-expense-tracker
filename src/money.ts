// Money helpers. Amounts are in Nigerian Naira. The app stores every amount
// as a whole number of kobo (100 kobo = 1 naira, so 12.50 naira is stored as 1250).
// The code calls these "cents" (hundredths of the main unit). Whole numbers
// never hit floating-point errors like 0.1 + 0.2 = 0.30000000000000004.

/** The currency sign shown in front of every amount. */
export const CURRENCY_SYMBOL = "₦";

/**
 * Turns text the user typed, like "12.50", into whole kobo (1250).
 * @param text the amount in naira, as typed into the form
 * @returns the amount in kobo, or null if the text is not a positive number
 */
export function toCents(text: string): number | null {
  // Number("") is 0 and Number("abc") is NaN, so both are caught below
  const naira = Number(text.trim());

  // Reject anything that is not a real number bigger than zero
  if (!Number.isFinite(naira) || naira <= 0) {
    return null;
  }

  // Round so that 0.29 * 100 (28.999999999999996) becomes 29
  return Math.round(naira * 100);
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
