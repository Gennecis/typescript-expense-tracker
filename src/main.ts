// The user interface. This file connects the HTML page to the books and the
// open book's ExpenseTracker: it reads the forms, checks the input, updates
// the data, saves it, and redraws the page whenever something changes.
import "./style.css";
import type { ExpenseTracker } from "./tracker";
import { CATEGORIES } from "./types";
import type { Category, Expense } from "./types";
import { toCents, formatCents, MAX_CENTS } from "./money";
import { saveData } from "./storage";
import { loadShelf, parseBackup, safeFileName } from "./books";
import { formatDate, monthTitle, parseDate, periodLabel, today } from "./dates";
import { attachDatePicker } from "./datepicker";
import { downloadWorkbook } from "./spreadsheet";

/**
 * Finds an element on the page by its id. The generic <T> lets the caller
 * say what kind of element it is (an input, a select...), so TypeScript
 * knows which properties it has, like .value on an input.
 * @param id the element's id in index.html
 * @returns the element
 */
function getElement<T extends HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  // Stop with a clear message if index.html and this file do not match
  if (element === null) {
    throw new Error(`Missing element #${id} in index.html`);
  }
  return element as T;
}

// Typed references to every element the code uses
const bookSelect = getElement<HTMLSelectElement>("book-select");
const newBookButton = getElement<HTMLButtonElement>("new-book");
const renameBookButton = getElement<HTMLButtonElement>("rename-book");
const deleteBookButton = getElement<HTMLButtonElement>("delete-book");
const importButton = getElement<HTMLButtonElement>("import-button");
const importFile = getElement<HTMLInputElement>("import-file");
const bookForm = getElement<HTMLFormElement>("book-form");
const bookFormLabel = getElement<HTMLSpanElement>("book-form-label");
const bookNameInput = getElement<HTMLInputElement>("book-name");
const cancelBookButton = getElement<HTMLButtonElement>("cancel-book");
const bookMessage = getElement<HTMLParagraphElement>("book-message");
const bookError = getElement<HTMLParagraphElement>("book-error");
const budgetTitle = getElement<HTMLHeadingElement>("budget-title");
const budgetStats = getElement<HTMLDivElement>("budget-stats");
const spentText = getElement<HTMLElement>("spent");
const budgetText = getElement<HTMLElement>("budget");
const remainingText = getElement<HTMLElement>("remaining");
const budgetWarning = getElement<HTMLParagraphElement>("budget-warning");
const budgetForm = getElement<HTMLFormElement>("budget-form");
const budgetAmountInput = getElement<HTMLInputElement>("budget-amount");
const budgetStartInput = getElement<HTMLInputElement>("budget-start");
const budgetEndInput = getElement<HTMLInputElement>("budget-end");
const budgetPreview = getElement<HTMLParagraphElement>("budget-preview");
const removeBudgetButton = getElement<HTMLButtonElement>("remove-budget");
const budgetActions = getElement<HTMLDivElement>("budget-actions");
const editBudgetButton = getElement<HTMLButtonElement>("edit-budget");
const budgetSubmitButton = getElement<HTMLButtonElement>("budget-submit");
const cancelBudgetButton = getElement<HTMLButtonElement>("cancel-budget");
const barsFilter = getElement<HTMLSpanElement>("bars-filter");
const listFilter = getElement<HTMLSpanElement>("list-filter");
const budgetError = getElement<HTMLParagraphElement>("budget-error");
const formTitle = getElement<HTMLHeadingElement>("form-title");
const expenseForm = getElement<HTMLFormElement>("expense-form");
const amountInput = getElement<HTMLInputElement>("amount");
const categorySelect = getElement<HTMLSelectElement>("category");
const dateInput = getElement<HTMLInputElement>("date");
const descriptionInput = getElement<HTMLInputElement>("description");
const submitButton = getElement<HTMLButtonElement>("submit-button");
const cancelEditButton = getElement<HTMLButtonElement>("cancel-edit");
const formError = getElement<HTMLParagraphElement>("form-error");
const filterMonth = getElement<HTMLInputElement>("filter-month");
const filterCategory = getElement<HTMLSelectElement>("filter-category");
const clearFiltersButton = getElement<HTMLButtonElement>("clear-filters");
const categoryBars = getElement<HTMLDivElement>("category-bars");
const listTotal = getElement<HTMLSpanElement>("list-total");
const emptyMessage = getElement<HTMLParagraphElement>("empty-message");
const expenseList = getElement<HTMLUListElement>("expense-list");
const exportButton = getElement<HTMLButtonElement>("export-button");
const exportExcelButton = getElement<HTMLButtonElement>("export-excel");
const exportError = getElement<HTMLParagraphElement>("export-error");

