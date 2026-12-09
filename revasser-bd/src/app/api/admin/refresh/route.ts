import { NextRequest, NextResponse } from "next/server";
import { currentAdmin, tooMany } from "@/lib/admin";
import { forgetAdminSheet } from "@/lib/admin-sheet";
import { originHost } from "@/lib/limits";

export const dynamic = "force-dynamic";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The Refresh button: the next admin screen reads the sheet again. */
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (!origin || originHost(origin) !== req.headers.get("host")) return fail("Not allowed.", 403);
  const admin = await currentAdmin();
  if (!admin) return fail("Please sign in again.", 401);
  if (tooMany(`admin-refresh:${admin.email}`, 60)) return fail("Too many refreshes at once. Please wait a few minutes.", 429);
  forgetAdminSheet();
  return NextResponse.json({ ok: true });
}
