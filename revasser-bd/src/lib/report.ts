import "server-only";
import { adminSheetReady, readAdminSheet } from "./admin-sheet";
import type { Report } from "./stats";

/** Call only after requireAdmin(). Returns a plain explanation instead of throwing. */
export async function getReport(): Promise<{ report: Report; readAt: number } | { problem: string }> {
  // Reading the whole order list needs a second secret that only the admin area uses.
  if (!adminSheetReady()) return { problem: "Reports are not set up yet. Add the ADMIN_SHEET_SECRET setting in Vercel, then deploy again." };
  try {
    const reply = await readAdminSheet<Report>("report");
    return { report: { orders: reply.orders, products: reply.products }, readAt: reply.readAt };
  } catch (err) {
    const error = err instanceof Error ? err.message : "";
    if (error === "unknown action") return { problem: "Your Google Apps Script is an older version. Paste the new Code.gs and deploy a new version." };
    if (error === "admin forbidden") return { problem: "The sheet refused the admin secret. Check that ADMIN_SHEET_SECRET in Vercel matches ADMIN_SECRET in Apps Script." };
    console.error("Admin report not read:", err);
    return { problem: "Could not read your Google Sheet just now. Reload the page in a minute." };
  }
}