// Load the saved books (or start with one empty book)
const shelf = loadShelf(localStorage);

// The open book's tracker; it changes when another book is opened
let tracker: ExpenseTracker = shelf.current().tracker;

// True while the budget form is open to change a budget that is already set
let editingBudget = false;

// What the book name form is doing: a union of exact values, or null when hidden
let bookFormMode: "new" | "rename" | null = null;

// Shown when an amount is not allowed, like "12.345" or more than the maximum
const AMOUNT_RULES = `from ₦0.01 to ${formatCents(MAX_CENTS)}, with at most 2 decimal places`;

// The id of the expense being edited, or null when adding a new one
let editingId: string | null = null;

/**
 * Checks that text from a select box is one of the known categories.
 * @param value the selected value
 * @returns true if it is a Category
 */
function isCategory(value: string): value is Category {
  return CATEGORIES.includes(value as Category);
}

/**
 * Shows a message (like an error), or hides it when the message is empty.
 * @param element the paragraph that shows the message
 * @param message the text, or "" to hide it
 */
function showMessage(element: HTMLParagraphElement, message: string): void {
  element.textContent = message;
  element.hidden = message === "";
}

/** Saves every book to the browser's localStorage. */
function save(): void {
  saveData(localStorage, "shelf", shelf.toData());
}

/** Fills the book list and selects the open book. */
function renderBooks(): void {
  const options = shelf.list().map((b) => new Option(b.name, b.id));
  bookSelect.replaceChildren(...options);
  bookSelect.value = shelf.current().id;
  // The last book cannot be deleted, so its button is turned off
  deleteBookButton.disabled = shelf.list().length === 1;
}

/** Shows the open book: its expenses, budget and totals. Used after switching books. */
function openCurrentBook(): void {
  tracker = shelf.current().tracker;
  stopEditing(); // an expense from the old book must not stay in the form
  editingBudget = false; // nor an open budget form
  fillBudgetForm();
  renderBooks();
  render();
}

/**
 * Shows the book name form, for a new book or to rename the open one.
 * @param mode "new" or "rename"
 */
function showBookForm(mode: "new" | "rename"): void {
  bookFormMode = mode;
  bookFormLabel.textContent = mode === "new" ? "Name of the new book" : "New name for this book";
  bookNameInput.value = mode === "new" ? "" : shelf.current().name;
  showMessage(bookError, "");
  showMessage(bookMessage, "");
  bookForm.hidden = false;
  bookNameInput.focus();
}

/** Hides the book name form. */
function hideBookForm(): void {
  bookFormMode = null;
  bookForm.hidden = true;
  showMessage(bookError, "");
}

/**
 * Makes the browser download a file.
 * @param contents the file's contents
 * @param fileName the name to save it as
 */
function downloadFile(contents: Blob, fileName: string): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(contents);
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(link.href); // free the memory used by the file
}

/**
 * Fills a select box with one option per category.
 * @param select the select box to fill
 * @param includeAll true to add an "All" option first (used by the filter)
 */
function fillCategoryOptions(select: HTMLSelectElement, includeAll: boolean): void {
  const choices = includeAll ? ["All", ...CATEGORIES] : CATEGORIES;
  for (const choice of choices) {
    select.add(new Option(choice, choice));
  }
}

/**
 * Gets the category chosen in the filter.
 * @returns a Category, or "All"
 */
function selectedFilterCategory(): Category | "All" {
  const value = filterCategory.value;
  return isCategory(value) ? value : "All";
}

/**
 * Updates the budget card. With no budget, only the form shows.
 * With a budget, the totals and the Edit and Remove buttons show, and the
 * form only opens while the budget is being edited.
 */
