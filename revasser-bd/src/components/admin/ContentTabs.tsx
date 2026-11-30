import Link from "next/link";

/** Switches between the two halves of Website Content. */
export function ContentTabs({ current }: { current: "home" | "policies" }) {
  const tab = (id: "home" | "policies", href: string, name: string) => (
    <Link href={href} aria-current={current === id ? "page" : undefined} className={`flex min-h-11 items-center border px-4 text-sm ${current === id ? "border-[#2271b1] bg-[#2271b1] text-white" : "border-[#c3c4c7] bg-white text-[#2271b1]"}`}>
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
