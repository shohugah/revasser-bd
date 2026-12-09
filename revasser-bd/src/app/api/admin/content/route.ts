import { NextRequest, NextResponse, after } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { can } from "@/lib/roles";
import { changedNames, logActivity } from "@/lib/activity";
import { saveArea } from "@/lib/admin-home";
import { MAX_REQUEST_BYTES } from "@/lib/catalog-edit";
import { areaFor } from "@/lib/home-edit";
import { originHost } from "@/lib/limits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const isObject = (v: unknown) => !!v && typeof v === "object" && !Array.isArray(v);

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || originHost(origin) !== req.headers.get("host")) return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (!can(admin.roles, "website")) return fail("Your account is not allowed to do this.", 403);
  if (tooMany(`admin-content:${admin.email}`, 60)) return fail("Too many saves at once. Please wait a few minutes.", 429);

  let area: unknown, expected: unknown, next: unknown, uploads: unknown;
  try {
    const raw = await req.text();
    if (raw.length > MAX_REQUEST_BYTES) return fail("The photos are too large together. Change fewer photos at a time.", 413);
    ({ area, expected, next, uploads = {} } = JSON.parse(raw));
    if (typeof area !== "string" || !areaFor(area) || !isObject(expected) || !isObject(next) || !isObject(uploads)) throw new Error("shape");
  } catch {
    return fail("Please reload the page and try again.", 400);
  }

  const result = await saveArea(area as string, expected as never, next as never, uploads as never);
  if (!result.ok) return fail(result.error, result.status);
  after(() => logActivity(admin.email, `Home page: ${String(area)}`, changedNames(expected, next)));
  return NextResponse.json(result);
}