function renderBudget(): void {
  const budget = tracker.getBudget();

  // The form shows when there is no budget yet, or while editing one
  budgetForm.hidden = budget !== null && !editingBudget;
  budgetSubmitButton.textContent = budget === null ? "Set budget" : "Save changes";
  cancelBudgetButton.hidden = !editingBudget;
  // Edit and Remove show only when a budget is set and the form is closed
  budgetActions.hidden = budget === null || editingBudget;

  if (budget === null) {
    budgetTitle.textContent = "No budget set";
    budgetStats.hidden = true;
    budgetWarning.hidden = true;
    return;
  }

  // After the null check above, TypeScript knows budget is a Budget here
  budgetTitle.textContent = `Budget: ${periodLabel(budget.startDate, budget.endDate)}`;
  budgetStats.hidden = false;
  spentText.textContent = formatCents(tracker.spentInBudget());
  budgetText.textContent = formatCents(budget.amountCents);
  remainingText.textContent = formatCents(tracker.remaining());

  // Warn when spending in the period went over the budget
  if (tracker.isOverBudget()) {
    budgetWarning.textContent = `Over budget by ${formatCents(-tracker.remaining())}!`;
    budgetWarning.hidden = false;
  } else {
    budgetWarning.hidden = true;
  }
}

/** Fills the budget form with the current budget, or empties it if there is none. */
function fillBudgetForm(): void {
  const budget = tracker.getBudget();
  budgetAmountInput.value = budget === null ? "" : (budget.amountCents / 100).toFixed(2);
  budgetStartInput.value = budget === null ? "" : formatDate(budget.startDate);
  budgetEndInput.value = budget === null ? "" : formatDate(budget.endDate);
  updateBudgetPreview();
}

/**
 * Shows the period typed into the budget form in words, like
 * "1 December 2026 to 31 May 2027 (182 days)", so the user can check it
 * before saving. Shows a hint instead while the dates are not valid yet.
 */
function updateBudgetPreview(): void {
  const startText = budgetStartInput.value.trim();
  const endText = budgetEndInput.value.trim();
  const startDate = parseDate(startText);
  const endDate = parseDate(endText);

  // Work out what to show, from "nothing typed yet" to "a valid period"
  let message: string;
  let isProblem = true;
  if (startText === "" || endText === "") {
    message = "Enter a start and an end date to see the period.";
    isProblem = false;
  } else if (startDate === null || endDate === null) {
    message = "Type dates as DD/MM/YYYY, for example 01/12/2026.";
  } else if (endDate < startDate) {
    message = "The end date must be on or after the start date.";
  } else {
    message = `Period: ${periodLabel(startDate, endDate)}`;
    isProblem = false;
  }

  budgetPreview.textContent = message;
  // toggle adds the class when isProblem is true and removes it when false
  budgetPreview.classList.toggle("problem", isProblem);
}

/**
 * Draws one bar per category, sized by its share of the filtered spending.
 * @param list the expenses currently shown
 */
function renderCategoryBars(list: Expense[]): void {
  const totals = tracker.totalsByCategory(list);
  const overall = tracker.total(list);
  categoryBars.replaceChildren(); // remove the old bars

  for (const category of CATEGORIES) {
    // Percentage of the total; avoid dividing by zero when nothing is spent
    const percent = overall > 0 ? (totals[category] / overall) * 100 : 0;

    const row = document.createElement("div");
    row.className = "bar-row";

    const label = document.createElement("span");
    label.textContent = category;

    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    fill.style.width = `${percent}%`;
    track.append(fill);

    const amount = document.createElement("span");
    amount.textContent = formatCents(totals[category]);

    row.append(label, track, amount);
    categoryBars.append(row);
  }
}

/**
 * Builds the list item for one expense, with Edit and Delete buttons.
 * textContent is used instead of innerHTML so a description can never
 * be run as HTML code.
 * @param expense the expense to show
 * @returns the finished list item
 */
function createExpenseItem(expense: Expense): HTMLLIElement {
  const item = document.createElement("li");

  const details = document.createElement("div");
  const description = document.createElement("strong");
  description.textContent = expense.description;
  const info = document.createElement("span");
  info.className = "muted";
  info.textContent = `${formatDate(expense.date)} - ${expense.category}`;
  details.append(description, info);

  const amount = document.createElement("span");
  amount.className = "amount";
  amount.textContent = formatCents(expense.amountCents);

  const editButton = document.createElement("button");
  editButton.type = "button";
  editButton.className = "secondary";
  editButton.textContent = "Edit";
  editButton.addEventListener("click", () => startEditing(expense));

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "danger";
  deleteButton.textContent = "Delete";
  deleteButton.addEventListener("click", () => {
    // Ask first, because a deleted expense cannot be brought back
    if (confirm(`Delete "${expense.description}"?`)) {
      tracker.remove(expense.id);
      if (editingId === expense.id) {
        stopEditing();
      }
      save();
      render();
    }
  });

  item.append(details, amount, editButton, deleteButton);
  return item;
}

