import { NextRequest, NextResponse, after } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { can } from "@/lib/roles";
import { logActivity } from "@/lib/activity";
import { saveAlt, saveBlocked, saveRedirects } from "@/lib/admin-seo-files";
import { seoRows } from "@/lib/seo-audit";
import { siteImages } from "@/lib/seo-images";
import { blockedProblem, MAX_ALT, redirectProblem, type Redirect } from "@/lib/seo-rules";
import { originHost } from "@/lib/limits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });
const text = (v: unknown): v is string => typeof v === "string";

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || originHost(origin) !== req.headers.get("host")) return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (!can(admin.roles, "website")) return fail("Your account is not allowed to do this.", 403);
  if (tooMany(`admin-seo-extra:${admin.email}`, 80)) return fail("Too many saves at once. Please wait a few minutes.", 429);

  let kind: unknown, expected: unknown, next: unknown, src: unknown;
  try {
    const raw = await req.text();
    if (raw.length > 60_000) throw new Error("size");
    ({ kind, expected, next, src } = JSON.parse(raw));
  } catch {
    return fail("Please reload the page and try again.", 400);
  }

  let result, what: string;
  if (kind === "alt") {
    if (!text(src) || !text(expected) || !text(next)) return fail("Please reload the page and try again.", 400);
    if (!siteImages().some((i) => i.describable && i.src === src)) return fail("That photo is not on the website. Reload the page.", 400);
    if (next.length > MAX_ALT) return fail(`Up to ${MAX_ALT} characters.`, 400);
    result = await saveAlt(src, expected, next);
    what = `Photo description: ${src}`;
  } else if (kind === "redirects" || kind === "blocked") {
    if (!Array.isArray(expected) || !Array.isArray(next)) return fail("Please reload the page and try again.", 400);
    const live = (await seoRows()).map((r) => r.path);
    const problem = kind === "redirects" ? redirectProblem(next, live) : blockedProblem(next, live);
    if (problem) return fail(problem, 400);
    if (kind === "redirects") {
      if (!expected.every((r) => r && text(r.from) && text(r.to))) return fail("Please reload the page and try again.", 400);
      result = await saveRedirects(expected as Redirect[], next as Redirect[]);
      what = "Redirects";
    } else {
      result = await saveBlocked(expected as string[], next as string[]);
      what = "Blocked addresses (robots.txt)";
    }
  } else return fail("Please reload the page and try again.", 400);

  if (!result.ok) return fail(result.error, result.status);
  after(() => logActivity(admin.email, "SEO", what));
  return NextResponse.json({ ok: true });
}
