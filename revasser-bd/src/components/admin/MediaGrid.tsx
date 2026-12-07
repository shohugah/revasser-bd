"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { card, chip, chips, search as searchBox, secondary } from "./ui";

type Photo = { src: string; uses: string[] };
const FILTERS = ["All", "On the shop", "Not shown"] as const;
const STEP = 48;
const matches = (p: Photo, f: (typeof FILTERS)[number]) => f === "All" || (f === "Not shown") === !p.uses.length;

export function MediaGrid({ photos }: { photos: Photo[] }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(STEP);
  const words = search.trim().toLowerCase();
  const shown = photos.filter((p) => matches(p, filter) && (!words || `${p.src} ${p.uses.join(" ")}`.toLowerCase().includes(words)));
  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className={chips}>
          {FILTERS.map((f) => (
            <button key={f} onClick={() => { setFilter(f); setLimit(STEP); }} aria-pressed={filter === f} className={chip(filter === f)}>
              {f} ({photos.filter((p) => matches(p, f)).length})
            </button>
          ))}
        </div>
        <input type="search" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(STEP); }} placeholder="Search photos" aria-label="Search photos" className={`${searchBox} sm:ml-auto sm:w-64`} />
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shown.slice(0, limit).map((p) => {
          const file = p.src.split("/").pop();
          return (
            <li key={p.src} className={`overflow-hidden ${card}`}>
              <img src={p.src} alt="" loading="lazy" className="aspect-square w-full bg-adm-subtle object-cover" />
              <div className="p-3 text-sm">
                <p className="break-words font-medium">{p.uses[0] ?? "Not shown on the shop"}</p>
                {p.uses.length > 1 && <p className="mt-1 break-words text-xs text-adm-muted">Also: {p.uses.slice(1).join("; ")}</p>}
                <p className="mt-1 break-all text-xs text-adm-muted">{file}</p>
                <a href={p.src} target="_blank" rel="noopener noreferrer" aria-label={`Open ${file}`} className={`mt-2 ${secondary}`}><ExternalLink className="h-4 w-4" />Open</a>
              </div>
            </li>
          );
        })}
      </ul>
      {!shown.length && <p className="mt-3 text-sm text-adm-muted">No photos match.</p>}
      {shown.length > limit && <button onClick={() => setLimit(limit + STEP)} className={`mt-3 ${secondary}`}>Show more</button>}
    </>
  );
}