/**
 * Describes what the filters are showing, like "(December 2026, all categories)"
 * or "(all months, Food)".
 * @returns the description, in brackets
 */
function filterLabel(): string {
  let monthPart = "all months";
  if (filterMonth.value !== "") {
    const [year, month] = filterMonth.value.split("-").map(Number); // "2026-12" -> 2026, 12
    monthPart = monthTitle(year, month);
  }
  const category = selectedFilterCategory();
  const categoryPart = category === "All" ? "all categories" : category;
  return `(${monthPart}, ${categoryPart})`;
}

/** Redraws the list, the category bars and the budget card. */
function render(): void {
  const list = tracker.filter(filterMonth.value, selectedFilterCategory());

  // Say what the filters are showing, so totals are never mistaken for everything
  barsFilter.textContent = filterLabel();
  listFilter.textContent = filterLabel();

  expenseList.replaceChildren(...list.map(createExpenseItem));
  emptyMessage.hidden = list.length > 0;
  listTotal.textContent = `(${list.length}, total ${formatCents(tracker.total(list))})`;

  renderCategoryBars(list);
  renderBudget();
}

/**
 * Puts an expense into the form so the user can change it.
 * @param expense the expense to edit
 */
function startEditing(expense: Expense): void {
  editingId = expense.id;
  // Show kobo as naira, like 1250 -> "12.50"
  amountInput.value = (expense.amountCents / 100).toFixed(2);
  categorySelect.value = expense.category;
  dateInput.value = formatDate(expense.date);
  descriptionInput.value = expense.description;

  formTitle.textContent = "Edit expense";
  submitButton.textContent = "Save changes";
  cancelEditButton.hidden = false;
  showMessage(formError, "");
  amountInput.focus();
}

/** Leaves edit mode and empties the form for a new expense. */
function stopEditing(): void {
  editingId = null;
  expenseForm.reset();
  dateInput.value = formatDate(today());
  formTitle.textContent = "Add an expense";
  submitButton.textContent = "Add expense";
  cancelEditButton.hidden = true;
  showMessage(formError, "");
}

// Add a new expense, or save changes to the one being edited
expenseForm.addEventListener("submit", (event) => {
  event.preventDefault(); // stop the browser from reloading the page

  const amountCents = toCents(amountInput.value);
  const category = categorySelect.value;
  const date = parseDate(dateInput.value); // "07/12/2026" -> "2026-12-07"
  const description = descriptionInput.value.trim();

  // Check every field and show the first problem found
  if (amountCents === null) {
    showMessage(formError, `Enter an amount ${AMOUNT_RULES}.`);
    return;
  }
  if (!isCategory(category)) {
    showMessage(formError, "Choose a category.");
    return;
  }
  if (date === null) {
    showMessage(formError, "Enter the date as DD/MM/YYYY, for example 07/12/2026.");
    return;
  }
  if (description === "") {
    showMessage(formError, "Enter a description.");
    return;
  }

  // After the checks above, TypeScript knows amountCents is a number,
  // category is a Category and date is a string, so this object matches NewExpense
  const data = { amountCents, category, date, description };
  if (editingId === null) {
    tracker.add(data);
  } else {
    tracker.edit(editingId, data);
  }

  save();
  stopEditing();
  render();
});

cancelEditButton.addEventListener("click", stopEditing);

// Update the period preview on every key press in either date box
budgetStartInput.addEventListener("input", updateBudgetPreview);
budgetEndInput.addEventListener("input", updateBudgetPreview);

// Set the budget from the amount, start date and end date
budgetForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const amountCents = toCents(budgetAmountInput.value);
  const startDate = parseDate(budgetStartInput.value);
  const endDate = parseDate(budgetEndInput.value);

  // Check every field and show the first problem found
  if (amountCents === null) {
    showMessage(budgetError, `Enter a budget ${AMOUNT_RULES}.`);
    return;
  }
  if (startDate === null || endDate === null) {
    showMessage(budgetError, "Enter both dates as DD/MM/YYYY, for example 01/12/2026.");
    return;
  }
  if (endDate < startDate) {
    showMessage(budgetError, "The end date must be on or after the start date.");
    return;
  }

  tracker.setBudget({ amountCents, startDate, endDate });
  editingBudget = false; // close the form
  showMessage(budgetError, "");
  save();
  render();
});

// Open the form to change the budget
editBudgetButton.addEventListener("click", () => {
  editingBudget = true;
  fillBudgetForm(); // start from the saved values
  render();
  budgetAmountInput.focus();
});

