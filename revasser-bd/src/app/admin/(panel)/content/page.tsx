import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { readArea } from "@/lib/admin-home";
import { AREAS, areaFor } from "@/lib/home-edit";
import { Problem } from "@/components/admin/Widgets";
import { ContentForm } from "@/components/admin/ContentForm";
import { ContentTabs } from "@/components/admin/ContentTabs";

export default async function Content({ searchParams }: { searchParams: Promise<{ area?: string | string[] }> }) {
  await requireAdmin("website");
  const wanted = (await searchParams).area ?? AREAS[0].id;
  const area = typeof wanted === "string" ? areaFor(wanted) : undefined;
  if (!area) notFound();
  const result = await readArea(area.id);
  return (
    <>
      <h1 className="text-adm-title font-semibold">Website Content</h1>
      <ContentTabs current="home" />
      <p className="mt-3 max-w-2xl text-sm text-adm-muted">Words and photos on your home page. A saved change shows on the shop in about 2–3 minutes.</p>
      {"problem" in result ? (
        <Problem text={result.problem} />
      ) : (
        <ContentForm
          key={`${area.id}-${result.sha}`}
          area={area.id}
          note={area.note}
          places={AREAS.map(({ id, name }) => ({ id, name }))}
          fields={result.fields}
          start={result.values}
        />
      )}
    </>
  );
}
