export function parseCSV(text) {
  const input = text.replace(/^\uFEFF/, "");
  const records = [];
  let fields = [], field = "", error = "", state = "start", line = 1, first = 1, touched = false;
  const cell = () => { fields.push(field); field = ""; state = "start"; };
  const record = () => {
    cell();
    if (touched || fields.length !== 1 || fields[0] !== "") records.push({ line: first, values: fields, error });
    fields = []; error = ""; touched = false;
  };
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const newline = ch === "\r" || ch === "\n";
    if (newline) {
      if (ch === "\r" && input[i + 1] === "\n") i++;
      if (state === "quoted") field += "\n";
      else { record(); first = line + 1; }
      line++;
    } else if (state === "quoted") {
      if (ch === '"' && input[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') state = "closed";
      else field += ch;
    } else if (ch === ",") {
      touched = true; cell();
    } else if (state === "start" && ch === '"') {
      touched = true; state = "quoted";
    } else if (state === "closed") {
      error ||= "Unexpected character after closing quote";
      field += ch; state = "plain";
    } else {
      if (ch === '"') error ||= "Unexpected quote in an unquoted field";
      field += ch; state = "plain";
    }
  }
  if (state === "quoted") error ||= "Unclosed quoted field";
  record();
  return records;
}

const missing = value => value.trim() === "";

export function analyzeCSV(text) {
  const [header, ...input] = parseCSV(text);
  if (!header || header.error || header.values.every(missing)) throw new Error("The first non-empty record must be a valid header.");
  if (header.values.length > 250) throw new Error("This file has more than 250 columns. Select a smaller export.");
  const used = new Set();
  const columns = header.values.map((value, i) => {
    const base = value.trim() || "Column " + (i + 1);
    let label = base, n = 2;
    while (used.has(label.toLowerCase())) label = base + " (" + n++ + ")";
    used.add(label.toLowerCase());
    return { label, values: new Set(), missing: 0, numeric: 0, populated: 0 };
  });
  const seen = new Set();
  const counts = { missing: 0, duplicate: 0, malformed: 0, clean: 0 };
  const rows = input.map(({line,values,error}) => {
    const tags = [];
    const malformed = error || (values.length !== columns.length ? "Expected " + columns.length + " fields, got " + values.length : "");
    if (malformed) { counts.malformed++; tags.push("Malformed"); return { line, values, tags, message: malformed }; }
    const gaps = [];
    columns.forEach((column, i) => {
      const value = values[i].trim();
      if (!value) { counts.missing++; column.missing++; gaps.push(column.label); return; }
      column.populated++;
      column.values.add(value);
      if (/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(value) && Number.isFinite(Number(value))) column.numeric++;
    });
    if (gaps.length) tags.push("Missing");
    const fingerprint = JSON.stringify(values);
    const duplicate = seen.has(fingerprint);
    if (duplicate) { counts.duplicate++; tags.push("Duplicate"); }
    seen.add(fingerprint);
    if (!tags.length) counts.clean++;
    return { line, values, tags, message: [gaps.length ? "Blank: " + gaps.join(", ") : "", duplicate ? "Exact repeat of an earlier valid-width record" : ""].filter(Boolean).join("; ") };
  });
  return { columns: columns.map(c => ({
    label:c.label, missing:c.missing, unique:c.values.size,
    type: !c.populated ? "Empty" : c.numeric === c.populated ? "Numeric" : c.numeric ? "Mixed" : "Text"
  })), rows, counts };
}

function spreadsheetCell(value) {
  const text = String(value);
  // Keep simple numeric data numeric; neutralize formula prefixes and controls.
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text);
  const safe = !numeric && (/^\s*[=+@＝＋＠－-]/u.test(text) || /^[\s\uFEFF]*[\t\r\n]/u.test(text) || /^\uFEFF/.test(text)) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function makeCSV(records) {
  return records.map(row => row.map(spreadsheetCell).join(",")).join("\r\n") + "\r\n";
}

export function reportCSV(result, mode) {
  if (mode === "clean") return makeCSV([result.columns.map(c => c.label), ...result.rows.filter(r => !r.tags.length).map(r => r.values)]);
  return makeCSV([["source_line", "issues", "detail"], ...result.rows.filter(r => r.tags.length).map(r => [r.line, r.tags.join("; "), r.message])]);
}

export const DEMO = 'order_id,city,product,units,revenue_inr,notes\r\n' +
  '1001,Lucknow,Desk lamp,2,2998,Delivered\r\n' +
  '1002,Kanpur,"Notebook, A5",4,596,Repeat buyer\r\n' +
  '1003,Delhi,Plant stand,1,1199,Gift wrap\r\n' +
  '1004,Noida,Desk lamp,,1499,Quantity missing\r\n' +
  '1005,Lucknow,Water bottle,3,1347,"Warehouse A\r\nFollow-up pending"\r\n' +
  '1002,Kanpur,"Notebook, A5",4,596,Repeat buyer\r\n' +
  '1006,,Laptop stand,1,2499,City missing\r\n' +
  '1007,Jaipur,Pen set,2,598\r\n' +
  '1008,Agra,Notebook,1,149,Delivered\r\n' +
  '1009,Pune,Water bottle,2,898,Delivered\r\n' +
  '1010,Indore,Laptop stand,1,2499,Delivered\r\n' +
  '1011,Delhi,Desk lamp,1,1499,Delivered';
