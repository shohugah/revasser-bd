import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/admin";
import { readPolicy } from "@/lib/admin-policies";
import { getContent } from "@/lib/content";
import { taka } from "@/lib/format";
import { isPolicy, POLICIES } from "@/lib/policy-edit";
import { Problem } from "@/components/admin/Widgets";
import { ContentTabs } from "@/components/admin/ContentTabs";
import { PolicyForm } from "@/components/admin/PolicyForm";

export default async function Policies({ searchParams }: { searchParams: Promise<{ page?: string | string[] }> }) {
  await requireAdmin("website");
  const wanted = (await searchParams).page ?? POLICIES[0].id;
  if (!isPolicy(wanted)) notFound();
  const result = await readPolicy(wanted);
  const { checkout, footer } = getContent();
  // What the website puts in place of each {code} today.
  const filled: Record<string, string> = {
    insideFee: checkout.insideFee.toLocaleString("en-US"),
    outsideFee: checkout.outsideFee.toLocaleString("en-US"),
    payments: checkout.cod
      ? ["Cash on Delivery", checkout.payNumber && checkout.bkash && "bKash", checkout.payNumber && checkout.nagad && "Nagad"].filter(Boolean).join(", ")
      : "Online ordering is paused",
    email: footer.supportEmail,
  };
  const fees = `${taka(checkout.insideFee)} and ${taka(checkout.outsideFee)}`;
  return (
    <>
      <h1 className="text-adm-title font-semibold">Website Content</h1>
      <ContentTabs current="policies" />
      <p className="mt-3 max-w-2xl text-sm text-adm-muted">The words on your information pages. A saved change shows on the shop in about 2–3 minutes.</p>
      {"problem" in result ? (
        <Problem text={result.problem} />
      ) : (
        <PolicyForm key={`${wanted}-${result.sha}`} id={wanted} places={POLICIES} start={result.page} filled={filled} fees={fees} />
      )}
    </>
  );
}
