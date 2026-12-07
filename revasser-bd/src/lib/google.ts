import "server-only";
import crypto from "crypto";
import { unstable_cache } from "next/cache";
import { LOCAL_TEST_MODE } from "./local-test";
import { SITE } from "./seo";

// Reads visitor numbers (Google Analytics) and search results (Search Console) with a Google
// "service account" that can only read. Its key stays on the server and is never shown or logged.

const asked = process.env.GOOGLE_API_URL ?? "";
const TEST = LOCAL_TEST_MODE && asked.startsWith("http://127.0.0.1:") ? asked : undefined;
const TOKEN_URL = TEST ? `${TEST}/token` : "https://oauth2.googleapis.com/token";
const DATA_URL = TEST ?? "https://analyticsdata.googleapis.com";
const SEARCH_URL = TEST ?? "https://www.googleapis.com";
const SCOPES = "https://www.googleapis.com/auth/analytics.readonly https://www.googleapis.com/auth/webmasters.readonly";

type Key = { client_email: string; private_key: string };

function serviceKey(): Key | null {
  try {
    const k = JSON.parse(process.env.GOOGLE_SERVICE_KEY ?? "");
    return typeof k.client_email === "string" && typeof k.private_key === "string" ? k : null;
  } catch {
    return null;
  }
}
const propertyId = () => (process.env.GA_PROPERTY_ID ?? "").trim().replace(/^properties\//, "");

export function googleSetup() {
  const key = serviceKey();
  return {
    robot: key?.client_email ?? "",
    keyBroken: !key && !!process.env.GOOGLE_SERVICE_KEY?.trim(),
    property: /^\d{5,15}$/.test(propertyId()),
  };
}

class GoogleError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call<T>(url: string, init: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(10_000) });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new GoogleError(res.status, String(body?.error?.message ?? body?.error ?? "no message").slice(0, 300));
  return body as T;
}

async function accessToken(key: Key) {
  const part = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${part({ alg: "RS256", typ: "JWT" })}.${part({ iss: key.client_email, scope: SCOPES, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 })}`;
  const jwt = `${unsigned}.${crypto.sign("RSA-SHA256", Buffer.from(unsigned), key.private_key).toString("base64url")}`;
  const body = new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: jwt });
  return (await call<{ access_token: string }>(TOKEN_URL, { method: "POST", body })).access_token;
}

const post = <T>(url: string, token: string, data: object) =>
  call<T>(url, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(data) });

/** Whole days ending yesterday, as YYYY-MM-DD. */
function period(days: number, endDaysAgo: number) {
  const day = (ago: number) => new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10);
  return { startDate: day(days + endDaysAgo - 1), endDate: day(endDaysAgo) };
}

export type Count = { label: string; value: number; extra?: string };
export type Visitors = { people: number; visits: number; views: number; pages: Count[]; sources: Count[] };
export type Search = { clicks: number; shown: number; rate: number; position: number; queries: Count[]; pages: Count[] };

type GaReport = { rows?: { dimensionValues?: { value: string }[]; metricValues: { value: string }[] }[] };

async function visitors(token: string, days: number): Promise<Visitors> {
  const run = (data: object) => post<GaReport>(`${DATA_URL}/v1beta/properties/${propertyId()}:runReport`, token, { dateRanges: [period(days, 1)], ...data });
  const top = (dimension: string, metric: string) =>
    run({ dimensions: [{ name: dimension }], metrics: [{ name: metric }], orderBys: [{ metric: { metricName: metric }, desc: true }], limit: 10 }).then((r) =>
      (r.rows ?? []).map((x) => ({ label: x.dimensionValues?.[0]?.value || "(not set)", value: Number(x.metricValues[0].value) || 0 })),
    );
  const [total, pages, sources] = await Promise.all([
    run({ metrics: [{ name: "activeUsers" }, { name: "sessions" }, { name: "screenPageViews" }] }),
    top("pagePath", "screenPageViews"),
    top("sessionDefaultChannelGroup", "sessions"),
  ]);
  const n = (i: number) => Number(total.rows?.[0]?.metricValues[i]?.value) || 0;
  return { people: n(0), visits: n(1), views: n(2), pages, sources };
}

type SearchRows = { rows?: { keys?: string[]; clicks: number; impressions: number; ctr: number; position: number }[] };

async function search(token: string, days: number): Promise<Search | null> {
  const auth = { headers: { authorization: `Bearer ${token}` } };
  const { siteEntry = [] } = await call<{ siteEntry?: { siteUrl: string; permissionLevel: string }[] }>(`${SEARCH_URL}/webmasters/v3/sites`, auth);
  const host = new URL(SITE).hostname;
  const wanted = [`sc-domain:${host.replace(/^www\./, "")}`, `${SITE}/`, `https://${host.replace(/^www\./, "")}/`];
  const site = wanted.find((w) => siteEntry.some((s) => s.siteUrl === w && s.permissionLevel !== "siteUnverifiedUser"));
  if (!site) return null;
  // Search Console is about three days behind.
  const run = (data: object) => post<SearchRows>(`${SEARCH_URL}/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, token, { ...period(days, 3), ...data });
  const top = (dimension: string) =>
    run({ dimensions: [dimension], rowLimit: 10 }).then((r) =>
      (r.rows ?? []).map((x) => ({
        label: (x.keys?.[0] ?? "").replace(/^https:\/\/(www\.)?revasserbd\.shop/, "") || "/",
        value: x.clicks,
        extra: `shown ${x.impressions}, place ${x.position.toFixed(1)}`,
      })),
    );
  const [total, queries, pages] = await Promise.all([run({}), top("query"), top("page")]);
  const t = total.rows?.[0];
  return { clicks: t?.clicks ?? 0, shown: t?.impressions ?? 0, rate: t?.ctr ?? 0, position: t?.position ?? 0, queries, pages };
}

// Errors are thrown out of the cache so a failure is never remembered.
const cached = unstable_cache(
  async (what: "visitors" | "search", days: number, _who: string) => {
    const token = await accessToken(serviceKey()!);
    return { data: what === "visitors" ? await visitors(token, days) : await search(token, days), readAt: Date.now() };
  },
  ["google-numbers"],
  { revalidate: LOCAL_TEST_MODE ? 1 : 3600 },
);

export type Read<T> = { data: T; readAt: number } | { problem: string } | { off: true };

async function read<T>(what: "visitors" | "search", days: number): Promise<Read<T>> {
  const key = serviceKey();
  if (!key || (what === "visitors" && !googleSetup().property)) return { off: true };
  const name = what === "visitors" ? "Google Analytics" : "Search Console";
  try {
    const result = await cached(what, days, `${key.client_email}:${what === "visitors" ? propertyId() : ""}`);
    if (!result.data) return { problem: `Search Console has no property for this website that ${key.client_email} may see. Add that address as a user there.` };
    return result as { data: T; readAt: number };
  } catch (err) {
    const status = (err as { status?: number }).status;
    console.error(`${name} not read:`, err instanceof Error ? err.message : "unknown error");
    if (status === 403) return { problem: `${name} refused access. Add ${key.client_email} as a viewer there, and check that its API is switched on in Google Cloud.` };
    if (status === 400 || status === 401) return { problem: `${name} did not accept the settings. Check GOOGLE_SERVICE_KEY and GA_PROPERTY_ID in Vercel.` };
    return { problem: `${name} could not be reached just now. Please try again later.` };
  }
}

export const readVisitors = (days: number) => read<Visitors>("visitors", days);
export const readSearch = (days: number) => read<Search>("search", days);
