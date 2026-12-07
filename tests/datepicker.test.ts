// @vitest-environment jsdom
// Tests for the pop-up calendar. The comment above runs this file in jsdom,
// a simulated web page, so the tests can click buttons like a user would.
import { describe, it, expect, beforeEach } from "vitest";
import { attachDatePicker } from "../src/datepicker";

let input: HTMLInputElement;

/**
 * Finds a button in the calendar by its screen-reader label.
 * @param label the aria-label, like "Next month"
 * @returns the button
 */
function button(label: string): HTMLButtonElement {
  return document.querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!;
}

/** @returns the month name shown in the calendar heading, or null if it is closed */
function shownMonth(): string | null {
  return document.querySelector(".calendar-header strong")?.textContent ?? null;
}

// Start every test with one date box holding 15/03/2027
beforeEach(() => {
  document.body.innerHTML = `<span class="date-field"><input id="d" type="text" value="15/03/2027" /></span>`;
  input = document.querySelector<HTMLInputElement>("#d")!;
  attachDatePicker(input);
  button("Open calendar").click();
});

describe("pop-up calendar", () => {
  it("opens on the month of the typed date", () => {
    expect(shownMonth()).toBe("March 2027");
  });

  it("moves forward and back a month and stays open", () => {
    button("Next month").click();
    expect(shownMonth()).toBe("April 2027");
    button("Previous month").click();
    button("Previous month").click();
    expect(shownMonth()).toBe("February 2027");
  });

  it("moves a whole year with the double arrows", () => {
    button("Next year").click();
    expect(shownMonth()).toBe("March 2028");
    button("Previous year").click();
    button("Previous year").click();
    expect(shownMonth()).toBe("March 2026");
  });

  it("crosses from December into January", () => {
    input.value = "10/12/2026";
    button("Open calendar").click(); // close
    button("Open calendar").click(); // open again on December
    button("Next month").click();
    expect(shownMonth()).toBe("January 2027");
  });

  it("writes the picked day into the box as DD/MM/YYYY and closes", () => {
    button("Next month").click();
    button("01/04/2027").click(); // day buttons are labelled with their date
    expect(input.value).toBe("01/04/2027");
    expect(shownMonth()).toBeNull();
  });

  it("closes on a click outside the date box", () => {
    document.body.click();
    expect(shownMonth()).toBeNull();
  });
});
