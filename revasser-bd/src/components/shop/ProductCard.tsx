"use client";

import Link from "next/link";
import { Heart } from "lucide-react";
import type { Product } from "@/lib/types";
import { isLowStock, productHref } from "@/lib/format";
import { useStore } from "../StoreProvider";
import { Photo } from "../ui/Photo";
import { Price } from "./Price";

export function ProductCard({ product: p, sizes = "(min-width:1024px) 25vw, 50vw", priority, heading = "h3" }: {
  product: Product; sizes?: string; priority?: boolean; heading?: "h2" | "h3";
}) {
  const { isWished, toggleWish, quickView } = useStore();
  const wished = isWished(p.id);
  const Title = heading;
  // One quiet corner label at most. A discount shows beside the price instead, and low stock as a line under it.
  const flag =
    p.availability === "Sold out" ? "Stock Out"
    : p.availability === "Pre-order" ? "Pre-order"
    : p.isNew ? "New in" : "";
  // A second photo, when there is one, shows on hover (mouse only).
  const second = p.images[1];
  return (
    <article className="group relative">
      <div className="relative overflow-hidden bg-soft">
        <Link href={productHref(p.id)} className="relative block aspect-square focus-visible:-outline-offset-4" tabIndex={-1} aria-hidden="true">
          {/* The link is hidden from screen readers (the name link below says the same), so this text is for search engines. */}
          <Photo src={p.images[0]} alt={p.alts?.[p.images[0]] || p.name} sizes={sizes} priority={priority} className="transition duration-quick ease-silk [@media(hover:hover)]:group-hover:scale-[1.03]" />
          {second && (
            <span className="absolute inset-0 hidden opacity-0 transition-opacity duration-quick ease-silk group-hover:opacity-100 [@media(hover:hover)]:block">
              <Photo src={second} alt={p.alts?.[second] || `${p.name}, second photograph`} sizes={sizes} />
            </span>
          )}
        </Link>
        {flag && <span className="pointer-events-none absolute left-0 top-0 bg-page/90 px-2.5 py-1 text-[10px] uppercase tracking-[0.18em] text-ink/80">{flag}</span>}
        <button
          onClick={() => toggleWish(p)}
          aria-pressed={wished}
          aria-label={`Save ${p.name} to wishlist`}
          className="icon-btn absolute right-0 top-0 bg-page/90"
        >
          <Heart className={`h-[18px] w-[18px] ${wished ? "fill-campaign text-campaign" : ""}`} strokeWidth={1.25} />
        </button>
        <button
          onClick={() => quickView(p.id)}
          aria-label={`Quick view ${p.name}`}
          className="absolute inset-x-0 bottom-0 hidden h-12 translate-y-full bg-page/95 text-xs uppercase tracking-[0.18em] transition-transform duration-panel ease-silk focus-visible:translate-y-0 group-hover:translate-y-0 [@media(hover:hover)]:block"
        >
          Quick view
        </button>
      </div>
      <Title className="mt-4 font-sans text-sm leading-snug sm:text-base">
        <Link href={productHref(p.id)} className="hover:underline hover:underline-offset-4">{p.name}</Link>
      </Title>
      <Price product={p} compact className="mt-1 text-xs sm:text-sm" />
      {isLowStock(p) && (
        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
          <span className="h-1 w-1 rounded-full bg-accent" aria-hidden="true" />
          <span className="num">Only {p.stock} left</span>
        </p>
      )}
      {p.colours.length > 0 && <p className="text-xs text-muted">{p.colours.map((c) => c.name).join(", ")}</p>}
    </article>
  );
}
