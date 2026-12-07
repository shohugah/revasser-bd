import "server-only";
import { commit, githubReady, GitHubError, readFile } from "./github";
import { PAGE_SEO_FILE, pageSeoFrom, pageSeoProblem, pageSeoSame, type PageSeo, type PageSeoMap } from "./seo-pages";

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
const empty: PageSeo = { title: "", description: "" };

/** `expected` is what the screen was showing for this page. Both fields empty goes back to automatic. */
export async function savePageSeo(path: string, expected: PageSeo, next: PageSeo): Promise<PageSaveResult> {
  if (!githubReady()) return { ok: false, status: 503, error: NOT_SET_UP };
  try {
    const { sha, data, map } = await load();
    const before = map[path] ?? empty;
    if (!pageSeoSame(before, expected)) return { ok: false, status: 409, error: CHANGED, value: before };
    const problem = pageSeoProblem(next);
    if (problem) return { ok: false, status: 400, error: problem };
    const value = { title: next.title.trim(), description: next.description.trim() };
    if (pageSeoSame(before, value)) return { ok: true, value: before };

    const all = { ...data };
    if (value.title || value.description) all[path] = value;
    else delete all[path];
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
