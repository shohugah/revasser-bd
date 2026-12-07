import fs from "fs";
import path from "path";
import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";
import { blockedFrom, ROBOTS_FILE } from "@/lib/seo-rules";

/** Extra addresses blocked in the admin (SEO). The rest of the site is always allowed. */
function extra() {
  try {
    return blockedFrom(JSON.parse(fs.readFileSync(path.join(process.cwd(), ROBOTS_FILE), "utf8")));
  } catch {
    return [];
  }
}

export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", ...extra()] }], sitemap: `${SITE}/sitemap.xml` };
}
