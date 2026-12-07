// Reads a book backup (a JSON file exported by the app) from the disk, for
// the terminal report. Reading a file takes time, so it is asynchronous.
import { readFile } from "node:fs/promises";
import { parseBackup } from "../src/books";
import type { BookBackup } from "../src/types";

/**
 * Reads and checks a backup file. "async" means it returns a Promise, and
 * "await" pauses this function (not the whole program) until the file is read.
 * @param path where the file is, for example samples/demo-book.json
 * @returns the book's name, expenses and budget
 * @throws Error if the file cannot be read or is not a book backup
 */
export async function readBackup(path: string): Promise<BookBackup> {
  let text: string;
  try {
    text = await readFile(path, "utf8");
  } catch {
    // Replace Node's technical error with a message a user can understand
    throw new Error(`Could not read ${path}. Check that the file exists.`);
  }

  // Name an older backup (a plain list of expenses) after its file
  const fileName = path.split("/").pop()!.replace(/\.json$/, "");
  const backup = parseBackup(text, fileName);
  if (backup === null) {
    throw new Error(`${path} is not a book backup exported by the app.`);
  }
  return backup;
}
