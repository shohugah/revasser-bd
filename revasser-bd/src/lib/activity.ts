import "server-only";
import { callOrderSheet, ordersReady } from "./orders";

// Who changed what on the website, kept in the Activity tab of the Google Sheet. Product, price,
// stock, order and coupon changes are already written there by the sheet itself; this adds the
// changes that are saved to the website's files. Never put passwords, keys or customer details here.

const ADMIN_SECRET = process.env.ADMIN_SHEET_SECRET?.trim() ?? "";
const ready = () => ordersReady() && ADMIN_SECRET.length >= 32;

export type ActivityLine = { date: string; admin: string; subject: string; field: string; oldValue: string; newValue: string };

/** Writes one line. A problem here is only reported in the logs: it must never fail the save it describes. */
export async function logActivity(by: string, subject: string, field: string, oldValue = "", newValue = "") {
  if (!ready()) return;
  try {
    const reply = await callOrderSheet({ action: "log", admin: ADMIN_SECRET, by, subject, field, oldValue, newValue });
    if (reply.error) console.error("Activity not written:", reply.error);
  } catch (err) {
    console.error("Activity not written:", err);
  }
}

/** The names of the top-level values that differ, for a short "what changed" note. */
export function changedNames(before: unknown, after: unknown): string {
  const a = (before ?? {}) as Record<string, unknown>;
  const b = (after ?? {}) as Record<string, unknown>;
  const names = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]));
  return names.length ? `Changed: ${names.join(", ").slice(0, 200)}` : "Saved, no change";
}

/** Call only after checking the admin session. */
export async function listActivity(): Promise<{ lines: ActivityLine[] } | { problem: string }> {
  if (!ready()) return { problem: "The admin connection to your sheet is not set up yet. Add the ADMIN_SHEET_SECRET setting in Vercel, then deploy again." };
  try {
    const reply = await callOrderSheet<{ activity?: ActivityLine[] }>({ action: "admin_activity", admin: ADMIN_SECRET });
    if (reply.error === "unknown action") return { problem: "Your Google Apps Script is an older version. Paste the new Code.gs and deploy a new version." };
    if (reply.error || !Array.isArray(reply.activity)) throw new Error(reply.error || "unexpected reply");
    return { lines: reply.activity };
  } catch (err) {
    console.error("Activity not read:", err);
    return { problem: "Could not read your Google Sheet just now. Reload the page in a minute." };
  }
}
