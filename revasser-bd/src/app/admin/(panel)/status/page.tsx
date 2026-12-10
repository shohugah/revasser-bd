import { requireAdmin } from "@/lib/admin";
import { emailList } from "@/lib/roles";
import { listOrders } from "@/lib/admin-orders";
import { ordersReady } from "@/lib/orders";
import { gaId } from "@/lib/ga";
import { aiReady } from "@/lib/seo-ai";
import { googleSetup } from "@/lib/google";
import { badge, card, heading, title, tone } from "@/components/admin/ui";

type Row = { name: string; state: "ok" | "off" | "bad"; text: string };
const LABEL = { ok: "Working", off: "Not set", bad: "Problem" } as const;
const TONE = { ok: tone.ok, off: tone.plain, bad: tone.bad } as const;
const long = (name: string, min = 32) => (process.env[name]?.trim().length ?? 0) >= min;
const count = (name: string) => emailList(process.env[name]).length;

// Only Working / Not set is shown for each setting. No value, key or password is ever printed here.
export default async function Status() {
  await requireAdmin("owner");
  const orders = ordersReady() && long("ADMIN_SHEET_SECRET") ? await listOrders() : null;
  const google = googleSetup();
  const groups: { name: string; rows: Row[] }[] = [
    {
      name: "Orders and your Google Sheet",
      rows: [
        { name: "Order sheet connection", state: ordersReady() ? "ok" : "off", text: ordersReady() ? "The shop can send orders to your sheet." : "Add ORDERS_SCRIPT_URL and ORDERS_SECRET in Vercel." },
        { name: "Admin access to the sheet", state: !long("ADMIN_SHEET_SECRET") ? "off" : !orders ? "off" : "problem" in orders ? "bad" : "ok", text: !long("ADMIN_SHEET_SECRET") ? "Add ADMIN_SHEET_SECRET in Vercel." : orders && "problem" in orders ? orders.problem : `The sheet answered just now (${orders && "orders" in orders ? orders.orders.length : 0} orders).` },
      ],
    },
    {
      name: "Sign-in and team",
      rows: [
        { name: "Admin sign-in", state: long("ADMIN_SESSION_SECRET") && count("ADMIN_EMAILS") ? "ok" : "off", text: long("ADMIN_SESSION_SECRET") && count("ADMIN_EMAILS") ? `${count("ADMIN_EMAILS")} owner email${count("ADMIN_EMAILS") === 1 ? "" : "s"} allowed.` : "Needs ADMIN_SESSION_SECRET and ADMIN_EMAILS in Vercel." },
        { name: "Order staff and shop editors", state: count("ADMIN_STAFF_EMAILS") + count("ADMIN_EDITOR_EMAILS") ? "ok" : "off", text: `${count("ADMIN_STAFF_EMAILS")} order staff, ${count("ADMIN_EDITOR_EMAILS")} shop editors. Optional.` },
      ],
    },
    {
      name: "Saving changes to the website",
      rows: [{ name: "Website saving (GitHub)", state: process.env.GITHUB_TOKEN?.trim() ? "ok" : "off", text: process.env.GITHUB_TOKEN?.trim() ? "Products, content and settings can be saved from here." : "Add GITHUB_TOKEN in Vercel to save from the admin." }],
    },
    {
      name: "AI helper",
      rows: [{ name: "AI key (Google Gemini)", state: aiReady() ? "ok" : "off", text: aiReady() ? "Saved. The SEO AI helper is on." : "Optional. Add GEMINI_API_KEY in Vercel." }],
    },
    {
      name: "Google numbers",
      rows: [
        { name: "Visitor tag", state: gaId() ? "ok" : "off", text: gaId() ? "The tag is on the live shop." : "Add GA_MEASUREMENT_ID in Vercel." },
        { name: "Read-only Google key", state: google.robot ? "ok" : google.keyBroken ? "bad" : "off", text: google.robot ? "Saved and readable." : google.keyBroken ? "Saved but cannot be read. Paste the whole file again." : "Add GOOGLE_SERVICE_KEY in Vercel." },
        { name: "Analytics property number", state: google.property ? "ok" : "off", text: google.property ? "Set." : "Add GA_PROPERTY_ID in Vercel." },
      ],
    },
  ];
  const all = groups.flatMap((g) => g.rows);
  const bad = all.filter((r) => r.state === "bad").length;
  const off = all.filter((r) => r.state === "off").length;
  return (
    <>
      <h1 className={title}>Status</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">{bad ? `${bad} thing${bad === 1 ? "" : "s"} need${bad === 1 ? "s" : ""} attention.` : off ? `Everything that is set up is working. ${off} optional or missing setting${off === 1 ? "" : "s"} listed below.` : "Everything is connected and working."} Checked when you opened this page.</p>
      <div className="mt-4 grid max-w-3xl gap-4">
        {groups.map((g) => (
          <section key={g.name} className={card}>
            <h2 className={`${heading} border-b border-adm-line px-4 py-3`}>{g.name}</h2>
            <ul className="divide-y divide-adm-line">
              {g.rows.map((r) => (
                <li key={r.name} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-3">
                  <span className={`${badge} ${TONE[r.state]} w-20 text-center`}>{LABEL[r.state]}</span>
                  <div className="min-w-0 flex-1 basis-60">
                    <p className="font-medium">{r.name}</p>
                    <p className="break-words text-sm text-adm-muted">{r.text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
