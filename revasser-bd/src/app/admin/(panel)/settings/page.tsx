import { requireAdmin } from "@/lib/admin";
import { readSettings } from "@/lib/admin-settings";
import { getContent } from "@/lib/content";
import { Problem } from "@/components/admin/Widgets";
import { TeamAccess } from "@/components/admin/TeamAccess";
import { SettingsForm } from "@/components/admin/SettingsForm";

export default async function SettingsPage() {
  await requireAdmin("owner");
  const result = await readSettings();
  // Text that mentions a price was typed by hand and does not follow the delivery fees.
  const typed = getContent().benefits.map((b) => b.text).filter((t) => t.includes("৳"));
  return (
    <>
      <h1 className="text-adm-title font-semibold">Settings</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">Delivery, payment and contact details. A saved change shows on the shop in about 2 minutes.</p>
      {"problem" in result ? <Problem text={result.problem} /> : <SettingsForm start={result.settings} typed={typed} />}
      <TeamAccess />
    </>
  );
}
