import { requireAdmin } from "@/lib/admin";
import { readSeo } from "@/lib/admin-seo";
import { OG_IMAGE } from "@/lib/seo";
import { Problem } from "@/components/admin/Widgets";
import { SeoForm } from "@/components/admin/SeoForm";

export default async function SeoPage() {
  await requireAdmin();
  const result = await readSeo();
  return (
    <>
      <h1 className="text-2xl [font-family:inherit]">SEO</h1>
      <p className="mt-1 max-w-2xl text-sm text-[#50575e]">
        How your home page appears on Google and when someone shares its link. Product pages use each product&apos;s own name and description.
      </p>
      {"problem" in result ? <Problem text={result.problem} /> : <SeoForm start={result.seo} image={OG_IMAGE} />}
    </>
  );
}
