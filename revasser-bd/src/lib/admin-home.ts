import "server-only";
import crypto from "crypto";
import { commit, githubReady, GitHubError, readFile, type Change } from "./github";
import { MAX_PHOTO_BYTES } from "./catalog-edit";
import { applyValues, areaFor, changedIn, tidyValues, valuesFrom, valuesProblem, type Field, type Values } from "./home-edit";

// Home page words and photos live in the website's own files. Saving makes one commit and Vercel rebuilds the site.

export const NOT_SET_UP = "Saving the home page is not set up yet. Add GITHUB_TOKEN in Vercel, then deploy again.";
const CHANGED = "This section was changed somewhere else, so nothing was saved. Reload the page and make your change again.";

function explain(err: unknown) {
  if (err instanceof GitHubError && [401, 403].includes(err.status)) return "GitHub refused the access key. Check GITHUB_TOKEN in Vercel and that it can write to this repository.";
  return "";
}

async function load(id: string) {
  const area = areaFor(id)!;
  const file = await readFile(area.file);
  if (!file) throw new Error(`${area.file} is missing`);
  const data = JSON.parse(file.text) as Record<string, unknown>;
  const fields = area.fields(data);
  return { area, sha: file.sha, data, fields, values: valuesFrom(fields, data) };
}

/** Call only after checking the admin session. */
export async function readArea(id: string): Promise<{ fields: Field[]; values: Values; sha: string } | { problem: string }> {
  if (!githubReady()) return { problem: NOT_SET_UP };
  try {
    const { fields, values, sha } = await load(id);
    return { fields, values, sha };
  } catch (err) {
    console.error("Home page text not read:", err);
    return { problem: explain(err) || "Could not read the home page from GitHub. Try again in a minute." };
  }
}

export type SaveResult = { ok: true; values: Values } | { ok: false; status: number; error: string };

class Stale extends Error {}

/** `expected` is what the screen was showing; nothing is saved if the file now differs. */
export async function saveArea(id: string, expected: Values, wanted: Values, uploads: Record<string, unknown>): Promise<SaveResult> {
  if (!githubReady()) return { ok: false, status: 503, error: NOT_SET_UP };
  try {
    const { area, sha, data, fields, values: before } = await load(id);
    if (fields.length !== Object.keys(expected).length || fields.some((f) => !Object.hasOwn(expected, f.key) || expected[f.key] !== before[f.key])) return { ok: false, status: 409, error: CHANGED };
    // Only the listed fields are taken from the request.
    const next = tidyValues(fields, before, Object.fromEntries(fields.map((f) => [f.key, Object.hasOwn(wanted, f.key) ? wanted[f.key] : before[f.key]])));
    const changed = changedIn(fields, before, next);
    if (!changed.length) return { ok: true, values: before };
    const problem = valuesProblem(changed, next);
    if (problem) return { ok: false, status: 400, error: problem };

    const changes: Change[] = [];
    const address = new Map<string, string>();
    for (const f of changed.filter((f) => f.kind === "photo")) {
      const value = next[f.key] as string;
      if (address.has(value)) continue;
      const key = value.slice(7);
      const picture = Object.hasOwn(uploads, key) ? uploads[key] : undefined;
      if (typeof picture !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(picture)) return { ok: false, status: 400, error: "A photo did not upload properly. Choose it again." };
      const bytes = Buffer.from(picture, "base64");
      if (bytes.length > MAX_PHOTO_BYTES || bytes.length < 100 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { ok: false, status: 400, error: "Each photo must be a JPEG under 1.5 MB." };
      const name = `home-${area.id}-${crypto.randomBytes(4).toString("hex")}.jpg`;
      changes.push({ path: `public/uploads/${name}`, content: bytes });
      address.set(value, `/uploads/${name}`);
    }
    const file = applyValues(data, changed, next, address);
    changes.push({ path: area.file, content: Buffer.from(`${JSON.stringify(file, null, 2)}\n`) });
    await commit(`Admin: update home page (${area.id})`, changes, async () => {
      if ((await readFile(area.file))?.sha !== sha) throw new Stale();
    });
    return { ok: true, values: valuesFrom(fields, file) };
  } catch (err) {
    if (err instanceof Stale) return { ok: false, status: 409, error: CHANGED };
    console.error("Home page not saved:", err);
    return { ok: false, status: 502, error: explain(err) || "We could not confirm the save. Reload the page to see what was saved." };
  }
}
