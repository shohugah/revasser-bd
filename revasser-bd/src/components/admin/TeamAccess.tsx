import Link from "next/link";
import { emailList, ROLE_NAMES } from "@/lib/roles";
import { card, heading } from "./ui";

// Server only, shown on the owner's Settings screen. Changing who gets in stays in Vercel.
const ROWS: { role: keyof typeof ROLE_NAMES; setting: string; may: string }[] = [
  { role: "owner", setting: "ADMIN_EMAILS", may: "Everything." },
  { role: "staff", setting: "ADMIN_STAFF_EMAILS", may: "Orders and customers, and can look at stock. No sales totals, prices or settings." },
  { role: "editor", setting: "ADMIN_EDITOR_EMAILS", may: "Products, prices, stock, website words, photos, reviews and SEO. No orders, customers, coupons or settings; cannot delete a product." },
];

export function TeamAccess() {
  const values: Record<keyof typeof ROLE_NAMES, string | undefined> = { owner: process.env.ADMIN_EMAILS, staff: process.env.ADMIN_STAFF_EMAILS, editor: process.env.ADMIN_EDITOR_EMAILS };
  return (
    <div className={`mt-6 max-w-2xl p-4 sm:p-5 ${card}`}>
      <h2 className={heading}>Who can sign in</h2>
      {ROWS.map(({ role, setting, may }) => {
        const emails = emailList(values[role]);
        return (
          <div key={role} className="mt-3 border-t border-adm-line pt-3 text-sm">
            <p className="font-semibold">{ROLE_NAMES[role]}</p>
            <p className="text-adm-muted">{may}</p>
            <p className="mt-1 break-all">{emails.length ? emails.join(", ") : "Nobody yet"}</p>
            <p className="mt-1 text-xs text-adm-muted">Vercel setting: {setting}</p>
          </div>
        );
      })}
      <p className="mt-3 border-t border-adm-line pt-3 text-sm text-adm-muted">
        To add workers and choose what they can open, use <Link href="/admin/team" className="text-adm-brand underline">Team access</Link>. The owner list stays in Vercel so nobody can change it from here.
      </p>
    </div>
  );
}
