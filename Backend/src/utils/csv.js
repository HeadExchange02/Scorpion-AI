/**
 * CSV cell escaping that also neutralises spreadsheet formulas: cells starting
 * with = + - @ (or tab/CR) are prefixed with a single quote so Excel/Sheets
 * treat them as text (OWASP CSV injection guidance).
 */
export function csvCell(value) {
  let text = value === null || value === undefined ? "" : value instanceof Date ? value.toISOString() : String(value);
  text = text.replace(/\r?\n/g, " ");
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export function toCsv(header, rows) {
  return `﻿${[header.map(csvCell).join(","), ...rows.map((row) => row.map(csvCell).join(","))].join("\r\n")}`;
}
