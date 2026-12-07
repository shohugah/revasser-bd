// Page titles and descriptions the owner can replace one page at a time. Shared by the shop (which
// applies them), the admin screen and the save route, so all three agree on what is allowed.

export const PAGE_SEO_FILE = "content/seo-pages.json";
export const PAGE_LIMITS = { title: 120, description: 300 };
/** Roughly how much Google shows before cutting the text off. */
export const PAGE_SHOWN = { title: 60, description: 155 };

export interface PageSeo {
  title: string;
  description: string;
  /** Share picture; "" is automatic. */
  image: string;
  /** Kept out of Google and out of the sitemap. */
  hidden: boolean;
  /** Another page of the shop that Google should show instead of this one; "" is none. */
  canonical: string;
}
export type PageSeoMap = Record<string, PageSeo>;

export const NO_SEO: PageSeo = { title: "", description: "", image: "", hidden: false, canonical: "" };
/** These must always be findable on Google. */
export const ALWAYS_LISTED = ["/", "/shop"];
export const sharePicture = (v: unknown): v is string => typeof v === "string" && /^\/(uploads|brand)\/(?!.*\.\.)[^\s"'<>?#\\]{1,200}\.(jpe?g|png|webp)$/i.test(v);

/** The fixed pages: the words are kept here so the shop and the admin read the same text. */
export const FIXED_PAGES: Record<string, { name: string; title: string; description: string }> = {
  "/shop": { name: "Shop all", title: "Shop all", description: "Shop the Revasser edit: jewellery, fashion and accessories delivered across Bangladesh." },
  "/pre-order": { name: "Pre-order", title: "Pre-order Pakistani fashion", description: "Pre-order original Pakistani dresses in Bangladesh. Choose the brand and the piece, and Revasser brings it to you." },
  "/about": { name: "Our story", title: "Our story", description: "Revasser began in Dhaka with jewellery and is growing into fashion and lifestyle, one order at a time." },
  "/contact": { name: "Contact", title: "Contact", description: "Contact Revasser on WhatsApp or by email about your order, pre-orders, delivery and exchanges." },
};

export const validPath = (p: unknown): p is string => typeof p === "string" && /^\/[^\s<>"'\\?#]{0,200}$/.test(p);

/** One line, no stray spaces, cut at a word near `max` characters when it is longer. */
export function cleanMeta(text: string, max: number = PAGE_SHOWN.description): string {
  const one = String(text ?? "").replace(/\s+/g, " ").trim();
  if (one.length <= max) return one;
  const cut = one.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:.\-–—]+$/, "")}…`;
}

const line = (v: unknown) => (typeof v === "string" ? v.replace(/[\r\n\t]+/g, " ").trim() : "");

/** One entry with every field present and safe. */
export function pageSeoValue(path: string, value: unknown): PageSeo {
  const v = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  return {
    title: line(v.title).slice(0, PAGE_LIMITS.title),
    description: line(v.description).slice(0, PAGE_LIMITS.description),
    image: sharePicture(v.image) ? v.image : "",
    hidden: v.hidden === true && !ALWAYS_LISTED.includes(path),
    canonical: validPath(v.canonical) && v.canonical !== path ? v.canonical : "",
  };
}

export const pageSeoEmpty = (v: PageSeo) => pageSeoSame(v, NO_SEO);

/** Reads the file's contents. Anything that is not a clean entry is ignored, never an error. */
export function pageSeoFrom(raw: unknown): PageSeoMap {
  const out: PageSeoMap = {};
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [path, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!validPath(path) || !value || typeof value !== "object") continue;
    const clean = pageSeoValue(path, value);
    if (!pageSeoEmpty(clean)) out[path] = clean;
  }
  return out;
}

export const pageSeoSame = (a: Partial<PageSeo> | undefined, b: Partial<PageSeo> | undefined) =>
  (["title", "description", "image", "canonical"] as const).every((k) => (a?.[k] ?? "") === (b?.[k] ?? "")) && !!a?.hidden === !!b?.hidden;

/** A plain explanation of what is wrong with the text, or "" when it is fine. */
export function pageSeoProblem(v: PageSeo) {
  for (const [key, name] of [["title", "Title"], ["description", "Description"]] as const) {
    const text = v[key];
    if (typeof text !== "string") return "Please reload the page and try again.";
    if (/[\u0000-\u001f\u007f]/.test(text)) return `${name} must be on one line.`;
    if (text.length > PAGE_LIMITS[key]) return `${name} can be up to ${PAGE_LIMITS[key]} characters.`;
  }
  if (v.image && !sharePicture(v.image)) return "Choose a share picture from the list.";
  return "";
}
