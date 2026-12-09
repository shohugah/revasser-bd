import type { Category, Collection, Product } from "./types";

/**
 * A small word shown next to a menu item whose shop page has no products yet:
 * "Pre-order" for fashion (that page explains pre-order), "Coming soon" for the rest.
 * Empty once the page has a product, so it disappears by itself.
 */
export function menuTag(href: string, data: { categories: Category[]; collections: Collection[]; products: Product[] }): string {
  const slug = href.startsWith("/shop/") ? href.slice(6).split(/[?#]/)[0] : "";
  if (!slug) return "";
  const collection = data.collections.find((c) => c.slug === slug);
  const category = data.categories.find((c) => c.slug === slug);
  if (!collection && !category) return "";
  const within = collection ? collection.categories : [slug];
  if (data.products.some((p) => within.includes(p.category))) return "";
  return within.includes("fashion-clothing") ? "Pre-order" : "Coming soon";
}
