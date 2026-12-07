import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { gaId } from "@/lib/ga";
import { googleSetup, readSearch, readVisitors, type Read } from "@/lib/google";
import { BarList, Box, Problem, Stat } from "@/components/admin/Widgets";
import { Pending } from "@/components/admin/Pending";
import { card, chip, chips, heading, link } from "@/components/admin/ui";

const RANGES = [7, 28, 90];
const number = (n: number) => n.toLocaleString("en-US");
const readAt = (at: number) => new Date(at).toLocaleTimeString("en-GB", { timeZone: "Asia/Dhaka", hour: "2-digit", minute: "2-digit" });

function NotRead({ result, off }: { result: Read<unknown>; off: string }) {
  if ("off" in result) return <p className="mt-2 max-w-2xl text-sm text-adm-muted">{off}</p>;
  return "problem" in result ? <Problem text={result.problem} /> : null;
}

export default async function GoogleNumbers({ searchParams }: { searchParams: Promise<{ days?: string | string[] }> }) {
  await requireAdmin("owner");
  const asked = (await searchParams).days;
  const days = RANGES.find((d) => String(d) === asked) ?? 28;
  const [visitors, search] = await Promise.all([readVisitors(days), readSearch(days)]);
  const setup = googleSetup();
  const steps = [
    { done: !!gaId(), text: "Visitor tag on the live shop", setting: "GA_MEASUREMENT_ID" },
    { done: !!setup.robot, text: setup.keyBroken ? "The Google key is saved but cannot be read. Paste the whole file again." : "Read-only Google key", setting: "GOOGLE_SERVICE_KEY" },
    { done: setup.property, text: "Analytics property number", setting: "GA_PROPERTY_ID" },
  ];
  return (
    <>
      <p><Link href="/admin/analytics" className={`inline-block py-2 ${link}`}>Back to Analytics</Link></p>
      <h1 className="text-adm-title font-semibold">Visitors and Google search</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">Real numbers from Google, read at most once an hour. Nothing is estimated.</p>

      <div className={`mt-4 max-w-2xl p-4 ${card}`}>
        <h2 className={heading}>Connection</h2>
        {steps.map((s) => (
          <p key={s.setting} className="mt-2 text-sm">
            <strong>{s.done ? "Done" : "Not set"}:</strong> {s.text} <span className="text-xs text-adm-muted">(Vercel setting {s.setting})</span>
          </p>
        ))}
        {setup.robot && <p className="mt-2 break-all text-sm text-adm-muted">Give this address view access in Analytics and Search Console: {setup.robot}</p>}
      </div>

      <nav aria-label="Period" className={`mt-4 ${chips}`}>
        {RANGES.map((d) => (
          <Link key={d} href={`/admin/analytics/google?days=${d}`} aria-current={d === days ? "page" : undefined} className={chip(d === days)}>
            {d} days
            <Pending />
          </Link>
        ))}
      </nav>

      <h2 className="mt-6 text-lg font-semibold">Visitors (Google Analytics)</h2>
      <NotRead result={visitors} off="Not connected yet." />
      {"data" in visitors && (
        <>
          <p className="mt-1 text-xs text-adm-muted">Last {days} full days. Read at {readAt(visitors.readAt)}.</p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Stat label="Visitors" value={number(visitors.data.people)} />
            <Stat label="Visits" value={number(visitors.data.visits)} />
            <Stat label="Pages opened" value={number(visitors.data.views)} />
          </div>
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
            <Box title="Most opened pages"><BarList rows={visitors.data.pages} unit="view" empty="No visits counted yet." /></Box>
            <Box title="Where visitors come from"><BarList rows={visitors.data.sources} unit="visit" empty="No visits counted yet." /></Box>
          </div>
        </>
      )}

      <h2 className="mt-8 text-lg font-semibold">Google search (Search Console)</h2>
      <NotRead result={search} off="Not connected yet." />
      {"data" in search && (
        <>
          <p className="mt-1 text-xs text-adm-muted">{days} days, ending three days ago because Google is behind. Read at {readAt(search.readAt)}.</p>
          <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Stat label="Clicks from Google" value={number(search.data.clicks)} />
            <Stat label="Times shown" value={number(search.data.shown)} />
            <Stat label="Click rate" value={`${(search.data.rate * 100).toFixed(1)}%`} />
            <Stat label="Average place" value={search.data.shown ? search.data.position.toFixed(1) : "—"} note="1 is the top" />
          </div>
          <div className="mt-4 grid items-start gap-4 lg:grid-cols-2">
            <Box title="What people searched"><BarList rows={search.data.queries} unit="click" empty="No searches reported yet." /></Box>
            <Box title="Pages found on Google"><BarList rows={search.data.pages} unit="click" empty="No pages reported yet." /></Box>
          </div>
        </>
      )}
    </>
  );
}
