import { NextRequest, NextResponse } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { adminSheetReady, forgetAdminSheet } from "@/lib/admin-sheet";
import { originHost } from "@/lib/limits";
import { callOrderSheet } from "@/lib/orders";
import { can, emailList, GRANTS } from "@/lib/roles";
import { validEmail, type Member } from "@/lib/team";

export const dynamic = "force-dynamic";
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// Only the owner may change who gets in. `can: null` removes a worker.
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || originHost(origin) !== req.headers.get("host")) return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (!can(admin.roles, "owner")) return fail("Only the owner can change team access.", 403);
  if (tooMany(`admin-team:${admin.email}`, 40)) return fail("Too many changes at once. Please wait a few minutes.", 429);

  let email: string, next: { name: string; can: string[] } | null;
  try {
    const raw = await req.text();
    if (raw.length > 2_000) throw new Error("size");
    const body = JSON.parse(raw);
    email = String(body.email ?? "").trim().toLowerCase();
    if (body.can !== null && !Array.isArray(body.can)) throw new Error("shape");
    const name = String(body.name ?? "").trim().slice(0, 60);
    next = body.can === null ? null : { name, can: GRANTS.filter((g) => body.can.includes(g)) };
    // Someone on an older Vercel list would get back in if their line were deleted, so it is kept, switched off.
    const older = [...emailList(process.env.ADMIN_STAFF_EMAILS), ...emailList(process.env.ADMIN_EDITOR_EMAILS)];
    if (!next && older.includes(email)) next = { name, can: [] };
  } catch {
    return fail("Please reload the page and try again.", 400);
  }
  if (!validEmail(email)) return fail("Type the worker's full Google email address, for example name@gmail.com.", 400);
  if (emailList(process.env.ADMIN_EMAILS).includes(email)) return fail("That is an owner. Owners always have full access.", 400);
  if (!adminSheetReady()) return fail("The admin connection to your sheet is not set up.", 503);

  try {
    const reply = await callOrderSheet<{ team?: Member[] }>({ action: "save_team", admin: process.env.ADMIN_SHEET_SECRET?.trim(), email, next, by: admin.email })
      // Even if the reply is lost the sheet may have changed, so the kept list is always dropped:
      // the change then takes effect on the worker's very next click.
      .finally(forgetAdminSheet);
    if (reply.error === "unknown action") return fail("Your Google Apps Script is an older version. Paste the new Code.gs and deploy a new version.", 503);
    if (reply.error === "full") return fail("The team is full (30 people). Remove someone first.", 400);
    if (reply.error || !Array.isArray(reply.team)) return fail("The sheet did not accept the change. Try again.", 502);
    return NextResponse.json({ ok: true, team: reply.team });
  } catch (err) {
    console.error("Team not saved:", err);
    return fail("We could not confirm the change. Reload the page to see the list.", 502);
  }
}
