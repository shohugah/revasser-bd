import { requireAdmin } from "@/lib/admin";
import { adminSheetReady, readAdminSheet } from "@/lib/admin-sheet";
import { emailList } from "@/lib/roles";
import type { Member } from "@/lib/team";
import { Problem } from "@/components/admin/Widgets";
import { TeamEditor } from "@/components/admin/TeamEditor";
import { title } from "@/components/admin/ui";

async function read(): Promise<{ team: Member[] } | { problem: string }> {
  if (!adminSheetReady()) return { problem: "The admin connection to your sheet is not set up yet." };
  try {
    return { team: (await readAdminSheet<{ team: Member[] }>("admin_team")).team };
  } catch (err) {
    if (err instanceof Error && err.message === "unknown action") return { problem: "Your Google Apps Script is an older version. Paste the new Code.gs and deploy a new version." };
    console.error("Team not read:", err);
    return { problem: "Could not read your Google Sheet just now. Reload the page in a minute." };
  }
}

export default async function TeamPage() {
  await requireAdmin("owner");
  const result = await read();
  const old = [...new Set([...emailList(process.env.ADMIN_STAFF_EMAILS), ...emailList(process.env.ADMIN_EDITOR_EMAILS)])];
  return (
    <>
      <h1 className={title}>Team access</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">Only you, the owner, can see this page. Add a worker by their Google email and tick what they may open. They sign in at revasserbd.shop/admin with that Google account. Settings, coupons, sales totals, activity and this page always stay yours.</p>
      {"problem" in result ? <Problem text={result.problem} /> : <TeamEditor start={result.team} old={old.filter((e) => !result.team.some((m) => m.email === e))} />}
    </>
  );
}
