// Date helpers. Dates are stored as "YYYY-MM-DD" because that sorts correctly
// as plain text, but the user always reads and types them the Nigerian way:
// day first, DD/MM/YYYY.

/** Month names, used to write dates out in words so they cannot be misread. */
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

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
 * Reads a date the user typed as DD/MM/YYYY, like "01/07/2026" -> "2026-07-01".
 * @param text the date as typed, day first
 * @returns the date as "YYYY-MM-DD", or null if it is not a real date
 */
export function parseDate(text: string): string | null {
  // A regular expression: 1-2 digits, slash, 1-2 digits, slash, 4 digits
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text.trim());
  if (match === null) {
    return null;
  }

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);

  // Let Date build the day, then check it did not roll over:
  // 31/02/2026 would become 3 March, so its month would not match
  const check = new Date(year, month - 1, day);
  if (check.getFullYear() !== year || check.getMonth() !== month - 1 || check.getDate() !== day) {
    return null;
  }

  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Checks that a stored date is a real date written as "YYYY-MM-DD".
 * Used to check saved and imported data.
 * @param date the text to check
 * @returns true if it is a real date in the stored format
 */
export function isStoredDate(date: string): boolean {
  // Turn it into DD/MM/YYYY and read it back; a real date comes back unchanged
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && parseDate(formatDate(date)) === date;
}

/**
 * Writes a date out in words, like "2026-12-01" -> "1 December 2026".
 * @param date the date as "YYYY-MM-DD"
 * @returns the date with the month name
 */
export function longDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return `${day} ${MONTH_NAMES[month - 1]} ${year}`;
}

/**
 * Counts the days in a period, including the first and the last day.
 * @param startDate the first day as "YYYY-MM-DD"
 * @param endDate the last day as "YYYY-MM-DD"
 * @returns the number of days
 */
export function daysInPeriod(startDate: string, endDate: string): number {
  const [y1, m1, d1] = startDate.split("-").map(Number);
  const [y2, m2, d2] = endDate.split("-").map(Number);

  // Date.UTC gives milliseconds with no time-zone or daylight-saving shifts
  const msPerDay = 24 * 60 * 60 * 1000;
  const difference = Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1);

  // +1 because both the first and the last day count
  return difference / msPerDay + 1;
}

/**
 * Writes out a budget period, like "1 December 2026 to 31 May 2027 (182 days)".
 * @param startDate the first day as "YYYY-MM-DD"
 * @param endDate the last day as "YYYY-MM-DD"
 * @returns the period written out
 */
export function periodLabel(startDate: string, endDate: string): string {
  const days = daysInPeriod(startDate, endDate);
  const dayWord = days === 1 ? "day" : "days";
  return `${longDate(startDate)} to ${longDate(endDate)} (${days} ${dayWord})`;
}

/**
 * Writes a month and year for the calendar heading, like "December 2026".
 * @param year the year, like 2026
 * @param month the month from 1 (January) to 12 (December)
 * @returns the month name and year
 */
export function monthTitle(year: number, month: number): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

/**
 * Lays out one month for a calendar with weeks starting on Monday.
 * Blank cells (null) fill the start of the first week and the end of the
 * last week, so the list can be cut into rows of 7.
 * @param year the year, like 2026
 * @param month the month from 1 (January) to 12 (December)
 * @returns day numbers in calendar order, with null for blank cells
 */
export function calendarDays(year: number, month: number): (number | null)[] {
  // getDay() gives 0 for Sunday ... 6 for Saturday; turn it into
  // 0 for Monday ... 6 for Sunday, which is how many blanks come first
  const blanksBefore = (new Date(year, month - 1, 1).getDay() + 6) % 7;

  // Day 0 of the next month is the last day of this month
  const daysInMonth = new Date(year, month, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < blanksBefore; i++) {
    cells.push(null);
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(day);
  }
  // Fill the last row up to 7 cells
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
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
