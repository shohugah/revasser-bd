import { NextRequest, NextResponse, after } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { can } from "@/lib/roles";
import { changedNames, logActivity } from "@/lib/activity";
import { saveSettings } from "@/lib/admin-settings";
import { originHost } from "@/lib/limits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status: number, extra: object = {}) => NextResponse.json({ error, ...extra }, { status });
const isObject = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || originHost(origin) !== req.headers.get("host")) return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (!can(admin.roles, "owner")) return fail("Your account is not allowed to do this.", 403);
  if (tooMany(`admin-settings:${admin.email}`, 60)) return fail("Too many saves at once. Please wait a few minutes.", 429);

  let expected: unknown, next: unknown, confirm: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 20_000) throw new Error("size");
    ({ expected, next, confirm = {} } = JSON.parse(raw));
    if (!isObject(expected) || !isObject(next) || !isObject(confirm)) throw new Error("shape");
  } catch {
    return fail("Please reload the page and try again.", 400);
  }

  const result = await saveSettings(expected as never, next as never, confirm as never);
  if (!result.ok) return fail(result.error, result.status, { settings: result.settings });
  after(() => logActivity(admin.email, "Settings", changedNames(expected, next)));
  return NextResponse.json(result);
}
