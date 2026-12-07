import "server-only";
import { commit, githubReady, GitHubError, readFile } from "./github";
import { ALWAYS_LISTED, NO_SEO, PAGE_SEO_FILE, pageSeoEmpty, pageSeoFrom, pageSeoProblem, pageSeoSame, pageSeoValue, type PageSeo, type PageSeoMap } from "./seo-pages";

// Custom titles and descriptions live in one file in the website's own files. Saving makes one
// commit and Vercel rebuilds the site.

const NOT_SET_UP = "Saving this text is not set up yet. Add GITHUB_TOKEN in Vercel, then deploy again.";
const CHANGED = "This page's text was changed somewhere else, so nothing was saved. The newest text is now shown. Check it and save again.";
const BUSY = "The file changed while saving, so nothing was saved. Reload the page and try again.";

function explain(err: unknown) {
  if (err instanceof GitHubError && [401, 403].includes(err.status)) return "GitHub refused the access key. Check GITHUB_TOKEN in Vercel and that it can write to this repository.";
  return "";
}

/** The file may not exist yet. A damaged file stops saving rather than being overwritten. */
async function load() {
  const file = await readFile(PAGE_SEO_FILE);
  const data = (file ? JSON.parse(file.text) : {}) as Record<string, unknown>;
  return { sha: file?.sha ?? "", data, map: pageSeoFrom(data) };
}

/** Call only after checking the admin session. */
export async function readPageSeo(): Promise<{ map: PageSeoMap } | { problem: string }> {
  if (!githubReady()) return { problem: NOT_SET_UP };
  try {
    return { map: (await load()).map };
  } catch (err) {
    console.error("Page SEO not read:", err);
    return { problem: explain(err) || "Could not read the page texts from GitHub. Try again in a minute." };
  }
}

export type PageSaveResult = { ok: true; value: PageSeo } | { ok: false; status: number; error: string; value?: PageSeo };

class Stale extends Error {}
/** What the shop knows now, so a choice cannot point at something that is not there. */
export interface PageFacts { listed: string[]; images: string[] }

function choiceProblem(path: string, next: PageSeo, before: PageSeo, map: PageSeoMap, facts: PageFacts) {
  if (next.hidden && ALWAYS_LISTED.includes(path)) return "This page must stay on Google.";
  if (next.image && next.image !== before.image && !facts.images.includes(next.image)) return "Choose a share picture from the list.";
  if (next.canonical && next.canonical !== before.canonical) {
    if (ALWAYS_LISTED.includes(path)) return "This page must stay on Google.";
    if (next.canonical === path || !facts.listed.includes(next.canonical)) return "Choose another page from the list as the main version.";
    const target = map[next.canonical];
    if (target?.hidden || target?.canonical) return "That page is hidden or points elsewhere, so it cannot be the main version.";
    if (Object.entries(map).some(([other, v]) => other !== path && v.canonical === path)) return "Another page uses this one as its main version. Change that first.";
  }
  if (next.hidden && !before.hidden && Object.values(map).some((v) => v.canonical === path)) return "Another page uses this one as its main version. Change that first.";
  return "";
}

/** `expected` is what the screen was showing for this page. Everything empty goes back to automatic. */
export async function savePageSeo(path: string, expected: PageSeo, next: PageSeo, facts: PageFacts): Promise<PageSaveResult> {
  if (!githubReady()) return { ok: false, status: 503, error: NOT_SET_UP };
  try {
    const { sha, data, map } = await load();
    const before = map[path] ?? NO_SEO;
    if (!pageSeoSame(before, expected)) return { ok: false, status: 409, error: CHANGED, value: before };
    const problem = pageSeoProblem(next);
    if (problem) return { ok: false, status: 400, error: problem };
    const refused = choiceProblem(path, next, before, map, facts);
    if (refused) return { ok: false, status: 400, error: refused };
    const value = pageSeoValue(path, next);
    if (pageSeoSame(before, value)) return { ok: true, value: before };

    const all = { ...data };
    // Only the fields that are used are written.
    if (pageSeoEmpty(value)) delete all[path];
    else all[path] = Object.fromEntries(Object.entries(value).filter(([, v]) => v));
    const content = Buffer.from(`${JSON.stringify(all, null, 2)}\n`);
    await commit(`Admin: update SEO for ${path}`, [{ path: PAGE_SEO_FILE, content }], async () => {
      if (((await readFile(PAGE_SEO_FILE))?.sha ?? "") !== sha) throw new Stale();
    });
    return { ok: true, value };
  } catch (err) {
    if (err instanceof Stale) return { ok: false, status: 409, error: BUSY };
    console.error("Page SEO not saved:", err);
    return { ok: false, status: 502, error: explain(err) || "We could not confirm the save. Reload the page to see what was saved." };
  }
}
