"use client";

import type { Product } from "@/lib/types";
import { discount, taka } from "@/lib/format";
import { useStore } from "../StoreProvider";

/** `compact` (product cards, search): the reduction as a quiet percentage. Full: the amount saved, in words. */
export function Price({ product, className = "", compact }: { product: Product; className?: string; compact?: boolean }) {
  const { labels } = useStore().data;
  if (product.price === null) return <p className={`text-muted ${className}`}>{product.availability === "Sold out" ? "Stock Out" : labels.priceOnRequest}</p>;
  return (
    <p className={`num flex flex-wrap items-baseline gap-x-2.5 ${className}`}>
      <span><span className="sr-only">Price </span>{taka(product.price)}</span>
      {product.compareAt && (
        <>
          <s className="text-muted"><span className="sr-only">Originally </span>{taka(product.compareAt)}</s>
          {compact
            ? <span className="text-campaign">−{discount(product.price, product.compareAt)}%</span>
            : <span className="text-xs uppercase tracking-[0.14em] text-campaign">{labels.saveWord} {taka(product.compareAt - product.price)}</span>}
        </>
      )}
    </p>
  );
}
