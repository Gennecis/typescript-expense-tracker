// Money helpers. The app stores every amount as a whole number of cents
// (12.50 dollars is stored as 1250) so adding amounts never hits
// floating-point errors like 0.1 + 0.2 = 0.30000000000000004.

/**
 * Turns text the user typed, like "12.50", into whole cents (1250).
 * @param text the amount in dollars, as typed into the form
 * @returns the amount in cents, or null if the text is not a positive number
 */
export function toCents(text: string): number | null {
  // Number("") is 0 and Number("abc") is NaN, so both are caught below
  const dollars = Number(text.trim());

  // Reject anything that is not a real number bigger than zero
  if (!Number.isFinite(dollars) || dollars <= 0) {
    return null;
  }

  // Round so that 0.29 * 100 (28.999999999999996) becomes 29
  return Math.round(dollars * 100);
}

/**
 * Turns cents into a dollar string for display, like 123456 -> "$1,234.56".
 * @param cents the amount in whole cents (can be negative)
 * @returns the formatted dollar amount
 */
export function formatCents(cents: number): string {
  // Divide by 100 only at display time, never when storing
  const dollars = Math.abs(cents) / 100;

  // toLocaleString adds the thousands commas and keeps exactly two decimals
  const text = dollars.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Put the minus sign in front of the dollar sign for negative amounts
  return cents < 0 ? `-$${text}` : `$${text}`;
}
