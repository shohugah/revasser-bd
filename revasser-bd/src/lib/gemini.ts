import "server-only";
import { LOCAL_TEST_MODE } from "./local-test";

// One place that talks to Google's AI. It only writes text: it has no way to change the shop.

const KEY = process.env.GEMINI_API_KEY?.trim() ?? "";
// The newest models are often too busy on the free level, so earlier and lighter ones stand in.
const MODELS = [...new Set([process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.5-flash-lite"])];
const ENDPOINT = (LOCAL_TEST_MODE && process.env.GEMINI_API_URL) || "https://generativelanguage.googleapis.com/v1beta/interactions";
export const aiReady = () => KEY.length >= 20;

const CLAIMS = /free (delivery|shipping)|discount|\boff\b|guarantee|warranty|authentic|original|genuine|100%|\bbest\b|cheapest|\bno\.? ?1\b|solid gold|sterling|18k|24k|diamond|ছাড়|ফ্রি|গ্যারান্টি|আসল/gi;
// Bangla digits count the same as English ones.
const plain = (s: string) => s.toLowerCase().replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
const numbersIn = (s: string) => s.match(/\d+/g) ?? [];
const whole = (word: string) => new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\p{N}])`, "u");

/** True when the AI's words hold a number or a sales claim that the source never said, or a link. */
export function unbacked(text: string, source: string) {
  const words = plain(text);
  const from = plain(source);
  if (/https?:|www\.|[<>]/.test(words)) return true;
  const known = new Set(numbersIn(from));
  if (numbersIn(words).some((n) => !known.has(n))) return true;
  return (words.match(CLAIMS) ?? []).some((c) => !whole(c).test(from));
}

function send(model: string, input: string, schema: object, ms: number) {
  return fetch(ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": KEY, "Api-Revision": "2026-05-20" },
    body: JSON.stringify({ model, input, store: false, response_format: { type: "text", mime_type: "application/json", schema } }),
    cache: "no-store",
    signal: AbortSignal.timeout(ms),
  });
}

/** Asks for an answer in the given shape. All tries together stay inside `total` milliseconds. */
export async function askGemini(input: string, schema: object, total = 50_000): Promise<unknown> {
  const end = Date.now() + total;
  let res: Response | undefined;
  for (const [i, model] of MODELS.entries()) {
    const last = i === MODELS.length - 1;
    try {
      // A slow answer must leave time for the next one.
      const left = Math.max(1_000, end - Date.now());
      res = await send(model, input, schema, last ? left : Math.min(left, Math.round(total * 0.4)));
    } catch (err) {
      if (last) throw err;
      continue;
    }
    // Busy, over its limit or gone: try the next one. A refused key would be refused again.
    if (res.ok || ![404, 429, 500, 502, 503, 504].includes(res.status)) break;
  }
  if (!res) throw new Error("ai none");
  // Google's message may help in the logs; the key is never part of it.
  if (!res.ok) throw new Error(`ai ${res.status} ${(await res.text()).slice(0, 200)}`);
  const body = (await res.json()) as { steps?: { type?: string; content?: { type?: string; text?: string }[] }[] };
  const text = (body.steps ?? []).filter((s) => s.type === "model_output").flatMap((s) => s.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  return JSON.parse(text.replace(/^```(json)?|```$/g, "").trim());
}

/** A failed request in words the owner can act on. */
export function aiProblem(err: unknown) {
  const message = err instanceof Error ? err.message : "";
  if (/^ai (401|403)|API key/i.test(message)) return "Google refused the AI key. Check GEMINI_API_KEY in Vercel, then deploy again.";
  if (/^ai 429/.test(message)) return "Today's free AI limit is used up. Try again tomorrow.";
  return "";
}
