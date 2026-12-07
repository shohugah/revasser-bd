import { requireAdmin } from "@/lib/admin";
import { areasOf } from "@/lib/roles";
import { AdminShell } from "@/components/admin/Shell";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin("any");
  return <AdminShell email={admin.email} areas={areasOf(admin.roles)}>{children}</AdminShell>;
}
