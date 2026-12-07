import { requireAdmin } from "@/lib/admin";
import { listActivity } from "@/lib/activity";
import { Empty, Problem } from "@/components/admin/Widgets";

/** Dhaka date and time, the same on the server and in the browser. */
const when = (iso: string) => {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "—";
  return new Date(t + 6 * 3_600_000).toISOString().replace("T", " ").slice(0, 16);
};

export default async function Activity() {
  await requireAdmin("owner");
  const result = await listActivity();
  const title = <h1 className="text-adm-title font-semibold">Activity</h1>;
  if ("problem" in result) return <>{title}<Problem text={result.problem} /></>;
  return (
    <>
      {title}
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">The latest 200 changes made from this admin, newest first. Times are Bangladesh time. Anyone who can edit your Google Sheet can also edit this list.</p>
      {result.lines.length ? (
        <div className="mt-4 overflow-x-auto rounded-card border border-adm-line bg-adm-surface shadow-card">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-adm-line">
                {["When", "Who", "What", "Change"].map((h) => <th key={h} className="whitespace-nowrap px-3 py-2 font-semibold">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {result.lines.map((a, i) => (
                <tr key={i} className="border-b border-adm-line align-top">
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">{when(a.date)}</td>
                  <td className="break-all px-3 py-2">{a.admin || "—"}</td>
                  <td className="break-words px-3 py-2">{a.subject}{a.field ? ` · ${a.field}` : ""}</td>
                  <td className="break-words px-3 py-2">{a.oldValue || a.newValue ? `${a.oldValue || "—"} → ${a.newValue || "—"}` : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="mt-4"><Empty text="No changes have been recorded yet." /></div>
      )}
    </>
  );
}
