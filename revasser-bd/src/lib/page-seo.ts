import "server-only";
import fs from "fs";
import path from "path";
import { cache } from "react";
import { PAGE_SEO_FILE, pageSeoFrom, type PageSeoMap } from "./seo-pages";

/** The custom titles and descriptions that were deployed with the shop. Missing or damaged: none. */
export const getPageSeo = cache((): PageSeoMap => {
  try {
    const file = path.join(process.cwd(), PAGE_SEO_FILE);
    return fs.existsSync(file) ? pageSeoFrom(JSON.parse(fs.readFileSync(file, "utf8"))) : {};
  } catch {
    return {};
  }
});
