import "server-only";
import { commit, githubReady, GitHubError, readFile } from "./github";
import { policyFile, policyFrom, policyProblem, policyShape, policyTidy, samePage, type PolicyPage } from "./policy-edit";

// Policy pages live in the website's own files. Saving makes one commit and Vercel rebuilds the site.

export const NOT_SET_UP = "Saving policy pages is not set up yet. Add GITHUB_TOKEN in Vercel, then deploy again.";
const CHANGED = "This page was changed somewhere else, so nothing was saved. Copy your new words, reload the page and add them again.";

function explain(err: unknown) {
  if (err instanceof GitHubError && [401, 403].includes(err.status)) return "GitHub refused the access key. Check GITHUB_TOKEN in Vercel and that it can write to this repository.";
  return "";
}

async function load(id: string) {
  const file = await readFile(policyFile(id));
  if (!file) throw new Error(`${policyFile(id)} is missing`);
  const data = JSON.parse(file.text) as Record<string, unknown>;
  return { sha: file.sha, data, page: policyFrom(data) };
}

/** Call only after checking the admin session. */
export async function readPolicy(id: string): Promise<{ page: PolicyPage; sha: string } | { problem: string }> {
  if (!githubReady()) return { problem: NOT_SET_UP };
  try {
    const { page, sha } = await load(id);
    return { page, sha };
  } catch (err) {
    console.error("Policy page not read:", err);
    return { problem: explain(err) || "Could not read this page from GitHub. Try again in a minute." };
  }
}

export type SaveResult = { ok: true; page: PolicyPage } | { ok: false; status: number; error: string };

class Stale extends Error {}

/** `expected` is what the screen was showing; nothing is saved if the file now differs. */
export async function savePolicy(id: string, expected: PolicyPage, wanted: PolicyPage): Promise<SaveResult> {
  if (!githubReady()) return { ok: false, status: 503, error: NOT_SET_UP };
  try {
    const { sha, data, page: before } = await load(id);
    if (!samePage(before, expected)) return { ok: false, status: 409, error: CHANGED };
    if (!policyShape(wanted)) return { ok: false, status: 400, error: "Please reload the page and try again." };
    if (samePage(before, wanted)) return { ok: true, page: before };
    const next = policyTidy(wanted);
    const problem = policyProblem(next);
    if (problem) return { ok: false, status: 400, error: problem };
    // Only the title, introduction and sections change; the page's address and settings stay.
    const content = Buffer.from(`${JSON.stringify({ ...data, ...next }, null, 2)}\n`);
    await commit(`Admin: update policy page (${id})`, [{ path: policyFile(id), content }], async () => {
      if ((await readFile(policyFile(id)))?.sha !== sha) throw new Stale();
    });
    return { ok: true, page: next };
  } catch (err) {
    if (err instanceof Stale) return { ok: false, status: 409, error: CHANGED };
    console.error("Policy page not saved:", err);
    return { ok: false, status: 502, error: explain(err) || "We could not confirm the save. Reload the page to see what was saved." };
  }
}
