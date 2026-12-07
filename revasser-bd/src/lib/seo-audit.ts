import "server-only";
import { getContent, getListing, getLiveContent, getSeo } from "./content";
import { productHref } from "./format";
import { cleanMeta, FIXED_PAGES, PAGE_SHOWN, type PageSeoMap } from "./seo-pages";

// Every page Google can find, with the title and description it will be given, and the problems
// found in them. Everything is worked out from the shop's real content; nothing is scored or guessed.

export interface SeoRow {
  path: string;
  kind: "Home" | "Page" | "Category" | "Collection" | "Edit" | "Product" | "Information";
  name: string;
  /** The words the shop would use with nothing typed in. */
  autoTitle: string;
  autoDescription: string;
  /** false: the page is kept out of search results. */
  listed: boolean;
}

export interface SeoIssue { level: "error" | "warning" | "note"; path: string; name: string; text: string }

export async function seoRows(): Promise<SeoRow[]> {
  const content = getContent();
  const live = await getLiveContent();
  const seo = getSeo();
  const rows: SeoRow[] = [{ path: "/", kind: "Home", name: "Home page", autoTitle: seo.title, autoDescription: seo.description, listed: true }];
  for (const [path, p] of Object.entries(FIXED_PAGES)) rows.push({ path, kind: "Page", name: p.name, autoTitle: p.title, autoDescription: p.description, listed: true });
  const slugs = new Map<string, SeoRow["kind"]>();
  for (const c of content.categories) slugs.set(c.slug, "Category");
  for (const c of content.collections) slugs.set(c.slug, "Collection");
  slugs.set("new-arrivals", "Edit").set("best-sellers", "Edit");
  for (const [slug, kind] of slugs) {
    const listing = await getListing(slug);
    if (!listing) continue;
    rows.push({ path: `/shop/${slug}`, kind, name: listing.name, autoTitle: listing.name, autoDescription: `${listing.name} at Revasser. ${listing.description}`.trim(), listed: listing.products.length > 0 });
  }
  for (const p of live.products) rows.push({ path: productHref(p.id), kind: "Product", name: p.name, autoTitle: p.name, autoDescription: p.description || `${p.name} at Revasser.`, listed: true });
  for (const p of content.pages) rows.push({ path: `/${p.slug}`, kind: "Information", name: p.title, autoTitle: p.title, autoDescription: p.intro, listed: true });
  return rows;
}

/** What Google is given for a page. */
export function shown(row: SeoRow, custom: PageSeoMap) {
  const own = row.kind === "Home" ? undefined : custom[row.path];
  const title = own?.title || row.autoTitle;
  const siteName = getSeo().siteName || "Revasser";
  return { title: row.kind === "Home" ? title : `${title} | ${siteName}`, description: cleanMeta(own?.description || row.autoDescription), written: own?.description || row.autoDescription };
}

export async function seoIssues(rows: SeoRow[], custom: PageSeoMap): Promise<SeoIssue[]> {
  const issues: SeoIssue[] = [];
  const add = (level: SeoIssue["level"], row: { path: string; name: string }, text: string) => issues.push({ level, path: row.path, name: row.name, text });
  const titles = new Map<string, SeoRow>();
  const descriptions = new Map<string, SeoRow>();

  for (const row of rows) {
    const own = row.kind === "Home" ? undefined : custom[row.path];
    if (own?.hidden) {
      add("note", row, "You hid this page from Google.");
      continue;
    }
    if (own?.canonical) {
      const target = rows.find((r) => r.path === own.canonical);
      if (!target || !target.listed || custom[target.path]?.hidden) add("error", row, `Its main version ${own.canonical} is not on Google. Edit this page and change it.`);
      else add("note", row, `Google is asked to show ${own.canonical} instead.`);
      continue;
    }
    if (!row.listed) {
      add("note", row, "Has no products, so it is kept out of Google until it does.");
      continue;
    }
    const { title, description, written } = shown(row, custom);
    if (!title.trim()) add("error", row, "Has no title.");
    else if (title.length > PAGE_SHOWN.title) add("warning", row, `Title is ${title.length} characters; Google may cut it after about ${PAGE_SHOWN.title}.`);
    if (!description) add("error", row, "Has no description.");
    else if (written.replace(/\s+/g, " ").trim().length > PAGE_SHOWN.description) add("warning", row, `Description is long, so it is cut to about ${PAGE_SHOWN.description} characters.`);
    else if (description.length < 70) add("warning", row, `Description is short (${description.length} characters). One or two full sentences work better.`);
    const sameTitle = titles.get(title.toLowerCase());
    if (sameTitle) add("warning", row, `Same title as ${sameTitle.path}.`);
    else titles.set(title.toLowerCase(), row);
    const sameText = description && descriptions.get(description.toLowerCase());
    if (sameText) add("warning", row, `Same description as ${sameText.path}.`);
    else if (description) descriptions.set(description.toLowerCase(), row);
  }

  const { products } = await getLiveContent();
  for (const p of products) {
    const row = { path: productHref(p.id), name: p.name };
    if (!p.description.trim()) add("warning", row, "Product has no description of its own.");
    if (!p.images.length) add("warning", row, "Product has no photo.");
    if (p.price === null) add("note", row, "No price yet, so Google is not given price details.");
    if (/[a-z][A-Z]/.test(p.name)) add("warning", row, "The product name may be missing a space.");
  }

  // Two listing pages with almost the same products compete with each other on Google.
  const listings: { row: SeoRow; ids: Set<string> }[] = [];
  for (const row of rows.filter((r) => r.listed && r.path.startsWith("/shop/"))) {
    const ids = new Set(((await getListing(row.path.slice("/shop/".length)))?.products ?? []).map((p) => p.id));
    const twin = listings.find((l) => {
      const both = [...ids].filter((id) => l.ids.has(id)).length;
      return both / Math.max(ids.size, l.ids.size) >= 0.8;
    });
    if (twin) add("warning", row, `Shows almost the same products as ${twin.row.path}.`);
    listings.push({ row, ids });
  }

  const order = { error: 0, warning: 1, note: 2 };
  return issues.sort((a, b) => order[a.level] - order[b.level]);
}
