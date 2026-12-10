import Link from "next/link";
import { requireAdmin } from "@/lib/admin";
import { readSettings } from "@/lib/admin-settings";
import { gaId } from "@/lib/ga";
import { aiReady } from "@/lib/seo-ai";
import { googleSetup } from "@/lib/google";
import { EXTENSIONS } from "@/lib/extensions";
import { badge, card, heading, secondary, title, tone } from "@/components/admin/ui";

type State = { label: string; tone: string };
const on: State = { label: "On", tone: tone.ok };
const off: State = { label: "Off", tone: tone.plain };
const built: State = { label: "Built in", tone: tone.info };
const soon: State = { label: "Not built yet", tone: tone.plain };

export default async function Extensions() {
  await requireAdmin("owner");
  const google = googleSetup();
  const read = await readSettings();
  const settings = "settings" in read ? read.settings : null;
  const unknown: State = { label: "Could not read", tone: tone.warn };
  const state = (id: string): State => {
    if (id === "visitors") return gaId() && google.property && google.robot ? on : off;
    if (id === "search") return google.robot ? on : off;
    if (id === "ai" || id === "assistant") return aiReady() ? on : off;
    if (id === "cod") return !settings ? unknown : settings.cod ? on : off;
    if (id === "bkash") return !settings ? unknown : settings.bkash ? on : off;
    if (id === "nagad") return !settings ? unknown : settings.nagad ? on : off;
    return built;
  };
  return (
    <>
      <h1 className={title}>Extensions</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">The add-ons of your shop and whether each is on. They are built for your shop and published with it. For safety, nothing is installed from outside, because outside code could read your orders and customers. Want a new add-on? Ask for it and it is built and tested first.</p>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {EXTENSIONS.map((e) => {
          const s = e.soon ? soon : state(e.id);
          return (
            <li key={e.id} className={`${card} flex flex-col gap-2 p-4`}>
              <div className="flex items-start gap-2">
                <h2 className={`${heading} min-w-0 flex-1`}>{e.name}</h2>
                <span className={`${badge} ${s.tone} shrink-0`}>{s.label}</span>
              </div>
              <p className="flex-1 text-sm text-adm-muted">{e.about}</p>
              {e.href && <Link href={e.href} prefetch={false} className={`${secondary} self-start`}>{e.manage ?? "Open"}</Link>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
