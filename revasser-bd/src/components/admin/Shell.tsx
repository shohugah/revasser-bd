"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, LogOut, Menu, MoreHorizontal, X } from "lucide-react";
import { SECTIONS } from "./sections";
import { Pending } from "./Pending";
import { Loading } from "./Loading";

// The menu in three short groups. Any section not named here still shows, in the last group.
const GROUPS = [
  { name: "Daily", slugs: ["", "orders", "products", "customers"] },
  { name: "Grow", slugs: ["coupons", "reviews", "analytics"] },
  { name: "Website", slugs: ["content", "seo", "activity", "settings"] },
];
const grouped = GROUPS.map((g, i) => ({
  name: g.name,
  items: [
    ...g.slugs.flatMap((slug) => SECTIONS.filter((s) => s.slug === slug)),
    ...(i === GROUPS.length - 1 ? SECTIONS.filter((s) => !GROUPS.some((x) => x.slugs.includes(s.slug))) : []),
  ],
}));
const SHORTCUTS = ["", "orders", "products"].flatMap((slug) => SECTIONS.filter((s) => s.slug === slug));
const hrefOf = (slug: string) => (slug ? `/admin/${slug}` : "/admin");

export function AdminShell({ email, children }: { email: string; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // The menu item that was just clicked, until its screen arrives.
  const [going, setGoing] = useState("");
  const menu = useRef<HTMLElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setOpen(false);
    setGoing("");
  }, [path]);

  // The phone menu takes the focus when it opens, and Escape closes it.
  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>("a")?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      menuButton.current?.focus();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [open]);

  function go(e: React.MouseEvent, href: string) {
    // A click that opens a new tab leaves this screen as it is.
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    setOpen(false);
    setGoing(href === path ? "" : href);
  }

  async function signOut() {
    await fetch("/api/admin/session", { method: "DELETE" });
    // A full load clears any admin page kept in the browser's memory.
    window.location.assign("/admin/login");
  }

  const isActive = (slug: string) => path === hrefOf(slug) || (!!slug && path.startsWith(`${hrefOf(slug)}/`));

  return (
    <div className="min-h-screen bg-adm-bg text-adm-text print:bg-white">
      <header className="on-dark print:hidden fixed inset-x-0 top-0 z-30 flex h-14 items-center gap-3 bg-adm-side px-2 text-sm text-white sm:px-4">
        <button ref={menuButton} className="flex h-11 w-11 items-center justify-center rounded-ctl md:hidden" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        <span className="whitespace-nowrap text-base font-semibold">Revasser Admin</span>
        <a href="/" target="_blank" rel="noopener noreferrer" aria-label="View shop" className="flex min-h-11 items-center gap-1.5 rounded-ctl px-2 text-adm-side-text hover:text-white">
          <ExternalLink className="h-4 w-4" /><span className="hidden sm:inline">View shop</span>
        </a>
        <span className="ml-auto hidden min-w-0 truncate text-adm-side-text sm:inline">{email}</span>
        <button onClick={signOut} className="ml-auto flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-ctl px-2 hover:bg-white/10 sm:ml-0"><LogOut className="h-4 w-4" />Sign out</button>
      </header>
      {open && <button aria-hidden="true" tabIndex={-1} className="fixed inset-0 top-14 z-30 bg-black/50 md:hidden" onClick={() => setOpen(false)} />}
      <nav ref={menu} aria-label="Admin" className={`on-dark print:hidden fixed bottom-0 left-0 top-14 z-40 w-[17.5rem] overflow-y-auto overscroll-contain bg-adm-side px-3 pb-6 text-sm text-adm-side-text md:visible md:z-20 md:w-56 md:translate-x-0 ${open ? "shadow-pop" : "invisible -translate-x-full"}`}>
        {grouped.map((group) => (
          <div key={group.name}>
            <p className="px-3 pb-1 pt-4 text-xs font-medium text-adm-side-text/80">{group.name}</p>
            {group.items.map(({ slug, name, icon: Icon }) => {
              const href = hrefOf(slug);
              const active = isActive(slug);
              return (
                <Link key={slug} href={href} prefetch={false} onClick={(e) => go(e, href)} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-ctl px-3 ${active ? "bg-white font-semibold text-adm-brand" : "hover:bg-white/10 hover:text-white"}`}>
                  <Icon className="h-5 w-5 shrink-0" strokeWidth={1.75} />
                  <span>{name}</span>
                  <Pending />
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <main className="px-4 pb-28 pt-[4.5rem] md:ml-56 md:pb-10 lg:px-8 print:m-0 print:p-0">
        <div className="mx-auto max-w-6xl">
          {going && <Loading />}
          <div hidden={!!going}>{children}</div>
        </div>
      </main>
      <nav aria-label="Shortcuts" className="print:hidden fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-adm-line bg-adm-surface pb-[env(safe-area-inset-bottom)] text-xs md:hidden">
        {SHORTCUTS.map(({ slug, name, icon: Icon }) => (
          <Link key={slug} href={hrefOf(slug)} prefetch={false} onClick={(e) => go(e, hrefOf(slug))} aria-label={`${name} shortcut`} aria-current={isActive(slug) ? "true" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 ${isActive(slug) ? "font-semibold text-adm-brand" : "text-adm-muted"}`}>
            <Icon className="h-5 w-5" strokeWidth={1.75} />
            <span>{name}</span>
          </Link>
        ))}
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-14 flex-col items-center justify-center gap-1 text-adm-muted">
          <MoreHorizontal className="h-5 w-5" strokeWidth={1.75} />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}
