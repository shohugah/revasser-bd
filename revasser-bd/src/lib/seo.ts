import type { Metadata } from "next";
import { getPageSeo } from "./page-seo";
import { cleanMeta } from "./seo-pages";

export const SITE = "https://www.revasserbd.shop";
export const OG_IMAGE = "/brand/og.jpg";
export const absolute = (path: string) => new URL(path, SITE).toString();

/** Page metadata. Setting openGraph on a page replaces the layout's, so each page states it in full. */
export function pageMeta(automaticTitle: string, automaticDescription: string, path: string, image: string = OG_IMAGE): Metadata {
  // A title or description typed in the admin (SEO, Pages) replaces the automatic one.
  const custom = getPageSeo()[path];
  const title = custom?.title || automaticTitle;
  const description = cleanMeta(custom?.description || automaticDescription);
  if (custom?.image) image = custom.image;
  return {
    title,
    description,
    alternates: { canonical: custom?.canonical || path },
    ...(custom?.hidden ? { robots: { index: false, follow: true } } : {}),
    openGraph: { title, description, url: path, siteName: "Revasser", locale: "en_BD", type: "website", images: [image] },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
