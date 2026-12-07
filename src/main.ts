// The user interface. This file connects the HTML page to the ExpenseTracker:
// it reads the forms, checks the input, updates the tracker, saves the data,
// and redraws the page whenever something changes.
import "./style.css";
import { ExpenseTracker } from "./tracker";
import { CATEGORIES } from "./types";
import type { Category, Expense } from "./types";
import { toCents, formatCents } from "./money";
import { saveData, loadData, isExpenseList, isBudget } from "./storage";
import { formatDate, parseDate, periodLabel, today } from "./dates";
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

// Load saved data, falling back to an empty list and no budget
const tracker = new ExpenseTracker(
  loadData(localStorage, "expenses", isExpenseList, []),
  loadData(localStorage, "budget", isBudget, null),
);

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
 * Shows an error message, or hides it when the message is empty.
 * @param element the paragraph that shows the error
 * @param message the error text, or "" to hide it
 */
function showError(element: HTMLParagraphElement, message: string): void {
  element.textContent = message;
  element.hidden = message === "";
}

/** Saves the expenses and the budget to the browser's localStorage. */
function save(): void {
  saveData(localStorage, "expenses", tracker.getAll());
  saveData(localStorage, "budget", tracker.getBudget());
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

/** Updates the budget card: the period, spent, budget, remaining and warning. */
function renderBudget(): void {
  const budget = tracker.getBudget();

  // With no budget, show only the heading and the form
  if (budget === null) {
    budgetTitle.textContent = "No budget set";
    budgetStats.hidden = true;
    budgetWarning.hidden = true;
    removeBudgetButton.hidden = true;
    return;
  }

  // After the null check above, TypeScript knows budget is a Budget here
  budgetTitle.textContent = `Budget: ${periodLabel(budget.startDate, budget.endDate)}`;
  budgetStats.hidden = false;
  removeBudgetButton.hidden = false;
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

/** Redraws the list, the category bars and the budget card. */
function render(): void {
  const list = tracker.filter(filterMonth.value, selectedFilterCategory());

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
  showError(formError, "");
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
  showError(formError, "");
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
    showError(formError, "Enter an amount greater than ₦0.");
    return;
  }
  if (!isCategory(category)) {
    showError(formError, "Choose a category.");
    return;
  }
  if (date === null) {
    showError(formError, "Enter the date as DD/MM/YYYY, for example 07/12/2026.");
    return;
  }
  if (description === "") {
    showError(formError, "Enter a description.");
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
    showError(budgetError, "Enter a budget greater than ₦0.");
    return;
  }
  if (startDate === null || endDate === null) {
    showError(budgetError, "Enter both dates as DD/MM/YYYY, for example 01/12/2026.");
    return;
  }
  if (endDate < startDate) {
    showError(budgetError, "The end date must be on or after the start date.");
    return;
  }

  tracker.setBudget({ amountCents, startDate, endDate });
  showError(budgetError, "");
  save();
  render();
});

// Remove the budget completely
removeBudgetButton.addEventListener("click", () => {
  tracker.setBudget(null);
  showError(budgetError, "");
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

// Download every expense as a JSON file, as a backup
exportButton.addEventListener("click", () => {
  const json = JSON.stringify(tracker.getAll(), null, 2); // 2 = indent nicely
  const file = new Blob([json], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `expenses-${today()}.json`;
  link.click();
  URL.revokeObjectURL(link.href); // free the memory used by the file
});

// Download every expense and a summary as an Excel (.xlsx) file
exportExcelButton.addEventListener("click", async () => {
  // Disable the button while the file is built so it is not clicked twice
  exportExcelButton.disabled = true;
  try {
    // await waits for the file to be built and downloaded
    await downloadWorkbook(tracker, `expenses-${today()}.xlsx`);
    showError(exportError, "");
  } catch {
    showError(exportError, "Sorry, the Excel file could not be created. Please try again.");
  } finally {
    // finally runs whether it worked or not
    exportExcelButton.disabled = false;
  }
});

// Set up the page when it first loads
fillCategoryOptions(categorySelect, false);
fillCategoryOptions(filterCategory, true);
dateInput.value = formatDate(today());
// Add the calendar icon to each date box
attachDatePicker(dateInput);
attachDatePicker(budgetStartInput);
attachDatePicker(budgetEndInput);
fillBudgetForm();
filterMonth.value = today().slice(0, 7); // start by showing this month
render();
