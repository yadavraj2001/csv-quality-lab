import test from "node:test";
import assert from "node:assert/strict";
import { analyzeCSV, parseCSV, makeCSV, reportCSV, DEMO } from "./quality.mjs";

test("parses BOM, CRLF, escaped double quotes, commas and embedded line breaks", () => {
  const rows = parseCSV('\uFEFFName,Note\r\nSam,"Hello, ""world""\r\nsecond line"\r\nLee,ok');
  assert.deepEqual(rows.map(row => row.line), [1,2,4]);
  assert.deepEqual(rows[1].values, ["Sam",'Hello, "world"\nsecond line']);
});

test("supports empty quoted fields and distinguishes empty physical lines", () => {
  assert.deepEqual(parseCSV('a,b\r\n\r\n"",\n').map(row=>row.values),[["a","b"],["",""]]);
});

test("tracks malformed quote syntax, width and line numbers", () => {
  const result = analyzeCSV('a,b\nab"cd,x\n"foo"bar,x\nx\n"gone,x');
  assert.deepEqual(result.rows.map(row=>row.line),[2,3,4,5]);
  assert.equal(result.counts.malformed,4);
  assert.match(result.rows[3].message,/Unclosed/);
});

test("profiles data and only flags exact repeat rows after their first occurrence", () => {
  const result = analyzeCSV('Id,id,\n1, ,red\n1, ,red\n2,blue, blue \nshort');
  assert.deepEqual(result.columns.map(c=>c.label),["Id","id (2)","Column 3"]);
  assert.deepEqual(result.counts,{missing:2,duplicate:1,malformed:1,clean:1});
  assert.deepEqual(result.rows[1].tags,["Missing","Duplicate"]);
  assert.deepEqual(result.columns[0],{label:"Id",missing:0,unique:2,type:"Numeric"});
});

test("rejects invalid or entirely blank headers", () => {
  assert.throws(()=>analyzeCSV(""));
  assert.throws(()=>analyzeCSV(", \n1,2"));
  assert.throws(()=>analyzeCSV('a"b,c\n1,2'));
});

test("exports safe spreadsheet cells while preserving numeric negatives", () => {
  const roundtrip = parseCSV(makeCSV([["=SUM(1,2)"," +f()","@f","-cmd","-3","a,\"b\"","\tdata","＝1+1"]]))[0].values;
  assert.deepEqual(roundtrip,["'=SUM(1,2)","' +f()","'@f","'-cmd","-3",'a,"b"',"'\tdata","'＝1+1"]);
});

test("exports clean records separately from issues", () => {
  const audit = analyzeCSV(DEMO);
  assert.equal(audit.rows.length,12);
  assert.deepEqual(audit.counts,{missing:2,duplicate:1,malformed:1,clean:8});
  assert.equal(parseCSV(reportCSV(audit,"clean")).length,9);
  assert.equal(parseCSV(reportCSV(audit,"issues")).length,5);
});
