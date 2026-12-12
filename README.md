# CSV Quality Lab

[Open the live demo](https://yadavraj2001.github.io/csv-quality-lab/)

![CSV Quality Lab showing its fictional sample quality report](docs/csv-quality-lab.webp)

CSV Quality Lab is a browser-based data quality workbench for checking a spreadsheet export **before** handing it to a dashboard or loading it into a database. Files stay in the browser; the app has no backend, analytics, external fonts, or API calls.

## Try it

Open the app and choose **Load sample** for a fictional 12-order dataset (8 clean rows, 2 blank cells, 1 duplicate row, 1 malformed row). Or pick or drop your own comma-separated UTF-8 CSV up to 5 MB.

- Browse, search, and filter source rows by status or search within a specific column. The line number is the start of the record in the original file, even with embedded newlines.
- Inspect column types, blank counts, and distinct values.
- Export an issue report with one entry per flagged row, or a clean CSV containing only unflagged rows. The first intact instance of an exact duplicate is retained if it has no other flags.
- Formula-like strings are prefixed with an apostrophe on export as a spreadsheet safety precaution. This deliberately changes those exported cells; the original input remains untouched. Spreadsheet products handle untrusted CSV differently, so inspect unknown files before opening in a spreadsheet.

## Run locally

Requires Python 3 for the development server and Node.js 18+ for tests, with no application packages.

```sh
python -m http.server 8080
# Open http://localhost:8080/
node --test quality.test.mjs
```

Deploy these files to any static web host. Paths are relative, so serving the project under a subdirectory works too. Don't open `index.html` as a file URL: browsers restrict module imports there.

## Rules and limitations

- A header is required. Blank or duplicated labels receive readable unique display names. Fully empty physical lines outside quoted values are ignored.
- Blanks include whitespace-only cells. Byte-for-byte identical **decoded cell values** are duplicates; case and whitespace differences are kept. Embedded CRLF/CR/LF all normalize to LF.
- Width or quoting failures go into the issue report instead of a speculative repair. An unterminated quote may consume the remainder of a file as one bad record because the intended record boundaries are ambiguous.
- Column profiles exclude malformed records but include width-valid duplicates. Inferred types are heuristic (numeric/text/mixed/empty), not a schema guarantee. This tool does not detect domain errors, e.g. an incorrect but validly formatted postal code.

`quality.mjs` handles parsing, profiling and export; `app.mjs` is the UI layer. Regression tests cover quote escaping, malformed records, profiles, and export hardening.
