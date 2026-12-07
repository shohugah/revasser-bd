import "server-only";
import { getContent } from "./content";
import { sharePicture } from "./seo-pages";

export interface SiteImage { src: string; name: string; /** true: its description can be changed here. */ describable: boolean }

/** Every place a photo of the shop is used. Photos pasted as web addresses are left out. */
export function imageUses(): { src: string; name: string; describable: boolean }[] {
  const c = getContent();
  const out: SiteImage[] = [];
  const add = (src: string, name: string, describable: boolean) => {
    if (src && sharePicture(src)) out.push({ src, name, describable });
  };
  for (const p of c.products) p.images.forEach((src, i) => add(src, `${p.name}, photo ${i + 1}`, true));
  add(c.preorder.image, "Pre-order, main photo", true);
  add(c.preorder.secondImage, "Pre-order, second photo", true);
  for (const x of [...c.categories, ...c.collections]) add(x.image, `${x.name} picture`, false);
  add(c.story.image, "Our story photo", false);
  c.campaign.photos.forEach((p, i) => add(p.src, `Campaign photo ${i + 1}`, false));
  return out;
}

/** Each photo once, named after the first place it is used. */
export function siteImages(): SiteImage[] {
  const out = new Map<string, SiteImage>();
  for (const x of imageUses()) if (!out.has(x.src)) out.set(x.src, x);
  return [...out.values()];
}
