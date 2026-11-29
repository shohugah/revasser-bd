import "server-only";
import { commit, githubReady, GitHubError, readFile } from "./github";
import { SEO_FILE, seoChanged, seoFrom, seoProblem, seoTidy, type SeoText } from "./seo-edit";

// This text lives in the website's own files. Saving makes one commit and Vercel rebuilds the site.

export const NOT_SET_UP = "Saving this text is not set up yet. Add GITHUB_TOKEN in Vercel, then deploy again.";
const CHANGED = "This text was changed somewhere else, so nothing was saved. The newest text is now shown. Check it and save again.";
const BUSY = "The file changed while saving, so nothing was saved. Reload the page and try again.";

function explain(err: unknown) {
  if (err instanceof GitHubError && [401, 403].includes(err.status)) return "GitHub refused the access key. Check GITHUB_TOKEN in Vercel and that it can write to this repository.";
  return "";
}

async function load() {
  const file = await readFile(SEO_FILE);
  if (!file) throw new Error(`${SEO_FILE} is missing`);
  const data = JSON.parse(file.text) as Record<string, unknown>;
  return { sha: file.sha, data, seo: seoFrom(data) };
}

/** Call only after checking the admin session. */
export async function readSeo(): Promise<{ seo: SeoText } | { problem: string }> {
  if (!githubReady()) return { problem: NOT_SET_UP };
  try {
    return { seo: (await load()).seo };
  } catch (err) {
    console.error("SEO text not read:", err);
    return { problem: explain(err) || "Could not read the text from GitHub. Try again in a minute." };
  }
}

export type SaveResult = { ok: true; seo: SeoText } | { ok: false; status: number; error: string; seo?: SeoText };

class Stale extends Error {}

/** `expected` is what the screen was showing; nothing is saved if the file now differs. */
export async function saveSeo(expected: SeoText, wanted: SeoText): Promise<SaveResult> {
  if (!githubReady()) return { ok: false, status: 503, error: NOT_SET_UP };
  try {
    const { sha, data, seo: before } = await load();
    if (seoChanged(before, expected).length) return { ok: false, status: 409, error: CHANGED, seo: before };
    // Only these three texts are taken from the request.
    const next = seoTidy(before, { title: wanted.title, description: wanted.description, shareText: wanted.shareText });
    const changed = seoChanged(before, next);
    if (!changed.length) return { ok: true, seo: before };
    const problem = seoProblem(next, changed);
    if (problem) return { ok: false, status: 400, error: problem };

    const content = Buffer.from(`${JSON.stringify({ ...data, ...Object.fromEntries(changed.map((k) => [k, next[k]])) }, null, 2)}\n`);
    await commit(`Admin: update SEO (${changed.join(", ")})`, [{ path: SEO_FILE, content }], async () => {
      if ((await readFile(SEO_FILE))?.sha !== sha) throw new Stale();
    });
    return { ok: true, seo: next };
  } catch (err) {
    if (err instanceof Stale) return { ok: false, status: 409, error: BUSY };
    console.error("SEO text not saved:", err);
    return { ok: false, status: 502, error: explain(err) || "We could not confirm the save. Reload the page to see what was saved." };
  }
}
