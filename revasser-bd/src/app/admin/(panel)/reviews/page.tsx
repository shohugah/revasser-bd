import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { listReviews } from "@/lib/admin-reviews";
import { ID_PATTERN } from "@/lib/catalog-edit";
import { sheetFor } from "@/lib/catalog";
import { getContent } from "@/lib/content";
import { HOME } from "@/lib/review-edit";
import { Problem } from "@/components/admin/Widgets";
import { ReviewList, ReviewPlace } from "@/components/admin/ReviewList";

export default async function Reviews({ searchParams }: { searchParams: Promise<{ for?: string | string[] }> }) {
  await requireAdmin("website");
  const wanted = (await searchParams).for ?? HOME;
  if (typeof wanted !== "string" || !(wanted === HOME || ID_PATTERN.test(wanted))) notFound();
  const content = getContent();
  // Names as the shop shows them; the website's own names if the sheet cannot be read.
  const [sheet, result] = await Promise.all([sheetFor(content.products).catch(() => null), listReviews(wanted)]);
  const places = [
    { id: HOME, name: "Home page" },
    ...content.products.map((p) => ({ id: p.id, name: sheet?.[p.id]?.name || p.name })).sort((a, b) => a.name.localeCompare(b.name)),
  ];
  // A product added in the last few minutes may not be in the built list yet.
  if (!places.some((p) => p.id === wanted)) places.push({ id: wanted, name: wanted });
  const homeHidden = wanted === HOME && !content.sections.includes("Reviews");
  return (
    <>
      <h1 className="text-adm-title font-semibold">Reviews</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">Add only real words from real customers, with their permission. Reviews are public and stay in the website's history even after you delete them, so never type a phone number or address.</p>
      <ReviewPlace places={places} current={wanted} />
      {homeHidden && <Problem text="The Reviews section is switched off for the home page, so these will not show there yet." />}
      {"problem" in result ? <Problem text={result.problem} /> : <ReviewList key={wanted} target={wanted} start={result.reviews} />}
    </>
  );
}
