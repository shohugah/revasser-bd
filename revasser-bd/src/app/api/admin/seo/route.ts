import { NextRequest, NextResponse, after } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { can } from "@/lib/roles";
import { changedNames, logActivity } from "@/lib/activity";
import { saveSeo } from "@/lib/admin-seo";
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
  if (!can(admin.roles, "website")) return fail("Your account is not allowed to do this.", 403);
  if (tooMany(`admin-seo:${admin.email}`, 60)) return fail("Too many saves at once. Please wait a few minutes.", 429);

  let expected: unknown, next: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 10_000) throw new Error("size");
    ({ expected, next } = JSON.parse(raw));
    if (!isObject(expected) || !isObject(next)) throw new Error("shape");
  } catch {
    return fail("Please reload the page and try again.", 400);
  }

  const result = await saveSeo(expected as never, next as never);
  if (!result.ok) return fail(result.error, result.status, { seo: result.seo });
  after(() => logActivity(admin.email, "SEO", changedNames(expected, next)));
  return NextResponse.json(result);
}
