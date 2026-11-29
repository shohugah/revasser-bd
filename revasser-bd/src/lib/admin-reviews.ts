import "server-only";
import { commit, githubReady, GitHubError, readFile } from "./github";
import { listFrom, listProblem, reviewFile, sameList } from "./review-edit";
import type { Review } from "./types";

// Reviews live in the website's own files. Saving makes one commit and Vercel rebuilds the site.

export const NOT_SET_UP = "Saving reviews is not set up yet. Add GITHUB_TOKEN in Vercel, then deploy again.";
const GONE = "This product has no page on the website. It may have been deleted.";
const CHANGED = "These reviews were changed somewhere else, so nothing was saved. The newest list is now shown. Check it and try again.";
const BUSY = "The file changed while saving, so nothing was saved. Reload the page and try again.";

function explain(err: unknown) {
  if (err instanceof GitHubError && [401, 403].includes(err.status)) return "GitHub refused the access key. Check GITHUB_TOKEN in Vercel and that it can write to this repository.";
  return "";
}

/** Call only after checking the admin session. */
export async function listReviews(target: string): Promise<{ reviews: Review[] } | { problem: string }> {
  if (!githubReady()) return { problem: NOT_SET_UP };
  try {
    const file = await readFile(reviewFile(target));
    if (!file) return { problem: GONE };
    return { reviews: listFrom(JSON.parse(file.text).reviews) };
  } catch (err) {
    console.error("Reviews not read:", err);
    return { problem: explain(err) || "Could not read the reviews from GitHub. Try again in a minute." };
  }
}

export type SaveResult = { ok: true; reviews: Review[] } | { ok: false; status: number; error: string; reviews?: Review[] };

class Stale extends Error {}

/** `expected` is the list the screen was showing; nothing is saved if the file now differs. */
export async function saveReviews(target: string, expected: Review[], next: Review[]): Promise<SaveResult> {
  if (!githubReady()) return { ok: false, status: 503, error: NOT_SET_UP };
  const path = reviewFile(target);
  try {
    const current = await readFile(path);
    if (!current) return { ok: false, status: 404, error: GONE };
    const data = JSON.parse(current.text) as Record<string, unknown>;
    const before = listFrom(data.reviews);
    if (!sameList(before, expected)) return { ok: false, status: 409, error: CHANGED, reviews: before };
    const problem = listProblem(next, before);
    if (problem) return { ok: false, status: 400, error: problem };

    const tidy = (r: Review) => (before.some((b) => sameList([b], [r])) ? listFrom([r])[0] : { name: r.name.trim(), text: r.text.trim(), source: r.source.trim() });
    const reviews = next.map(tidy);
    if (sameList(before, reviews)) return { ok: true, reviews: before };
    // Only the reviews change. Every other value in the file is written back as it was.
    const content = Buffer.from(`${JSON.stringify({ ...data, reviews }, null, 2)}\n`);
    await commit(`Admin: update reviews (${target})`, [{ path, content }], async () => {
      // Never put back a file someone else has just changed, or bring back a deleted product.
      if ((await readFile(path))?.sha !== current.sha) throw new Stale();
    });
    return { ok: true, reviews };
  } catch (err) {
    if (err instanceof Stale) return { ok: false, status: 409, error: BUSY };
    console.error("Reviews not saved:", err);
    return { ok: false, status: 502, error: explain(err) || "We could not confirm the save. Reload the page to see what was saved." };
  }
}
