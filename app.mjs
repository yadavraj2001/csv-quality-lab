import { analyzeCSV, DEMO, reportCSV } from "./quality.mjs";
const byId = id => document.getElementById(id);
const $ = Object.fromEntries(["choose","sample","file","drop","notice","results","dataset","metrics","columns","query","col","filter","table-head","table-body","page-count","prev","next","issues","clean"].map(id => [id, byId(id)]));
const element = (tag,text,cls) => {
  const node = document.createElement(tag);
  if (text != null) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
let result, filename, page = 1, request = 0;
const pageSize = 15;
const format = new Intl.NumberFormat("en-IN");
const number = n => format.format(n);
function notice(text, error = false) { $.notice.textContent = text; $.notice.classList.toggle("error", error); }
function report(csv, label) {
  try {
    const analyzed = analyzeCSV(csv);
    if (!analyzed.rows.length) throw new Error("The file has a header but no data records.");
    result = analyzed; filename = label; page = 1;
    $.query.value = $.filter.value = "";
    $.col.replaceChildren(new Option("Any column", ""));
    $.dataset.textContent = label + " · " + number(result.rows.length) + " records · " + number(result.columns.length) + " columns";
    $.metrics.replaceChildren(...[
      ["Rows", result.rows.length], ["Clean rows", result.counts.clean], ["Blank cells", result.counts.missing],
      ["Duplicate rows", result.counts.duplicate], ["Malformed rows", result.counts.malformed]
    ].map(([name, count]) => {
      const card = element("dl", null, "metric");
      card.append(element("dt", name), element("dd", number(count)));
      return card;
    }));
    $.columns.replaceChildren(...result.columns.map((column,i) => {
      $.col.add(new Option(column.label, String(i)));
      const item = element("div", null, "profile-row");
      item.append(element("span", column.type, "type"), element("strong", column.label), element("div", number(column.missing) + " blank · " + number(column.unique) + " distinct", "muted"));
      return item;
    }));
    const heading = element("tr");
    ["Line","Quality",...result.columns.map(c => c.label)].forEach(label => {
      const cell = element("th", label); cell.scope = "col"; heading.append(cell);
    });
    $["table-head"].replaceChildren(heading);
    $.results.hidden = false;
    $.issues.disabled = !result.rows.some(row => row.tags.length);
    $.clean.disabled = !result.counts.clean;
    render();
    notice("Report ready. Your CSV was processed on this device.");
  } catch (err) { notice(err.message + (result ? " The previous report is still shown." : ""), true); }
}
function render() {
  if (!result) return;
  const query = $.query.value.trim().toLowerCase();
  const col = $.col.value;
  const filter = $.filter.value;
  const list = result.rows.filter(row =>
    (!filter || (filter === "Clean" ? !row.tags.length : row.tags.includes(filter))) &&
    (!query || (col === "" ? row.values.some(v => v.toLowerCase().includes(query)) : (row.values[Number(col)] || "").toLowerCase().includes(query)))
  );
  const last = Math.max(1, Math.ceil(list.length / pageSize)); page = Math.min(last, Math.max(1, page));
  const start = (page - 1) * pageSize;
  const fragment = document.createDocumentFragment();
  for (const row of list.slice(start, start + pageSize)) {
    const tr = element("tr"); tr.append(element("td", number(row.line)));
    const status = element("td", null, "issue-cell");
    (row.tags.length ? row.tags : ["Clean"]).forEach(tag => status.append(element("span", tag, "pill" + (tag === "Clean" ? " clean" : ""))));
    if (row.message) status.append(element("span", row.message, "row-detail"));
    tr.append(status);
    result.columns.forEach((c,i) => {
      const value = row.values[i] ?? "";
      const cell = element("td", value.trim() ? value : "—");
      if (value.trim()) cell.title = value;
      else cell.className = "muted";
      tr.append(cell);
    });
    fragment.append(tr);
  }
  if (!list.length) {
    const row = element("tr"); const cell = element("td", "No rows match these filters.", "muted"); cell.colSpan = result.columns.length + 2; row.append(cell); fragment.append(row);
  }
  $["table-body"].replaceChildren(fragment);
  $["page-count"].textContent = list.length ? number(start + 1) + "–" + number(Math.min(start + pageSize,list.length)) + " of " + number(list.length) + " rows" : "0 matching rows";
  $.prev.disabled = page <= 1; $.next.disabled = page >= last;
}
async function read(file) {
  if (!file) return;
  const current = ++request;
  if (!/\.csv$/i.test(file.name)) { notice("Choose a file with a .csv extension.", true); return; }
  if (file.size > 5_000_000) { notice("This file is over 5 MB. Export a smaller subset and try again.", true); return; }
  notice("Reading " + file.name + "…");
  try {
    const content = new TextDecoder("utf-8", {fatal:true}).decode(await file.arrayBuffer());
    if (current === request) report(content, file.name);
  } catch { if (current === request) notice("Could not read that file as UTF-8. Save it as CSV UTF-8 and try again.", true); }
}
function download(mode) {
  if (!result) return;
  const url = URL.createObjectURL(new Blob([reportCSV(result,mode)], {type:"text/csv;charset=utf-8"}));
  const a = element("a");
  a.href = url; a.download = filename.replace(/\.csv$/i,"") + "-" + mode + ".csv";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notice(mode === "clean" ? "Downloaded only rows with no audit flags." : "Downloaded one entry per flagged row.");
}
$.choose.addEventListener("click", () => $.file.click());
$.file.addEventListener("change", () => { read($.file.files[0]); $.file.value = ""; });
$.sample.addEventListener("click", () => { request++; report(DEMO,"sample-orders.csv"); });
$.drop.addEventListener("dragover", event => { event.preventDefault(); $.drop.classList.add("drag"); });
$.drop.addEventListener("dragleave", event => { if (!$.drop.contains(event.relatedTarget)) $.drop.classList.remove("drag"); });
$.drop.addEventListener("drop", event => { event.preventDefault(); $.drop.classList.remove("drag"); read(event.dataTransfer.files[0]); });
[$.query,$.col,$.filter].forEach(input => input.addEventListener(input === $.query ? "input" : "change", () => { page = 1; render(); }));
$.prev.addEventListener("click", () => { page--; render(); });
$.next.addEventListener("click", () => { page++; render(); });
$.issues.addEventListener("click", () => download("issues"));
$.clean.addEventListener("click", () => download("clean"));
report(DEMO, "sample-orders.csv");