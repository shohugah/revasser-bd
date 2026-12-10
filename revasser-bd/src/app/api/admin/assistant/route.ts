import { NextRequest, NextResponse } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { can } from "@/lib/roles";
import { runCommand } from "@/lib/assistant";
import { MAX_COMMAND, type Turn } from "@/lib/assistant-types";
import { aiProblem, aiReady } from "@/lib/gemini";
import { originHost } from "@/lib/limits";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

// This route only reads and suggests. Approved changes are saved by the normal save routes.
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || originHost(origin) !== req.headers.get("host")) return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (!can(admin.roles, "owner")) return fail("Only the owner can use the assistant.", 403);
  if (!aiReady()) return fail("The AI is not switched on yet. Add GEMINI_API_KEY in Vercel, then deploy again.", 503);
  if (tooMany(`admin-assistant:${admin.email}`, 20)) return fail("Too many commands at once. Please wait a few minutes.", 429);

  let command = "";
  let history: Turn[] = [];
  try {
    const raw = await req.text();
    if (raw.length > 12_000) throw new Error("size");
    const body = JSON.parse(raw);
    command = typeof body.command === "string" ? body.command.trim() : "";
    history = (Array.isArray(body.history) ? body.history : []).slice(-3).filter((t: Turn) => typeof t?.command === "string" && typeof t?.answer === "string").map((t: Turn) => ({ command: t.command.slice(0, MAX_COMMAND), answer: t.answer.slice(0, 800) }));
  } catch {
    return fail("Please reload the page and try again.", 400);
  }
  if (!command || command.length > MAX_COMMAND) return fail(`Type a command of up to ${MAX_COMMAND} characters.`, 400);

  try {
    return NextResponse.json(await runCommand(command, history));
  } catch (err) {
    console.error("Assistant did not answer:", err instanceof Error ? err.message : "");
    return fail(aiProblem(err) || "The AI is busy and did not answer. Wait a minute and send it again.", 502);
  }
}
