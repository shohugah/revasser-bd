import fs from "fs";
import type { NextConfig } from "next";

// Redirects added in the admin (SEO). Checked again here, so a damaged or unsafe entry is skipped
// instead of breaking the shop.
function savedRedirects() {
  try {
    const list = JSON.parse(fs.readFileSync("content/redirects.json", "utf8"));
    const plain = (p: unknown): p is string => typeof p === "string" && p.length <= 200 && /^\/(?:[A-Za-z0-9_-]+(?:\/[A-Za-z0-9_-]+)*)?$/.test(p);
    const safe = (Array.isArray(list) ? list : []).filter((r) => r && plain(r.from) && plain(r.to) && r.from !== "/" && r.from !== r.to && !/^\/(admin|api|_next|brand|uploads)(\/|$)/.test(r.from));
    const sources = new Set(safe.map((r) => r.from));
    // A redirect that leads to another redirect could loop, so it is left out.
    return safe.filter((r) => !sources.has(r.to)).slice(0, 200).map((r) => ({ source: r.from, destination: r.to, permanent: r.permanent === true }));
  } catch {
    return [];
  }
}

const nextConfig: NextConfig = {
  images: {
    // The optimiser only ever handles our own files, so it cannot be used as an open proxy.
    localPatterns: [{ pathname: "/brand/**" }, { pathname: "/uploads/**" }],
    qualities: [72],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400,
  },
  poweredByHeader: false,
  // The sitemap reads /content when it refreshes on Vercel, so its bundle must ship those files.
  // Without this it finds no products, categories or policy pages and lists only the fixed pages.
  outputFileTracingIncludes: { "/sitemap.xml": ["./content/**/*"] },
  async redirects() {
    return [
      { source: "/category/trending-products", destination: "/shop/best-sellers", permanent: true },
      { source: "/category/:slug", destination: "/shop/:slug", permanent: true },
      ...savedRedirects(),
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          // No other site may frame the shop, change where its links point or receive its forms.
          { key: "Content-Security-Policy", value: "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; form-action 'self'" },
        ],
      },
      {
        // Uploaded photos. If a file here is ever opened on its own (for example an SVG added through
        // the website editor), the browser runs no script from it.
        source: "/uploads/:path*",
        headers: [{ key: "Content-Security-Policy", value: "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox" }],
      },
    ];
  },
};

export default nextConfig;
