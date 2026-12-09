import Link from "next/link";
import type { Category, Product } from "@/lib/types";

/**
 * The department row above a product grid: "All" plus every department, each with its piece count.
 * The page you are on is underlined. Empty departments stay listed (muted) so nothing seems to vanish.
 * Departments carry a small running number ("01") for the shop's grid rhythm; screen readers skip it.
 */
export function Departments({ categories, products, current = "" }: { categories: Category[]; products: Product[]; current?: string }) {
  const tabs = [
    { href: "/shop", name: "All", no: "", count: products.length, on: current === "" },
    ...categories.map((c, i) => ({ href: `/shop/${c.slug}`, name: c.name, no: String(i + 1).padStart(2, "0"), count: products.filter((p) => p.category === c.slug).length, on: current === c.slug })),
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
              {t.no && <span aria-hidden="true" className="num text-[10px] text-muted">{t.no}</span>}
              {t.name}
              {t.count > 0 && <sup className="num text-[10px] text-muted">{t.count}</sup>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
