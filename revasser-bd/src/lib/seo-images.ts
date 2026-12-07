import "server-only";
import { getContent } from "./content";
import { sharePicture } from "./seo-pages";

export interface SiteImage { src: string; name: string; /** true: its description can be changed here. */ describable: boolean }

/** The shop's own photographs, from its content. Photos pasted as web addresses are left out. */
export function siteImages(): SiteImage[] {
  const c = getContent();
  const out = new Map<string, SiteImage>();
  const add = (src: string, name: string, describable: boolean) => {
    if (src && sharePicture(src) && !out.has(src)) out.set(src, { src, name, describable });
  };
  for (const p of c.products) p.images.forEach((src, i) => add(src, `${p.name}, photo ${i + 1}`, true));
  add(c.preorder.image, "Pre-order, main photo", true);
  add(c.preorder.secondImage, "Pre-order, second photo", true);
  for (const x of [...c.categories, ...c.collections]) add(x.image, `${x.name} picture`, false);
  add(c.story.image, "Our story photo", false);
  c.campaign.photos.forEach((p, i) => add(p.src, `Campaign photo ${i + 1}`, false));
  return [...out.values()];
}
