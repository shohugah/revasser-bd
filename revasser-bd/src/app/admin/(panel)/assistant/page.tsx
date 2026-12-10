import { requireAdmin } from "@/lib/admin";
import { aiReady } from "@/lib/gemini";
import { Assistant } from "@/components/admin/Assistant";
import { Problem } from "@/components/admin/Widgets";
import { title } from "@/components/admin/ui";

export default async function AssistantPage() {
  await requireAdmin("owner");
  return (
    <>
      <h1 className={title}>AI Assistant</h1>
      <p className="mt-1 max-w-2xl text-sm text-adm-muted">Type what you want. It can change prices, stock, product descriptions, home page text and Google text, and answer questions about sales and stock. Nothing changes until you press Approve. Your product, stock and sales totals are sent to Google’s AI; customer names, phones and addresses are not.</p>
      {aiReady() ? <Assistant /> : <Problem text="The AI is not switched on yet. Add GEMINI_API_KEY in Vercel, then deploy again." />}
    </>
  );
}
