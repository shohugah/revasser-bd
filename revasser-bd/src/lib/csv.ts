// Plain CSV for spreadsheets. A text cell that starts with = + - @ is made safe so a spreadsheet
// never runs it as a formula. Numbers are written as they are.
const RISKY = /^[=+\-@\t\r]/;

export function cell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let s = typeof value === "number" ? String(value) : String(value);
  if (typeof value !== "number" && RISKY.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** A leading byte-order mark lets Excel read the taka sign and Bangla names correctly. */
export const toCsv = (head: string[], rows: unknown[][]) => "﻿" + [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
