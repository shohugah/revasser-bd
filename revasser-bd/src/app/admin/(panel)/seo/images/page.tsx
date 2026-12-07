import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { readAlts } from "@/lib/admin-seo-files";
import { siteImages } from "@/lib/seo-images";
import { Problem } from "@/components/admin/Widgets";
import { PhotoAlts } from "@/components/admin/PhotoAlts";

export default async function PhotoDescriptions() {
  await requireAdmin();
  const result = await readAlts();
  return (
    <>
      <p><Link href="/admin/seo" className="inline-block py-2 text-sm text-[#2271b1] underline">Back to SEO</Link></p>
      <h1 className="text-2xl [font-family:inherit]">Photo descriptions</h1>
      <p className="mt-1 max-w-2xl text-sm text-[#50575e]">A short sentence saying what each photo shows. Screen readers read it aloud and Google uses it for picture search. Empty keeps the automatic wording.</p>
      {"problem" in result ? (
        <Problem text={result.problem} />
      ) : (
        <PhotoAlts photos={siteImages().filter((i) => i.describable).map((i) => ({ src: i.src, name: i.name, alt: result.alts[i.src] ?? "" }))} />
      )}
    </>
  );
}
