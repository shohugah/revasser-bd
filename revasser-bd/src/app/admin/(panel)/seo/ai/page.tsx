import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { readPageSeo } from "@/lib/admin-seo-pages";
import { getSeo } from "@/lib/content";
import { aiReady, PER_DAY, todaysIdeas } from "@/lib/seo-ai";
import { NO_SEO } from "@/lib/seo-pages";
import { Problem } from "@/components/admin/Widgets";
import { SeoIdeas } from "@/components/admin/SeoIdeas";
import { link, title } from "@/components/admin/ui";

export const maxDuration = 60;

export default async function AiHelper() {
  await requireAdmin("website");
  const pages = aiReady() ? await readPageSeo() : null;
  const ideas = pages && "map" in pages ? await todaysIdeas(pages.map) : null;
  const custom = pages && "map" in pages ? pages.map : {};
  return (
    <>
      <p><Link href="/admin/seo" className={link}>← SEO</Link></p>
      <h1 className={`${title} mt-2`}>AI helper</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">Each day the AI drafts better Google titles and descriptions for up to {PER_DAY} pages. Nothing changes on your shop until you press Approve. Read each one first: AI can get details wrong. Only text already public on your shop is sent to Google’s AI.</p>
      {!aiReady() ? <Problem text="The AI is not switched on yet. Add GEMINI_API_KEY in Vercel, then deploy again." /> : pages && "problem" in pages ? <Problem text={pages.problem} /> : ideas && "problem" in ideas ? <Problem text={ideas.problem} /> : ideas && !ideas.pages.length ? <p className="mt-4 text-sm">Every page on Google already has its own text. Well done.</p> : ideas && (
        <SeoIdeas siteName={getSeo().siteName || "Revasser"} ideas={ideas.drafts.flatMap((d) => {
          const page = ideas.pages.find((p) => p.path === d.path);
          const saved = custom[d.path] ?? NO_SEO;
          // A page that has its own text since this morning is not offered again.
          return page && !saved.title && !saved.description ? [{ ...d, name: page.name, now: { title: page.title, description: page.description }, saved }] : [];
        })} />
      )}
    </>
  );
}
