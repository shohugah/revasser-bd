import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { readSeoFiles } from "@/lib/admin-seo-files";
import { siteImages } from "@/lib/seo-images";
import { readSeo } from "@/lib/admin-seo";
import { readPageSeo } from "@/lib/admin-seo-pages";
import { getSeo } from "@/lib/content";
import { OG_IMAGE } from "@/lib/seo";
import { seoIssues, seoRows, type SeoIssue } from "@/lib/seo-audit";
import { Problem, Stat } from "@/components/admin/Widgets";
import { SeoForm } from "@/components/admin/SeoForm";
import { SeoPages } from "@/components/admin/SeoPages";
import { Blocked, Redirects } from "@/components/admin/SeoRules";
import { secondary } from "@/components/admin/ui";

const heading = "mt-8 text-lg font-semibold";
const LEVEL: Record<SeoIssue["level"], { label: string; style: string }> = {
  error: { label: "Fix now", style: "bg-adm-bad-bg text-adm-bad" },
  warning: { label: "Improve", style: "bg-adm-warn-bg text-adm-warn" },
  note: { label: "For your information", style: "bg-adm-subtle text-adm-muted" },
};

export default async function SeoPage() {
  await requireAdmin("website");
  const [result, pages, rows, files] = await Promise.all([readSeo(), readPageSeo(), seoRows(), readSeoFiles()]);
  const custom = "map" in pages ? pages.map : {};
  const issues = await seoIssues(rows, custom);
  if ("redirects" in files) {
    for (const r of files.redirects.filter((r) => !rows.some((row) => row.path === r.to))) issues.unshift({ level: "error", path: r.from, name: "Redirect", text: `Sends visitors to ${r.to}, which is not a page any more.` });
  }
  const images = siteImages();
  const paths = rows.map((r) => r.path);
  const count = (level: SeoIssue["level"]) => issues.filter((i) => i.level === level).length;
  const entries = rows.filter((r) => r.kind !== "Home").map((r) => ({ ...r, custom: custom[r.path] ?? { title: "", description: "" } }));

  return (
    <>
      <h1 className="text-adm-title font-semibold">SEO</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">How your pages appear on Google and when someone shares a link.</p>

      <p className="mt-3"><Link href="/admin/seo/ai" className={secondary}>AI helper: today’s suggestions</Link></p>

      <h2 className={heading}>Health check</h2>
      <div className="mt-3 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Pages in Google's list" value={String(rows.filter((r) => r.listed).length)} />
        <Stat label="To fix now" value={String(count("error"))} />
        <Stat label="To improve" value={String(count("warning"))} />
        <Stat label="For information" value={String(count("note"))} />
      </div>
      <p className="mt-2 max-w-2xl text-xs text-adm-muted">Worked out from the pages on your shop right now. This is not a Google ranking or score.</p>
      {issues.length ? (
        <ul aria-label="SEO findings" className="mt-3 max-h-96 max-w-3xl divide-y divide-adm-line overflow-y-auto rounded-card border border-adm-line bg-adm-surface shadow-card">
          {issues.map((i, n) => (
            <li key={n} className="p-3 text-sm">
              <span className={`mr-2 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium ${LEVEL[i.level].style}`}>{LEVEL[i.level].label}</span>
              <span className="font-semibold [overflow-wrap:anywhere]">{i.name}</span>
              <span className="mt-1 block [overflow-wrap:anywhere]">{i.text}</span>
              <span className="block text-xs text-adm-muted [overflow-wrap:anywhere]">{i.path}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm">No problems found.</p>
      )}

      <h2 className={heading}>Pages</h2>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">Give any page its own title and description. Leave them empty to keep the automatic text.</p>
      {"problem" in pages ? <Problem text={pages.problem} /> : <SeoPages start={entries} siteName={getSeo().siteName || "Revasser"} images={images.map((i) => ({ value: i.src, name: i.name }))} />}

      <h2 className={heading}>Photo descriptions</h2>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">{images.filter((i) => i.describable).length} photos can have their own description.</p>
      <p className="mt-2"><Link href="/admin/seo/images" className={secondary}>Edit photo descriptions</Link></p>

      <h2 className={heading}>Redirects</h2>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">When a product or page is removed, send its old address somewhere useful.</p>
      {"problem" in files ? <Problem text={files.problem} /> : <Redirects start={files.redirects} pages={paths} />}

      <h2 className={heading}>Sitemap and robots.txt</h2>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">
        The <a href="/sitemap.xml" target="_blank" rel="noopener noreferrer" className="text-adm-brand underline">sitemap</a> is made automatically from your pages; hide a page above to leave it out.
      </p>
      {"problem" in files ? null : <Blocked start={files.blocked} pages={paths} />}

      <h2 className={heading}>Home page and sharing</h2>
      {"problem" in result ? <Problem text={result.problem} /> : <SeoForm start={result.seo} image={OG_IMAGE} />}
    </>
  );
}
