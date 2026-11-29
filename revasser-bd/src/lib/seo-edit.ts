// Shared by the SEO screen and the save route.

export interface SeoText {
  title: string;
  description: string;
  shareText: string;
}

export const SEO_FILE = "content/seo.json";
export const SEO_KEYS = ["title", "description", "shareText"] as const;
export const SEO_LIMITS = { title: 120, description: 300, shareText: 200 };
/** Roughly how much Google shows before cutting the text off. */
export const SEO_SHOWN = { title: 60, description: 155 };
const NAMES = { title: "Site title", description: "Google description", shareText: "Text when shared" };

/** The values exactly as the file holds them. */
export function seoFrom(file: Record<string, unknown>): SeoText {
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return { title: text(file.title), description: text(file.description), shareText: text(file.shareText) };
}

export const seoChanged = (before: SeoText, next: SeoText) => SEO_KEYS.filter((k) => before[k] !== next[k]);

/** Trims only what was changed, so untouched text is written back exactly as it was. */
export function seoTidy(before: SeoText, next: SeoText): SeoText {
  const out = { ...next };
  for (const k of seoChanged(before, next)) if (typeof next[k] === "string") out[k] = next[k].trim();
  return out;
}

/** A plain explanation of what is wrong with the changed text, or "" when it is fine. */
export function seoProblem(next: SeoText, changed: (keyof SeoText)[]) {
  for (const k of changed) {
    const v = next[k];
    if (typeof v !== "string") return "Please reload the page and try again.";
    if (/[\u0000-\u001f\u007f]/.test(v)) return `${NAMES[k]} must be on one line.`;
    if (v.length > SEO_LIMITS[k]) return `${NAMES[k]} can be up to ${SEO_LIMITS[k]} characters.`;
    if (k !== "shareText" && !v.trim()) return `${NAMES[k]} cannot be empty.`;
  }
  return "";
}
