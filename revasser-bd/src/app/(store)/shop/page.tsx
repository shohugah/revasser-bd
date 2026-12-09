import { Suspense } from "react";
import { getLiveContent } from "@/lib/content";
import { pageMeta } from "@/lib/seo";
import { FIXED_PAGES } from "@/lib/seo-pages";
import { PageIntro } from "@/components/ui/PageIntro";
import { Listing, ListingFallback } from "@/components/shop/Listing";
import { Departments } from "@/components/shop/Departments";

export const metadata = pageMeta(FIXED_PAGES["/shop"].title, FIXED_PAGES["/shop"].description, "/shop");

export default async function ShopPage() {
  const { products, headings: h, categories } = await getLiveContent();
  const tabs = <Departments categories={categories} products={products} />;
  return (
    <div className="shell pb-24">
      <PageIntro title={h.shopTitle || "Shop all"} />
      <Suspense fallback={<ListingFallback products={products} tabs={tabs} />}>
        <Listing
          tabs={tabs}
          products={products}
          emptyAction={{ label: "Ask us", href: "/contact" }}
          labels={{ featured: h.sortFeatured, newest: h.sortNew, low: h.sortLow, high: h.sortHigh, emptyTitle: h.emptyTitle, emptyText: h.emptyText }}
        />
      </Suspense>
    </div>
  );
}
