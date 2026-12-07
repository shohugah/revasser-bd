import "server-only";
import { commit, githubReady, GitHubError, readFile } from "./github";
import { ALTS_FILE, altsFrom, blockedFrom, MAX_ALT, REDIRECTS_FILE, redirectsFrom, ROBOTS_FILE, type Redirect } from "./seo-rules";

// Redirects, blocked addresses and photo descriptions: one small file each in the website's own
// files. Saving makes one commit and Vercel rebuilds the site.

const NOT_SET_UP = "Saving this is not set up yet. Add GITHUB_TOKEN in Vercel, then deploy again.";
const CHANGED = "This was changed somewhere else, so nothing was saved. Reload the page and try again.";

function explain(err: unknown) {
  if (err instanceof GitHubError && [401, 403].includes(err.status)) return "GitHub refused the access key. Check GITHUB_TOKEN in Vercel and that it can write to this repository.";
  return "";
}

/** The file may not exist yet. A damaged file throws, so it is never overwritten. */
async function load(file: string) {
  const found = await readFile(file);
  return { sha: found?.sha ?? "", data: found ? (JSON.parse(found.text) as unknown) : null };
}

/** Call only after checking the admin session. */
export async function readSeoFiles(): Promise<{ redirects: Redirect[]; blocked: string[] } | { problem: string }> {
  if (!githubReady()) return { problem: NOT_SET_UP };
  try {
    const [r, b] = await Promise.all([load(REDIRECTS_FILE), load(ROBOTS_FILE)]);
    return { redirects: redirectsFrom(r.data), blocked: blockedFrom(b.data) };
  } catch (err) {
    console.error("SEO rules not read:", err);
    return { problem: explain(err) || "Could not read redirects from GitHub. Try again in a minute." };
  }
}

export async function readAlts(): Promise<{ alts: Record<string, string> } | { problem: string }> {
  if (!githubReady()) return { problem: NOT_SET_UP };
  try {
    return { alts: altsFrom((await load(ALTS_FILE)).data) };
  } catch (err) {
    console.error("Photo descriptions not read:", err);
    return { problem: explain(err) || "Could not read the photo descriptions from GitHub. Try again in a minute." };
  }
}

export type FileSave = { ok: true } | { ok: false; status: number; error: string };
class Stale extends Error {}

/** `change` gets the current file contents and returns the new ones, or why it must not be saved. */
async function save(file: string, message: string, change: (data: unknown) => { data: unknown } | { status: number; error: string } | null): Promise<FileSave> {
  if (!githubReady()) return { ok: false, status: 503, error: NOT_SET_UP };
  try {
    const { sha, data } = await load(file);
    const next = change(data);
    if (!next) return { ok: true };
    if ("error" in next) return { ok: false, status: next.status, error: next.error };
    await commit(message, [{ path: file, content: Buffer.from(`${JSON.stringify(next.data, null, 2)}\n`) }], async () => {
      if (((await readFile(file))?.sha ?? "") !== sha) throw new Stale();
    });
    return { ok: true };
  } catch (err) {
    if (err instanceof Stale) return { ok: false, status: 409, error: CHANGED };
    console.error("SEO file not saved:", err);
    return { ok: false, status: 502, error: explain(err) || "We could not confirm the save. Reload the page to see what was saved." };
  }
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const conflict = { status: 409, error: CHANGED };
const tidyRedirect = (r: Redirect) => ({ from: r.from, to: r.to, permanent: r.permanent });

export const saveRedirects = (expected: Redirect[], next: Redirect[]) =>
  save(REDIRECTS_FILE, "Admin: update redirects", (data) => {
    const before = redirectsFrom(data);
    if (!same(before, expected.map(tidyRedirect))) return conflict;
    return same(before, next.map(tidyRedirect)) ? null : { data: next.map(tidyRedirect) };
  });

export const saveBlocked = (expected: string[], next: string[]) =>
  save(ROBOTS_FILE, "Admin: update blocked addresses", (data) => {
    const before = blockedFrom(data);
    if (!same(before, expected)) return conflict;
    return same(before, next) ? null : { data: { extraDisallow: next } };
  });

export const saveAlt = (src: string, expected: string, next: string) =>
  save(ALTS_FILE, "Admin: update a photo description", (data) => {
    const all = altsFrom(data);
    if ((all[src] ?? "") !== expected) return conflict;
    const text = next.replace(/\s+/g, " ").trim().slice(0, MAX_ALT);
    if ((all[src] ?? "") === text) return null;
    if (text) all[src] = text;
    else delete all[src];
    return { data: all };
  });
