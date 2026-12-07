// Redirects, extra robots.txt lines and photo descriptions. Shared by the admin screens and the
// save route. next.config.ts repeats the basic safety checks when the shop is built.

export const REDIRECTS_FILE = "content/redirects.json";
export const ROBOTS_FILE = "content/robots.json";
export const ALTS_FILE = "content/image-alts.json";
export const MAX_REDIRECTS = 200;
export const MAX_BLOCKED = 50;
export const MAX_ALT = 150;

export interface Redirect { from: string; to: string; permanent: boolean }

/** A plain address on this shop: no patterns, no query, no other website. */
export const plainPath = (p: unknown): p is string => typeof p === "string" && /^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*)?$/.test(p) && p.length <= 200;
const RESERVED = /^\/(admin|api|_next|brand|uploads)(\/|$)/;

export function redirectsFrom(raw: unknown): Redirect[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r) => r && plainPath(r.from) && plainPath(r.to) && r.from !== "/" && r.from !== r.to && !RESERVED.test(r.from))
    .slice(0, MAX_REDIRECTS)
    .map((r) => ({ from: r.from, to: r.to, permanent: r.permanent === true }));
}

/** `live` holds the addresses of pages that exist now. */
export function redirectProblem(list: unknown, live: string[]): string {
  if (!Array.isArray(list)) return "Please reload the page and try again.";
  if (list.length > MAX_REDIRECTS) return `Up to ${MAX_REDIRECTS} redirects.`;
  const froms = new Set<string>();
  for (const r of list) {
    if (!r || !plainPath(r.from) || !plainPath(r.to) || typeof r.permanent !== "boolean") return "Use addresses like /old-page: letters, numbers, hyphens and slashes only.";
    if (r.from === "/" || RESERVED.test(r.from)) return `${r.from} cannot be redirected.`;
    if (froms.has(r.from)) return `${r.from} is listed twice.`;
    froms.add(r.from);
    if (live.includes(r.from)) return `${r.from} is a page that exists now. A redirect would hide it.`;
    if (r.from === r.to) return `${r.from} cannot redirect to itself.`;
    if (!live.includes(r.to)) return `${r.to} is not a page on the shop.`;
  }
  return "";
}

export const blockedFrom = (raw: unknown): string[] => {
  const list = (raw as { extraDisallow?: unknown })?.extraDisallow;
  return Array.isArray(list) ? list.filter((p) => plainPath(p) && p !== "/").slice(0, MAX_BLOCKED) : [];
};

/** A blocked address must never cover a real page, photo or the sitemap: robots.txt matches by beginning. */
export function blockedProblem(list: unknown, live: string[]): string {
  if (!Array.isArray(list)) return "Please reload the page and try again.";
  if (list.length > MAX_BLOCKED) return `Up to ${MAX_BLOCKED} addresses.`;
  for (const p of list) {
    if (!plainPath(p) || p === "/") return "Use an address like /private-page. The whole site cannot be blocked here.";
    const needed = [...live, "/_next", "/brand", "/uploads", "/sitemap.xml", "/products", "/shop"].find((page) => page.startsWith(p));
    if (needed) return needed === p ? `${p} is part of your shop, so blocking it is not allowed.` : `Blocking ${p} would also block ${needed}, so it is not allowed.`;
  }
  if (new Set(list).size !== list.length) return "An address is listed twice.";
  return "";
}

export const altsFrom = (raw: unknown): Record<string, string> => {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [src, text] of Object.entries(raw)) {
    const one = typeof text === "string" ? text.replace(/\s+/g, " ").trim().slice(0, MAX_ALT) : "";
    if (src.startsWith("/") && one) out[src] = one;
  }
  return out;
};
