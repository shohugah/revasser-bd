import "server-only";
import { LOCAL_TEST_MODE } from "./local-test";

// Cloudflare Turnstile: a free check that the order comes from a person's browser, not a script.
// Two Vercel settings turn it on: TURNSTILE_SITE_KEY (public, shown to the browser) and
// TURNSTILE_SECRET_KEY (private). With either missing, checkout works exactly as before.
const SITE_KEY = process.env.TURNSTILE_SITE_KEY?.trim() ?? "";
const SECRET_KEY = process.env.TURNSTILE_SECRET_KEY?.trim() ?? "";
// Tests on this computer point this at a stand-in. It is ignored on Vercel.
const VERIFY_URL = (LOCAL_TEST_MODE && process.env.TURNSTILE_VERIFY_URL) || "https://challenges.cloudflare.com/turnstile/v0/siteverify";

export const robotCheckOn = () => SITE_KEY.length > 0 && SECRET_KEY.length > 0;

/** The site key for the browser, or "" when the check is off. */
export const robotSiteKey = () => (robotCheckOn() ? SITE_KEY : "");

/**
 * Asks Cloudflare whether the browser passed. A missing or refused answer stops the order.
 * If Cloudflare itself cannot be reached, the order goes ahead (the sheet's own limits still
 * apply), so an outage at Cloudflare never stops real customers.
 */
export async function robotPassed(token: unknown, ip: string, host: string | null): Promise<boolean> {
  if (!robotCheckOn()) return true;
  if (typeof token !== "string" || token.length < 10 || token.length > 2048) return false;
  let answer: { success?: boolean; hostname?: string; "error-codes"?: string[] };
  try {
    const form = new URLSearchParams({ secret: SECRET_KEY, response: token });
    if (ip && ip !== "unknown") form.set("remoteip", ip);
    const res = await fetch(VERIFY_URL, { method: "POST", body: form, cache: "no-store", signal: AbortSignal.timeout(8_000) });
    if (!res.ok) throw new Error(`Turnstile answered ${res.status}`);
    answer = await res.json();
  } catch (err) {
    console.error("Robot check could not reach Cloudflare; order allowed:", err);
    return true;
  }
  if (answer.success !== true) {
    const codes = answer["error-codes"] ?? [];
    // A wrong or missing secret in Vercel is our mistake, not the shopper's: never block every order for it.
    if (codes.some((c) => /secret/.test(c))) {
      console.error("ROBOT CHECK MISCONFIGURED (check TURNSTILE_SECRET_KEY in Vercel); order allowed:", codes.join(","));
      return true;
    }
    console.warn("Robot check refused:", codes.join(",") || "no reason");
    return false;
  }
  // A pass earned on another website is not accepted. Cloudflare's published test keys (used on
  // previews) always answer "example.com", so that name is allowed only with a test key.
  const solvedOn = String(answer.hostname ?? "").toLowerCase();
  const here = String(host ?? "").toLowerCase().split(":")[0];
  const testKey = /^[123]x0{20,}/.test(SECRET_KEY);
  if (!(testKey && solvedOn === "example.com") && solvedOn !== here) {
    console.warn("Robot check passed on another website:", solvedOn);
    return false;
  }
  return true;
}
