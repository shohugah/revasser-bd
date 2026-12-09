import { NextRequest, NextResponse, after } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { can } from "@/lib/roles";
import { changedNames, logActivity } from "@/lib/activity";
import { savePageSeo } from "@/lib/admin-seo-pages";
import { seoRows } from "@/lib/seo-audit";
import { siteImages } from "@/lib/seo-images";
import { pageSeoProblem, pageSeoValue, type PageSeo } from "@/lib/seo-pages";
import { originHost } from "@/lib/limits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status: number, extra: object = {}) => NextResponse.json({ error, ...extra }, { status });
const text = (v: unknown): v is PageSeo => !!v && typeof v === "object" && typeof (v as PageSeo).title === "string" && typeof (v as PageSeo).description === "string";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || originHost(origin) !== req.headers.get("host")) return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (!can(admin.roles, "website")) return fail("Your account is not allowed to do this.", 403);
  if (tooMany(`admin-seo-pages:${admin.email}`, 60)) return fail("Too many saves at once. Please wait a few minutes.", 429);

  let path: unknown, expected: unknown, next: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 8_000) throw new Error("size");
    ({ path, expected, next } = JSON.parse(raw));
    if (typeof path !== "string" || !text(expected) || !text(next)) throw new Error("shape");
  } catch {
    return fail("Please reload the page and try again.", 400);
  }
  // Only pages that exist on the shop. The home page has its own form.
  const rows = await seoRows();
  const known = rows.some((r) => r.path === path && r.kind !== "Home");
  if (!known) return fail("That page is not on the website. Reload and try again.", 400);

  const before = pageSeoValue(path as string, expected);
  // Check the words as typed, then keep only the fields this screen knows.
  const typed = next as PageSeo;
  const problem = pageSeoProblem({ ...typed, image: typeof typed.image === "string" ? typed.image : "", canonical: "", hidden: false });
  if (problem) return fail(problem, 400);
  if (typed.hidden === true && ["/", "/shop"].includes(path as string)) return fail("This page must stay on Google.", 400);
  if (typed.canonical && typed.canonical === path) return fail("Choose another page from the list as the main version.", 400);
  const wanted = pageSeoValue(path as string, typed);
  const facts = { listed: rows.filter((r) => r.listed).map((r) => r.path), images: siteImages().map((i) => i.src) };
  const result = await savePageSeo(path as string, before, wanted, facts);
  if (!result.ok) return fail(result.error, result.status, { value: result.value });
  after(() => logActivity(admin.email, `SEO page: ${String(path)}`, changedNames(before, result.value)));
  return NextResponse.json(result);
}
