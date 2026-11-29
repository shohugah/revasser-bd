import "server-only";
import { commit, githubReady, GitHubError, readFile, type Change } from "./github";
import { changedKeys, FILES, settingsFrom, settingsProblem, tidy, type Settings } from "./settings-edit";

// Settings live in the website's own files. Saving makes one commit and Vercel rebuilds the site.

export const NOT_SET_UP = "Saving settings is not set up yet. Add GITHUB_TOKEN in Vercel, then deploy again.";
const CHANGED = "The settings were changed somewhere else, so nothing was saved. The newest values are now shown. Check them and save again.";
const BUSY = "The files changed while saving, so nothing was saved. Reload the page and try again.";

function explain(err: unknown) {
  if (err instanceof GitHubError && [401, 403].includes(err.status)) return "GitHub refused the access key. Check GITHUB_TOKEN in Vercel and that it can write to this repository.";
  return "";
}

type Path = keyof typeof FILES;

async function load() {
  const paths = Object.keys(FILES) as Path[];
  const files = await Promise.all(
    paths.map(async (path) => {
      const file = await readFile(path);
      if (!file) throw new Error(`${path} is missing`);
      return { path, sha: file.sha, data: JSON.parse(file.text) as Record<string, unknown> };
    }),
  );
  const data = (path: Path) => files.find((f) => f.path === path)!.data;
  return { files, settings: settingsFrom(data("content/checkout.json"), data("content/footer.json")) };
}

/** Call only after checking the admin session. */
export async function readSettings(): Promise<{ settings: Settings } | { problem: string }> {
  if (!githubReady()) return { problem: NOT_SET_UP };
  try {
    return { settings: (await load()).settings };
  } catch (err) {
    console.error("Settings not read:", err);
    return { problem: explain(err) || "Could not read the settings from GitHub. Try again in a minute." };
  }
}

export type SaveResult = { ok: true; settings: Settings } | { ok: false; status: number; error: string; settings?: Settings };

class Stale extends Error {}

/** `expected` is what the screen was showing; nothing is saved if the files now differ. */
export async function saveSettings(expected: Settings, wanted: Settings, confirm: { payNumber?: unknown; pause?: unknown }): Promise<SaveResult> {
  if (!githubReady()) return { ok: false, status: 503, error: NOT_SET_UP };
  try {
    const { files, settings: before } = await load();
    if (changedKeys(before, expected).length) return { ok: false, status: 409, error: CHANGED, settings: before };
    // Only known settings are taken from the request.
    const next = tidy(before, Object.fromEntries(Object.keys(before).map((k) => [k, wanted[k as keyof Settings]])) as unknown as Settings);
    const changed = changedKeys(before, next);
    if (!changed.length) return { ok: true, settings: before };
    const problem = settingsProblem(next, changed);
    if (problem) return { ok: false, status: 400, error: problem };
    // Customers send money to this number, and switching off cash stops all orders: both need a second yes.
    if (changed.includes("payNumber") && next.payNumber && (typeof confirm.payNumber !== "string" || tidy(before, { ...before, payNumber: confirm.payNumber }).payNumber !== next.payNumber))
      return { ok: false, status: 400, error: "The two payment numbers do not match. Type the new number again in both boxes." };
    if (changed.includes("cod") && !next.cod && confirm.pause !== true)
      return { ok: false, status: 400, error: "Confirm that you want to pause online ordering." };

    const changes: Change[] = [];
    const touched: typeof files = [];
    for (const file of files) {
      const keys = (FILES[file.path] as readonly (keyof Settings)[]).filter((k) => changed.includes(k));
      if (!keys.length) continue;
      const data = { ...file.data, ...Object.fromEntries(keys.map((k) => [k, next[k]])) };
      changes.push({ path: file.path, content: Buffer.from(`${JSON.stringify(data, null, 2)}\n`) });
      touched.push(file);
    }
    await commit(`Admin: update settings (${changed.join(", ")})`, changes, async () => {
      for (const file of touched) if ((await readFile(file.path))?.sha !== file.sha) throw new Stale();
    });
    return { ok: true, settings: next };
  } catch (err) {
    if (err instanceof Stale) return { ok: false, status: 409, error: BUSY };
    console.error("Settings not saved:", err);
    return { ok: false, status: 502, error: explain(err) || "We could not confirm the save. Reload the page to see what was saved." };
  }
}
