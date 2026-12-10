// One suggested change. Approving it sends `body` to `url`, the same save used by the normal screens.
export interface Proposal {
  key: string;
  title: string;
  lines: { label: string; before: string; after: string }[];
  url: "/api/admin/products" | "/api/admin/catalog" | "/api/admin/content" | "/api/admin/seo-pages";
  body: object;
  done: string;
}
export interface Reply { answer: string; proposals: Proposal[]; refused: string[] }
export type Turn = { command: string; answer: string };
export const MAX_COMMAND = 600;
