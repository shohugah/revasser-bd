import Link from "next/link";
import type { Category, Product } from "@/lib/types";

/**
 * The department row above a product grid: "All" plus every department, each with its piece count.
 * The page you are on is underlined. Empty departments stay listed (muted) so nothing seems to vanish.
 */
export function Departments({ categories, products, current = "" }: { categories: Category[]; products: Product[]; current?: string }) {
  const tabs = [
    { href: "/shop", name: "All", count: products.length, on: current === "" },
    ...categories.map((c) => ({ href: `/shop/${c.slug}`, name: c.name, count: products.filter((p) => p.category === c.slug).length, on: current === c.slug })),
  ];
  return (
    <nav aria-label="Departments">
      <ul className="no-bar -mx-5 flex gap-7 overflow-x-auto px-5 sm:mx-0 sm:flex-wrap sm:px-0">
        {tabs.map((t) => (
          <li key={t.href} className="shrink-0">
            <Link
              href={t.href}
              aria-current={t.on ? "page" : undefined}
              className={`flex min-h-11 items-center gap-1.5 border-b text-sm transition-colors duration-quick ease-silk ${
                t.on ? "border-ink text-ink" : `border-transparent hover:border-ink/40 ${t.count ? "text-ink/80" : "text-muted"}`
              }`}
            >
              {t.name}
              {t.count > 0 && <sup className="num text-[10px] text-muted">{t.count}</sup>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
