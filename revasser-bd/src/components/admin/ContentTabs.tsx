import Link from "next/link";
import { chip } from "@/components/admin/ui";

/** Switches between the two halves of Website Content. */
export function ContentTabs({ current }: { current: "home" | "policies" }) {
  const tab = (id: "home" | "policies", href: string, name: string) => (
    <Link href={href} aria-current={current === id ? "page" : undefined} className={chip(current === id)}>
      {name}
    </Link>
  );
  return (
    <nav aria-label="Website Content" className="mt-3 flex gap-2">
      {tab("home", "/admin/content", "Home page")}
      {tab("policies", "/admin/content/policies", "Policy pages")}
    </nav>
  );
}
