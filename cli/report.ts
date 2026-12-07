// The terminal command: prints a report of a book backup to the terminal.
// Run it with:  npm run report                       (uses the sample book)
//          or:  npm run report -- path/to/backup.json
import { readBackup } from "./readBackup";
import { reportLines } from "../src/report";

/** The file to use when no file is given. */
const SAMPLE_FILE = "samples/demo-book.json";

/**
 * Reads the backup, then prints the report one line at a time.
 * Any error is caught here and shown as a short message.
 */
async function main(): Promise<void> {
  // process.argv holds the words typed after the command; the file is the third
  const path = process.argv[2] ?? SAMPLE_FILE;
  try {
    const backup = await readBackup(path);
    for (const line of reportLines(backup)) {
      console.log(line);
    }
  } catch (error) {
    console.error(`Error: ${(error as Error).message}`);
    process.exitCode = 1; // tells the terminal the command failed
  }
}

main();
