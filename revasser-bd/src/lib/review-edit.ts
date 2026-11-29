// Shared by the Reviews screen and the save route.
import type { Review } from "./types";

export const HOME = "home";
/** The home page shows this many, from the top of its list. */
export const HOME_SHOWN = 3;
export const MAX_REVIEWS = 30;
export const LIMITS = { name: 80, text: 600, source: 60 };

/** The file that holds one list. The home page has its own; each product keeps its own. */
export const reviewFile = (target: string) => (target === HOME ? "content/reviews.json" : `content/products/${target}.json`);

/** Reads a list as it is in the file. Half-filled entries are kept so nothing disappears unseen. */
export function listFrom(value: unknown): Review[] {
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return (Array.isArray(value) ? value : [])
    .filter((r) => r && typeof r === "object")
    .map((r: Record<string, unknown>) => ({ name: text(r.name), text: text(r.text), source: text(r.source) }));
}

export const sameList = (a: Review[], b: Review[]) => JSON.stringify(listFrom(a)) === JSON.stringify(listFrom(b));

/** A plain explanation of what is wrong with one review, or "" when it is fine. */
export function reviewProblem(r: Review) {
  const control = /[\u0000-\u0009\u000b-\u001f\u007f]/;
  const bad = (v: unknown, max: number) => typeof v !== "string" || v.length > max || control.test(v);
  if (!r || typeof r !== "object") return "Please reload the page and try again.";
  if (bad(r.name, LIMITS.name) || !r.name.trim() || r.name.includes("\n")) return `Enter the customer's name (up to ${LIMITS.name} characters).`;
  if (bad(r.text, LIMITS.text) || !r.text.trim()) return `Enter their words (up to ${LIMITS.text} characters).`;
  if (bad(r.source, LIMITS.source) || r.source.includes("\n")) return `"Where they said it" can be up to ${LIMITS.source} characters.`;
  return "";
}

/**
 * Checks a whole new list. A review already saved is left as it is, even if it is half-filled,
 * so one bad entry never stops the others being changed or removed.
 */
export function listProblem(next: unknown, before: Review[]) {
  if (!Array.isArray(next)) return "Please reload the page and try again.";
  if (next.length > MAX_REVIEWS && next.length > before.length) return `Keep up to ${MAX_REVIEWS} reviews in one place. Remove an old one first.`;
  const known = new Set(listFrom(before).map((r) => JSON.stringify(r)));
  for (const r of next) {
    if (r && typeof r === "object" && known.has(JSON.stringify({ name: r.name, text: r.text, source: r.source }))) continue;
    const problem = reviewProblem(r as Review);
    if (problem) return problem;
  }
  return "";
}
