import { SECTIONS } from "./sections";

export function Placeholder({ slug }: { slug: string }) {
  const s = SECTIONS.find((x) => x.slug === slug)!;
  return (
    <>
      <h1 className="text-adm-title font-semibold">{s.name}</h1>
      <div className="mt-4 max-w-2xl rounded-card border border-adm-line bg-adm-surface shadow-card p-5">
        <p>{s.about}</p>
        <p className="mt-2 text-sm text-adm-muted">Coming in Stage {s.stage}. Nothing here reads or changes your shop data yet.</p>
      </div>
    </>
  );
}
