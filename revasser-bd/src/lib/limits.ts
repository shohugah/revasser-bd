import "server-only";

// Slows down repeated requests from one visitor. Memory is per server instance, so this is a
// brake, not a wall; the order sheet keeps the firm limits. Public routes have their own list, so
// a flood of strangers can never reset the admin limits in admin.ts.
const hits = new Map<string, { count: number; reset: number }>();

export function publicTooMany(id: string, limit: number, windowMs = 10 * 60_000) {
  const now = Date.now();
  if (hits.size > 5000) {
    for (const [key, h] of hits) if (h.reset < now) hits.delete(key);
    // Still full of live entries: forget the oldest ones, never everything at once.
    for (const key of hits.keys()) {
      if (hits.size <= 4000) break;
      hits.delete(key);
    }
  }
  const h = hits.get(id);
  if (!h || h.reset < now) {
    hits.set(id, { count: 1, reset: now + windowMs });
    return false;
  }
  return ++h.count > limit;
}

/** The visitor's address as Vercel reports it. */
export const visitorId = (req: Request) => req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";

/** Browsers always send where a request came from. A different website is refused; a missing value is allowed. */
/** The host named in an Origin header, or "" when the header is missing or not a valid address. */
export function originHost(origin: string | null) {
  if (!origin) return "";
  try {
    return new URL(origin).host;
  } catch {
    return "";
  }
}

export function fromOtherSite(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host !== req.headers.get("host");
  } catch {
    return true;
  }
}
