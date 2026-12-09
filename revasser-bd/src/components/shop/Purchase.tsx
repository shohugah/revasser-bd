"use client";

import { useEffect, useRef, useState } from "react";
import { Heart } from "lucide-react";
import type { Product } from "@/lib/types";
import { taka } from "@/lib/format";
import { useStore } from "../StoreProvider";

export function Purchase({ product: p, compact, onColour }: { product: Product; compact?: boolean; onColour?: (image: string) => void }) {
  const { add, data, isWished, toggleWish } = useStore();
  const [colour, setColour] = useState(p.colours.length === 1 ? p.colours[0].name : "");
  const [size, setSize] = useState(p.sizes.length === 1 ? p.sizes[0] : "");
  const [error, setError] = useState("");
  const soldOut = p.availability === "Sold out";
  const unpriced = p.price === null;
  const wished = isWished(p.id);
  const row = useRef<HTMLDivElement>(null);
  const options = useRef<HTMLDivElement>(null);
  // Phones: a slim add-to-bag bar while the main button is off screen (not over the footer).
  const [bar, setBar] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);
  // Hidden bar: nothing in it can be focused or clicked (set directly; React 18 has no inert prop).
  useEffect(() => {
    barRef.current?.toggleAttribute("inert", !bar);
  }, [bar]);

  useEffect(() => {
    if (compact || !row.current) return;
    const seen = { row: true, footer: false };
    const watch = new IntersectionObserver((entries) => {
      for (const e of entries) seen[e.target === row.current ? "row" : "footer"] = e.isIntersecting;
      setBar(!seen.row && !seen.footer);
    });
    watch.observe(row.current);
    const footer = document.querySelector("footer");
    if (footer) watch.observe(footer);
    return () => watch.disconnect();
  }, [compact]);

  const groups = [
    { name: "Colour", values: p.colours.map((c) => c.name), value: colour, set: setColour },
    { name: "Size", values: p.sizes, value: size, set: setSize },
  ].filter((g) => g.values.length > 0);

  function submit() {
    const missing = groups.find((g) => !g.value);
    if (missing) {
      setError(`Choose a ${missing.name.toLowerCase()} first.`);
      options.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      return;
    }
    setError("");
    add(p.id, [colour, size].filter(Boolean).join(" / "));
  }

  return (
    <div ref={options} className={compact ? "mt-5" : "mt-8"}>
      {groups.map((g) => (
        <fieldset key={g.name} className="mb-6">
          <legend className="label mb-3 text-muted">{g.name}{g.value && <span className="text-ink">: {g.value}</span>}</legend>
          <div className="flex flex-wrap gap-2">
            {g.values.map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={g.value === v}
                onClick={() => {
                  g.set(v);
                  setError("");
                  const image = g.name === "Colour" && p.colours.find((c) => c.name === v)?.image;
                  if (image) onColour?.(image);
                }}
                className="min-h-11 min-w-11 border border-ink/25 px-4 text-sm transition-colors hover:border-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-page"
              >
                {v}
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      {error && <p role="alert" className="mb-3 text-sm text-red-800">{error}</p>}
      <div ref={row} className="flex gap-2">
        <button onClick={submit} disabled={soldOut || unpriced} className="btn-dark flex-1">
          {soldOut ? "Stock Out" : unpriced ? data.labels.priceOnRequest : data.labels.addButton || "Add to bag"}
        </button>
        <button onClick={() => toggleWish(p)} aria-pressed={wished} aria-label={`Save ${p.name} to wishlist`} className="btn-line w-14 shrink-0 px-0">
          <Heart className={`h-[18px] w-[18px] ${wished ? "fill-current" : ""}`} strokeWidth={1.25} />
        </button>
      </div>
      {!compact && (
        <div
          ref={barRef}
          aria-hidden={!bar}
          className={`fixed inset-x-0 bottom-0 z-20 border-t border-ink/10 bg-page pb-[env(safe-area-inset-bottom)] transition-transform duration-panel ease-silk lg:hidden ${bar ? "translate-y-0" : "translate-y-full"}`}
        >
          <div className="shell flex h-16 items-center gap-4">
            <p className="min-w-0 flex-1">
              <span className="block truncate text-sm">{p.name}</span>
              {!unpriced && <span className="num block text-xs text-muted">{taka(p.price as number)}</span>}
            </p>
            <button
              onClick={submit}
              disabled={soldOut || unpriced}
              aria-label={soldOut || unpriced ? `${p.name}: ${soldOut ? "Stock Out" : data.labels.priceOnRequest}` : `Add ${p.name} to bag`}
              className="btn-dark min-h-11 shrink-0 px-6"
            >
              {soldOut ? "Stock Out" : unpriced ? data.labels.priceOnRequest : data.labels.addButton || "Add to bag"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
