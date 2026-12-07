import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { githubReady, GitHubError, listFolder } from "@/lib/github";
import { imageUses } from "@/lib/seo-images";
import { MediaGrid } from "@/components/admin/MediaGrid";
import { Problem } from "@/components/admin/Widgets";
import { secondary } from "@/components/admin/ui";

export default async function Media() {
  await requireAdmin("website");
  const photos = new Map<string, string[]>();
  for (const use of imageUses()) photos.set(use.src, [...(photos.get(use.src) ?? []), use.name]);

  // Photos uploaded from the admin that no page of the shop shows right now.
  let problem = "";
  if (githubReady()) {
    try {
      for (const name of await listFolder("public/uploads")) {
        const src = `/uploads/${name}`;
        if (/\.(jpe?g|png|webp)$/i.test(name) && !photos.has(src)) photos.set(src, []);
      }
    } catch (err) {
      // No folder yet simply means nothing has been uploaded.
      if (!(err instanceof GitHubError && err.status === 404)) {
        console.error("Uploads not listed:", err);
        problem = "Could not check for unused uploads just now. The photos on the shop are listed.";
      }
    }
  }
  return (
    <>
      <h1 className="text-adm-title font-semibold">Photos</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">Every photo on your shop and where it is used. Nothing here deletes a photo. Add or reorder product photos from the Products screen.</p>
      <p className="mt-3 flex flex-wrap gap-2">
        <Link href="/admin/seo/images" className={secondary}>Edit photo descriptions</Link>
      </p>
      {problem && <Problem text={problem} />}
      <MediaGrid photos={[...photos].map(([src, uses]) => ({ src, uses }))} />
    </>
  );
}
