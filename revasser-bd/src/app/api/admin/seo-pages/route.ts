import { NextRequest, NextResponse, after } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { changedNames, logActivity } from "@/lib/activity";
import { savePageSeo } from "@/lib/admin-seo-pages";
import { seoRows } from "@/lib/seo-audit";
import type { PageSeo } from "@/lib/seo-pages";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status: number, extra: object = {}) => NextResponse.json({ error, ...extra }, { status });
const text = (v: unknown): v is PageSeo => !!v && typeof v === "object" && typeof (v as PageSeo).title === "string" && typeof (v as PageSeo).description === "string";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== req.headers.get("host")) return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (tooMany(`admin-seo-pages:${admin.email}`, 60)) return fail("Too many saves at once. Please wait a few minutes.", 429);

  let path: unknown, expected: unknown, next: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 5_000) throw new Error("size");
    ({ path, expected, next } = JSON.parse(raw));
    if (typeof path !== "string" || !text(expected) || !text(next)) throw new Error("shape");
  } catch {
    return fail("Please reload the page and try again.", 400);
  }
  // Only pages that exist on the shop. The home page has its own form.
  const known = (await seoRows()).some((r) => r.path === path && r.kind !== "Home");
  if (!known) return fail("That page is not on the website. Reload and try again.", 400);

  const before = expected as PageSeo;
  const wanted = { title: (next as PageSeo).title, description: (next as PageSeo).description };
  const result = await savePageSeo(path as string, before, wanted);
  if (!result.ok) return fail(result.error, result.status, { value: result.value });
  after(() => logActivity(admin.email, `SEO page: ${String(path)}`, changedNames(before, result.value)));
  return NextResponse.json(result);
}
