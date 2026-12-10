import "server-only";
import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { User } from "./session";
import { can, emailList, GRANTS, type Area, type Role } from "./roles";
import { adminSheetReady, readAdminSheet } from "./admin-sheet";
import type { Member } from "./team";

export type Admin = User & { roles: Role[] };

// The admin area has its own short session, separate from the customer sign-in.
// Only named Google emails may use it: ADMIN_EMAILS in Vercel (owner, everything), the workers on
// the Team access page, and the older ADMIN_STAFF_EMAILS / ADMIN_EDITOR_EMAILS lists.

export const ADMIN_COOKIE = "rv_admin";
export const ADMIN_MAX_AGE = 60 * 60 * 8;

const listed = (value: string | undefined, email: string) => emailList(value).includes(email);

/**
 * The roles of an email today. Owners come only from the Vercel settings. Anyone else gets what the
 * owner ticked on the Team access page; a person not on that page gets their Vercel list, if any.
 */
export async function rolesOf(email: string): Promise<Role[]> {
  const e = email.toLowerCase();
  if (listed(process.env.ADMIN_EMAILS, e)) return ["owner"];
  if (adminSheetReady()) {
    try {
      const { team } = await readAdminSheet<{ team: Member[] }>("admin_team");
      const member = team.find((m) => m.email === e);
      if (member) return GRANTS.filter((g) => member.can.includes(g)).map((g): Role => `can:${g}`);
    } catch (err) {
      // An older sheet script has no team list. Any other failure lets no worker in, because the
      // list that may be limiting them cannot be read.
      if (!(err instanceof Error && err.message === "unknown action")) {
        console.error("Team list not read:", err);
        return [];
      }
    }
  }
  const lists: [Role, string | undefined][] = [["staff", process.env.ADMIN_STAFF_EMAILS], ["editor", process.env.ADMIN_EDITOR_EMAILS]];
  return lists.filter(([, value]) => listed(value, e)).map(([role]) => role);
}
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

export async function adminSessionValue(user: User): Promise<string | null> {
  const k = key();
  if (!k || !(await rolesOf(user.email)).length) return null;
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
  const roles = await rolesOf(String(v.email));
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
