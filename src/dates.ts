// Date helpers. Dates are stored as "YYYY-MM-DD" because that sorts correctly
// as plain text, but they are shown the Nigerian way: day first, DD/MM/YYYY.

/**
 * Shows a stored date the Nigerian way, like "2026-12-07" -> "07/12/2026".
 * @param date the date as "YYYY-MM-DD"
 * @returns the date as "DD/MM/YYYY"
 */
export function formatDate(date: string): string {
  // Split the stored date into its three parts and put the day first
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
}

/**
 * Writes out a month for headings, like "2026-12" -> "December 2026".
 * @param month the month as "YYYY-MM"
 * @returns the month name and year
 */
export function monthName(month: string): string {
  const [year, monthNumber] = month.split("-").map(Number);
  // Months in Date start at 0, so December is 11; "en-NG" is English (Nigeria)
  return new Date(year, monthNumber - 1).toLocaleDateString("en-NG", {
    month: "long",
    year: "numeric",
  });
}

/**
 * Gets a date as "YYYY-MM-DD" in the user's own time zone.
 * @param now the date to use; defaults to right now (tests pass a fixed date)
 * @returns the date as "YYYY-MM-DD"
 */
export function today(now: Date = new Date()): string {
  // padStart turns "7" into "07" so the dates sort correctly
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}