// Close the form without saving, putting the saved values back
cancelBudgetButton.addEventListener("click", () => {
  editingBudget = false;
  showMessage(budgetError, "");
  fillBudgetForm();
  render();
});

// Remove the budget completely
removeBudgetButton.addEventListener("click", () => {
  tracker.setBudget(null);
  editingBudget = false;
  showMessage(budgetError, "");
  save();
  fillBudgetForm();
  render();
});

// Redraw whenever a filter changes
filterMonth.addEventListener("change", render);
filterCategory.addEventListener("change", render);

clearFiltersButton.addEventListener("click", () => {
  filterMonth.value = "";
  filterCategory.value = "All";
  render();
});

// Download the open book (name, expenses and budget) as a JSON backup
exportButton.addEventListener("click", () => {
  const json = JSON.stringify(shelf.backup(), null, 2); // 2 = indent nicely
  const fileName = `${safeFileName(shelf.current().name)}-${today()}.json`;
  downloadFile(new Blob([json], { type: "application/json" }), fileName);
});

// Download the open book's expenses and a summary as an Excel (.xlsx) file
exportExcelButton.addEventListener("click", async () => {
  // Disable the button while the file is built so it is not clicked twice
  exportExcelButton.disabled = true;
  try {
    // await waits for the file to be built and downloaded
    await downloadWorkbook(tracker, `${safeFileName(shelf.current().name)}-expenses-${today()}.xlsx`);
    showMessage(exportError, "");
  } catch {
    showMessage(exportError, "Sorry, the Excel file could not be created. Please try again.");
  } finally {
    // finally runs whether it worked or not
    exportExcelButton.disabled = false;
  }
});

// Open the book chosen in the list
bookSelect.addEventListener("change", () => {
  shelf.switchTo(bookSelect.value);
  hideBookForm();
  showMessage(bookMessage, "");
  save(); // remember which book is open
  openCurrentBook();
});

newBookButton.addEventListener("click", () => showBookForm("new"));
renameBookButton.addEventListener("click", () => showBookForm("rename"));
cancelBookButton.addEventListener("click", hideBookForm);

// Create a book or rename the open one
bookForm.addEventListener("submit", (event) => {
  event.preventDefault();
  try {
    if (bookFormMode === "new") {
      shelf.create(bookNameInput.value);
    } else {
      shelf.rename(shelf.current().id, bookNameInput.value);
    }
  } catch (error) {
    // create and rename throw an Error with a message for the user
    showMessage(bookError, (error as Error).message);
    return;
  }
  hideBookForm();
  save();
  openCurrentBook();
});

// Delete the open book after asking, because it cannot be undone
deleteBookButton.addEventListener("click", () => {
  const book = shelf.current();
  const count = book.tracker.getAll().length;
  const question = `Delete the book "${book.name}" and its ${count} expense(s)? This cannot be undone.`;
  if (!confirm(question)) {
    return;
  }
  try {
    shelf.remove(book.id);
  } catch (error) {
    showMessage(bookError, (error as Error).message);
    return;
  }
  hideBookForm();
  showMessage(bookMessage, `Deleted "${book.name}".`);
  save();
  openCurrentBook();
});

// The Import button opens the hidden file chooser
importButton.addEventListener("click", () => importFile.click());

// Read the chosen backup file and add it as a new book
importFile.addEventListener("change", async () => {
  // files?.[0] is the first chosen file, or undefined if none was chosen
  const file = importFile.files?.[0];
  importFile.value = ""; // so choosing the same file again still works
  if (file === undefined) {
    return;
  }

  const text = await file.text(); // read the file's contents
  const backup = parseBackup(text, file.name.replace(/\.json$/i, ""));
  if (backup === null) {
    showMessage(bookMessage, "");
    showMessage(bookError, `"${file.name}" is not an expense backup, so nothing was imported.`);
    return;
  }

  const book = shelf.importBackup(backup);
  hideBookForm();
  showMessage(bookMessage, `Imported "${book.name}" with ${backup.expenses.length} expense(s).`);
  save();
  openCurrentBook();
});

// Set up the page when it first loads
fillCategoryOptions(categorySelect, false);
fillCategoryOptions(filterCategory, true);
dateInput.value = formatDate(today());
// Add the calendar icon to each date box
attachDatePicker(dateInput);
attachDatePicker(budgetStartInput);
attachDatePicker(budgetEndInput);
filterMonth.value = today().slice(0, 7); // start by showing this month
openCurrentBook();
