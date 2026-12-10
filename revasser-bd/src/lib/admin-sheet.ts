import "server-only";
import crypto from "crypto";
import { revalidateTag, unstable_cache } from "next/cache";
import { callOrderSheet, ordersReady } from "./orders";

// Reading the Google Sheet through Apps Script takes 1–3 seconds, so each admin screen's data is
// kept for a short while. Every save from the website forgets it at once; changes typed straight
// into the sheet appear within CACHE_SECONDS, or immediately with the Refresh button.

const ADMIN_SECRET = process.env.ADMIN_SHEET_SECRET?.trim() ?? "";
export const adminSheetReady = () => ordersReady() && ADMIN_SECRET.length >= 32;

const TAG = "admin-sheet";
const asked = Number(process.env.ADMIN_CACHE_SECONDS ?? "");
/** 0 reads the sheet every time. */
const CACHE_SECONDS = process.env.ADMIN_CACHE_SECONDS && asked >= 0 ? asked : 120;

const LISTS = { report: ["orders", "products"], admin_orders: ["orders"], admin_products: ["products"], admin_coupons: ["coupons"], admin_team: ["team"] } as const;
type Action = keyof typeof LISTS;

// The kept copy holds customer details, so it is stored encrypted.
const key = () => crypto.createHash("sha256").update(`revasser-admin-cache:${ADMIN_SECRET}`).digest();

function seal(value: unknown) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64");
}

function open<T>(sealed: string): T {
  const raw = Buffer.from(sealed, "base64");
  const decipher = crypto.createDecipheriv("aes-256-gcm", key(), raw.subarray(0, 12));
  decipher.setAuthTag(raw.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8"));
}

/** Throws on any refusal or odd reply, so that only good answers are ever kept. */
async function fetchSheet(action: Action) {
  const reply = await callOrderSheet<Record<string, unknown>>({ action, admin: ADMIN_SECRET });
  if (reply.error || !LISTS[action].every((list) => Array.isArray(reply[list]))) throw new Error(reply.error || "unexpected reply");
  return { ...reply, readAt: Date.now() };
}

// `slot` changes every CACHE_SECONDS, so an old copy is never shown while a new one is fetched.
// `source` keeps copies from different deployments or sheets apart.
const kept = unstable_cache(async (action: Action, _slot: number, _source: string) => seal(await fetchSheet(action)), ["admin-sheet-v1"], {
  revalidate: CACHE_SECONDS || 1,
  tags: [TAG],
});

/** Call only after checking the admin session. */
export async function readAdminSheet<T extends object>(action: Action): Promise<T & { readAt: number }> {
  if (!CACHE_SECONDS) return (await fetchSheet(action)) as unknown as T & { readAt: number };
  const source = crypto.createHmac("sha256", key()).update(`${process.env.VERCEL_DEPLOYMENT_ID ?? ""} ${process.env.ORDERS_SCRIPT_URL ?? ""}`).digest("hex");
  return open<T & { readAt: number }>(await kept(action, Math.floor(Date.now() / (CACHE_SECONDS * 1000)), source));
}

/** Call after anything that may have changed the sheet. Works only inside an API route or action. */
export const forgetAdminSheet = () => revalidateTag(TAG);
