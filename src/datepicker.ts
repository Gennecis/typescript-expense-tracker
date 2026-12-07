// A small pop-up calendar for the DD/MM/YYYY date boxes. It replaces the
// browser's own date picker, which follows the browser's language (often
// month first) and makes it hard to see which month is showing.
// Weeks start on Monday, and only the days of the shown month appear.
import { calendarDays, formatDate, monthTitle, parseDate, today } from "./dates";

/** Calendar icon drawn with SVG lines; it sits inside the right end of the date box. */
const CALENDAR_ICON = `
  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"
       fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>`;

/** Column headings, Monday first. */
const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

// The calendar that is open right now, or null if none is open
let openCalendar: HTMLDivElement | null = null;

// Whether the page-wide listeners that close the calendar are set up yet
let closeListenersAdded = false;

/** Closes the open calendar, if there is one. */
function closeCalendar(): void {
  openCalendar?.remove(); // ?. does nothing when openCalendar is null
  openCalendar = null;
}

/**
 * Makes a small button for the calendar.
 * @param text what the button shows
 * @param label what a screen reader says for it
 * @param onClick what happens when it is clicked
 * @returns the button
 */
function makeButton(text: string, label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button"; // "button" so it never submits the form around it
  button.textContent = text;
  button.setAttribute("aria-label", label);
  button.addEventListener("click", onClick);
  return button;
}

/** Closes the calendar on a click outside it or when Esc is pressed. Runs once. */
function addCloseListeners(): void {
  if (closeListenersAdded) {
    return;
  }
  closeListenersAdded = true;

  document.addEventListener("click", (event) => {
    // The date box that owns the open calendar (it holds the box, icon and calendar)
    const field = openCalendar?.parentElement;
    // composedPath() lists every element the click passed through, saved when
    // the click happened. It is used instead of field.contains(event.target)
    // because the arrows redraw the calendar: by now the clicked arrow has been
    // removed from the page, so contains() would wrongly say "outside".
    if (field && !event.composedPath().includes(field)) {
      closeCalendar();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeCalendar();
    }
  });
}

/**
 * Opens a calendar under a date box, showing the month of the date already
 * typed, or this month if the box is empty or not a valid date.
 * @param input the DD/MM/YYYY text box
 * @param field the box around the input, where the calendar is placed
 */
function openFor(input: HTMLInputElement, field: HTMLElement): void {
  closeCalendar();

  const chosen = parseDate(input.value); // "YYYY-MM-DD" or null
  const todayDate = today();
  // Start on the chosen date's month, or this month
  let [year, month] = (chosen ?? todayDate).split("-").map(Number);

  const popup = document.createElement("div");
  popup.className = "calendar";

  /**
   * Moves the shown month forward or back and redraws.
   * @param count months to move; negative moves back
   */
  function moveMonths(count: number): void {
    // Count months from year 0 so crossing December/January is plain addition
    const total = year * 12 + (month - 1) + count;
    year = Math.floor(total / 12);
    month = (total % 12) + 1;
    draw();
  }

  /**
   * Puts a date into the text box and closes the calendar.
   * @param date the chosen date as "YYYY-MM-DD"
   */
  function pick(date: string): void {
    input.value = formatDate(date); // shown day first, like "07/12/2026"
    // Tell the page the box changed, so things like the budget preview update
    input.dispatchEvent(new Event("input"));
    closeCalendar();
    input.focus();
  }

  /** Draws the heading, weekday names, days and bottom buttons for the shown month. */
  function draw(): void {
    // Heading: << < December 2026 > >>
    const header = document.createElement("div");
    header.className = "calendar-header";
    const title = document.createElement("strong");
    title.textContent = monthTitle(year, month);
    title.setAttribute("aria-live", "polite"); // screen readers announce the new month
    header.append(
      makeButton("«", "Previous year", () => moveMonths(-12)),
      makeButton("‹", "Previous month", () => moveMonths(-1)),
      title,
      makeButton("›", "Next month", () => moveMonths(1)),
      makeButton("»", "Next year", () => moveMonths(12)),
    );

    // One grid holds the weekday names and then the days, 7 per row
    const grid = document.createElement("div");
    grid.className = "calendar-grid";
    for (const name of WEEKDAYS) {
      const cell = document.createElement("span");
      cell.className = "weekday";
      cell.textContent = name;
      grid.append(cell);
    }

    for (const day of calendarDays(year, month)) {
      // Blank cell before the 1st or after the last day
      if (day === null) {
        grid.append(document.createElement("span"));
        continue;
      }

      const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const button = makeButton(String(day), formatDate(date), () => pick(date));
      button.className = "day";
      // Mark today and the date already in the box
      button.classList.toggle("today", date === todayDate);
      button.classList.toggle("selected", date === chosen);
      grid.append(button);
    }

    const footer = document.createElement("div");
    footer.className = "calendar-footer";
    footer.append(
      makeButton("Today", "Pick today", () => pick(todayDate)),
      makeButton("Close", "Close calendar", closeCalendar),
    );

    // Swap the old contents for the new month
    popup.replaceChildren(header, grid, footer);
  }

  draw();
  field.append(popup);
  openCalendar = popup;
}

/**
 * Adds the calendar icon inside a DD/MM/YYYY date box. Clicking the icon
 * opens the calendar; clicking it again closes it.
 * @param input the date text box; it must sit inside an element with class "date-field"
 */
export function attachDatePicker(input: HTMLInputElement): void {
  const field = input.parentElement;
  if (field === null) {
    throw new Error(`Date box #${input.id} must be inside a .date-field element`);
  }
  addCloseListeners();

  const iconButton = document.createElement("button");
  iconButton.type = "button";
  iconButton.className = "calendar-button";
  iconButton.setAttribute("aria-label", "Open calendar");
  iconButton.innerHTML = CALENDAR_ICON; // fixed SVG text from this file, never user input
  field.append(iconButton);

  iconButton.addEventListener("click", () => {
    // A second click on the icon closes this box's calendar
    if (openCalendar !== null && openCalendar.parentElement === field) {
      closeCalendar();
    } else {
      openFor(input, field);
    }
  });
}
