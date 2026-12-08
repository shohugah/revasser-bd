import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "./session";
import { can, emailList, type Area, type Role } from "./roles";

export type Admin = User & { roles: Role[] };

// The admin area has its own short session, separate from the customer sign-in.
// Only Google emails listed in the Vercel settings may use it: ADMIN_EMAILS (owner, everything),
// ADMIN_STAFF_EMAILS (orders and customers) and ADMIN_EDITOR_EMAILS (products and website).

export const ADMIN_COOKIE = "rv_admin";
export const ADMIN_MAX_AGE = 60 * 60 * 8;

/** The roles of an email today, read from the settings every time. */
export function rolesOf(email: string): Role[] {
  const e = email.toLowerCase();
  const lists: [Role, string | undefined][] = [["owner", process.env.ADMIN_EMAILS], ["staff", process.env.ADMIN_STAFF_EMAILS], ["editor", process.env.ADMIN_EDITOR_EMAILS]];
  return lists.filter(([, value]) => emailList(value).includes(e)).map(([role]) => role);
}
export const isAdminEmail = (email: string) => rolesOf(email).length > 0;
// Sign-in stays closed until an owner is named.
export const adminReady = () => emailList(process.env.ADMIN_EMAILS).length > 0 && !!key();

// ADMIN_SESSION_SECRET (a Vercel setting, 32+ characters) signs admin sign-ins. It is kept apart
// from ORDERS_SECRET, which the Google Sheet also holds, so the sheet's secret cannot make an admin
// sign-in. Without it, admin sign-in stays off.
function key() {
  const secret = process.env.ADMIN_SESSION_SECRET?.trim() ?? "";
  return secret.length >= 32 ? crypto.createHmac("sha256", secret).update("revasser-admin-v1").digest() : null;
}
const sign = (data: string, k: Buffer) => crypto.createHmac("sha256", k).update(data).digest("base64url");

export function adminSessionValue(user: User): string | null {
  const k = key();
  if (!k || !isAdminEmail(user.email)) return null;
  const data = Buffer.from(JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + ADMIN_MAX_AGE })).toString("base64url");
  return `${data}.${sign(data, k)}`;
}

/** The signed-in admin, or null. The lists are checked every time, so removing an email locks it out at once. */
export async function currentAdmin(): Promise<Admin | null> {
  const k = key();
  const [data, mac] = ((await cookies()).get(ADMIN_COOKIE)?.value ?? "").split(".");
  if (!k || !data || !mac) return null;
  const expected = Buffer.from(sign(data, k));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null;
  const v = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  const roles = rolesOf(String(v.email));
  return v.exp > Date.now() / 1000 && roles.length ? { email: v.email, name: v.name, roles } : null;
}

/** Call at the top of every admin page, naming the area. Layouts alone do not re-run on every navigation. */
export async function requireAdmin(area: Area): Promise<Admin> {
  const admin = (await currentAdmin()) ?? redirect("/admin/login");
  // Signed in but not allowed here: back to the dashboard, which everyone may open.
  return can(admin.roles, area) ? admin : redirect("/admin");
}

// Slows down repeated attempts. Memory is per server instance, so this is a brake, not a wall.
const hits = new Map<string, { count: number; reset: number }>();
export function tooMany(id: string, limit = 10, windowMs = 10 * 60_000) {
  const now = Date.now();
  if (hits.size > 5000) for (const [key, h] of hits) if (h.reset < now) hits.delete(key);
  const h = hits.get(id);
  if (!h || h.reset < now) {
    hits.set(id, { count: 1, reset: now + windowMs });
    return false;
  }
  return ++h.count > limit;
}
