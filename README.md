# Overview

As a software engineer, I wanted to learn TypeScript by building a real web app, not just small exercises. I was most interested in how a type system can catch mistakes before the code ever runs, especially with data that comes from outside the program, like form input and saved files.

**typescript-expense-tracker** is an expense and budget tracker that runs in the browser. You can record expenses with an amount, category, date and description, then edit or delete them. You can set a budget for any period between a start date and an end date, and the app shows how much you have spent, how much is left, and warns you when you go over. Spending is totaled by category and shown as bars, and the list can be filtered by month and category.

Expenses are kept in **books**, so someone running several businesses can keep each one's money separate, with its own budget. Amounts are in Nigerian Naira and dates are written day first (DD/MM/YYYY), with a pop-up calendar that starts weeks on Monday. Everything is saved in the browser, so it is still there when the page is reopened. A book can be exported to Excel (.xlsx) or to a JSON backup, and a JSON backup can be imported again as a new book.

There is also a terminal command that reads a JSON backup and prints a report of the book (its expenses, totals by category and budget) to the terminal, using the same TypeScript classes as the web page.

## How to run it

You need [Node.js](https://nodejs.org/) (version 20 or newer).

```
npm install      # download the tools and libraries
npm run dev      # start the app, then open http://localhost:5173
npm test         # run the automated tests
npm run report   # print a report of the sample book to the terminal
npm run report -- my-backup.json   # print a report of your own JSON backup
npm run build    # check the types and build the app into dist/
```

## Purpose

I wanted a simple way to see where my money goes and to stay inside a budget, and I wanted it to handle naira and Nigerian dates properly. Writing it let me practise the parts of TypeScript that make it different from JavaScript: interfaces, union types like `"Food" | "Transport" | "Bills"`, generic functions, type guards that check unknown data, utility types like `Omit<>`, `Partial<>` and `Record<>`, classes with `private` fields, recursion, `async`/`await`, and throwing and catching errors, all with strict mode turned on. I also learned to store money as whole kobo instead of decimals, so totals are always exact.

[Software Demo Video](https://youtu.be/THU-H_-6pf4)

# Development Environment

* Visual Studio Code and a Linux terminal (Ubuntu on WSL2)
* Node.js 22 and npm
* Vite 8 to run the app while developing and to build it
* Vitest 5 for the automated tests, with jsdom to test the page in a simulated browser
* tsx to run the TypeScript terminal command with Node.js
* Git and GitHub for version control

The app is written in **TypeScript 7** with strict mode on, plus HTML and CSS. It uses one library, [write-excel-file](https://www.npmjs.com/package/write-excel-file), to create the Excel files. Everything else uses the browser's built-in features, like `localStorage` for saving.

# Useful Websites

* [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html)
* [TypeScript: Narrowing and type guards](https://www.typescriptlang.org/docs/handbook/2/narrowing.html)
* [TypeScript: Utility Types](https://www.typescriptlang.org/docs/handbook/utility-types.html)
* [Vite Guide](https://vite.dev/guide/)
* [Vitest Guide](https://vitest.dev/guide/)
* [MDN: Window.localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)

# Future Work

* Save books to a cloud database so they can be used on more than one device
* Let users add their own categories
* Set a budget for each category, not only the whole book
* Show spending over time with a chart
* Show totals across all books
