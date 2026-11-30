// What can be changed on the home page, and the rules for it. Shared by the screen and the save route.
// Only the fields listed here can be written; everything else in each file is kept as it is.

export type Kind = "line" | "text" | "lines" | "photo" | "link" | "toggle";
export interface Field {
  /** Where the value sits in the file, for example "photos.0.description". */
  key: string;
  label: string;
  kind: Kind;
  max: number;
  /** A heading shown above this field. */
  group?: string;
  /** Which list entry the field belongs to, for example "Post 2". */
  where?: string;
  hint?: string;
}
export type Values = Record<string, string | boolean>;
type Data = Record<string, unknown>;

export const MAX_LINES = 5;
const line = (key: string, label: string, hint?: string, max = 120): Field => ({ key, label, kind: "line", max, hint });
const text = (key: string, label: string, hint?: string, max = 600): Field => ({ key, label, kind: "text", max, hint });
const photo = (key: string, label: string, hint?: string): Field => ({ key, label, kind: "photo", max: 300, hint });

const isObject = (v: unknown): v is Data => !!v && typeof v === "object" && !Array.isArray(v);
export const dig = (data: unknown, path: string) =>
  path.split(".").reduce<unknown>((v, k) => (v && typeof v === "object" && Object.hasOwn(v, k) ? (v as Data)[k] : undefined), data);

/** One set of fields for each entry already in a list. Entries are never added or removed here. */
function each(data: Data, list: string, title: string, fields: (at: string) => Field[]) {
  const items = Array.isArray(data[list]) ? (data[list] as unknown[]) : [];
  return items.flatMap((item, i) => (isObject(item) ? fields(`${list}.${i}`).map((f, n) => ({ ...f, where: `${title} ${i + 1}`, group: n ? undefined : `${title} ${i + 1}` })) : []));
}

const SECTION_NAMES: Record<string, string> = {
  Hero: "Main banner", Collections: "Collections", "New in": "New products", Campaign: "Campaign (I came, I saw…)",
  "Pre-order": "Pre-order", Categories: "Departments", "Best sellers": "Best sellers", "Extra blocks": "Extra blocks",
  Story: "Our story", Reviews: "Reviews", Social: "Social posts", Benefits: "Benefits strip", Join: "Join on WhatsApp",
};

export const AREAS: { id: string; name: string; file: string; note?: string; fields: (data: Data) => Field[] }[] = [
  {
    id: "top-bar", name: "Top bar messages", file: "content/header.json",
    fields: () => [{ key: "announcements", label: "Messages (one per line)", kind: "lines", max: 80, hint: `Up to ${MAX_LINES} short messages. Shown at the top of every page.` }],
  },
  {
    id: "sections", name: "Which sections show", file: "content/sections.json",
    note: "Untick a section to hide it from the home page. Nothing is deleted. A section with nothing to show stays hidden.",
    fields: (d) =>
      (Array.isArray(d.sections) ? d.sections : []).flatMap((s: unknown, i: number) => {
        if (!isObject(s) || typeof s.section !== "string") return [];
        return [{ key: `sections.${i}.show`, label: SECTION_NAMES[s.section] ?? s.section, kind: "toggle" as const, max: 0 }];
      }),
  },
  {
    id: "banner", name: "Main banner", file: "content/banner.json",
    fields: () => [
      line("tagline", "Small line above the heading"),
      line("titleStart", "Heading, first part", undefined, 40), line("titleHighlight", "Heading, slanted part", undefined, 40), line("titleEnd", "Heading, last part", undefined, 40),
      text("text", "Text under the heading", undefined, 300),
      line("primaryButton", "First button", "Empty hides the button.", 40), line("secondButton", "Second button", "Empty hides the button.", 40),
      photo("photo", "Photo for computers", "A wide photo."), photo("mobilePhoto", "Photo for phones", "A tall photo."),
      line("photoDescription", "What the photo shows", "Read aloud to people who cannot see it.", 160),
    ],
  },
  {
    id: "headings", name: "Section headings", file: "content/headings.json",
    fields: () => [
      line("collectionsTitle", "Collections heading"), line("collectionsText", "Collections small text", undefined, 200),
      line("newTitle", "New products heading"), line("newText", "New products small text", undefined, 200),
      line("bestTitle", "Best sellers heading"), line("bestText", "Best sellers small text", undefined, 200),
      line("categoriesTitle", "Departments heading"), line("categoriesText", "Departments small text", undefined, 200),
      line("reviewsTitle", "Reviews heading"),
    ],
  },
  {
    id: "campaign", name: "Campaign", file: "content/campaign.json",
    fields: (d) => [
      line("line1", "Big line 1", undefined, 30), line("line2", "Big line 2", undefined, 30), line("line3", "Big line 3", undefined, 30),
      text("text", "Text", undefined, 300), line("button", "Button", "Empty hides the button.", 40),
      ...each(d, "photos", "Photo", (at) => [photo(`${at}.photo`, "Picture", "A tall photo."), line(`${at}.description`, "What it shows", undefined, 160)]),
    ],
  },
  {
    id: "pre-order", name: "Pre-order", file: "content/preorder.json", note: "This text and these photos also appear on the Pre-order page.",
    fields: (d) => [
      line("eyebrow", "Small line above the heading"), line("title", "Heading"), text("text", "Text"), line("button", "Button", "Empty hides the button.", 40),
      photo("photo", "Large photo", "A tall photo."), photo("secondPhoto", "Small photo", "A tall photo."), line("imageNote", "Note under the photos", undefined, 160),
      ...each(d, "steps", "Step", (at) => [line(`${at}.title`, "Step name", undefined, 40), text(`${at}.text`, "Step explanation", undefined, 300)]),
    ],
  },
  {
    id: "story", name: "Our story", file: "content/story.json", note: "This also appears on the About page. The home page shows the first paragraph.",
    fields: () => [
      line("eyebrow", "Small line above the heading"), line("title", "Heading"), text("text", "Story", "Leave an empty line between paragraphs.", 2000),
      line("button", "Button", "Empty hides the button.", 40), photo("photo", "Photo"), line("photoDescription", "What the photo shows", undefined, 160),
    ],
  },
  {
    id: "social", name: "Social posts", file: "content/social.json",
    fields: (d) => [
      line("title", "Heading", undefined, 60), line("text", "Small text", undefined, 80),
      ...each(d, "items", "Post", (at) => [
        photo(`${at}.photo`, "Picture", "A square photo."), line(`${at}.description`, "What it shows", undefined, 160),
        { key: `${at}.link`, label: "Link to the post", kind: "link" as const, max: 300, hint: "A Facebook, Instagram or TikTok link. Empty opens your Instagram." },
      ]),
    ],
  },
  {
    id: "benefits", name: "Benefits strip", file: "content/benefits.json",
    note: "The delivery prices here are typed by hand. If you change a fee in Settings, change it here too.",
    fields: (d) => each(d, "items", "Benefit", (at) => [line(`${at}.title`, "Title", undefined, 60), line(`${at}.text`, "Text", undefined, 120)]),
  },
  {
    id: "join", name: "Join on WhatsApp", file: "content/join.json",
    fields: () => [
      line("title", "Heading", "Empty hides this section.", 60), text("text", "Text", undefined, 300), line("button", "Button", undefined, 40),
      text("message", "Message that opens in WhatsApp", undefined, 300),
    ],
  },
];

export const areaFor = (id: string) => AREAS.find((a) => a.id === id);

/** The values exactly as the shop reads them from the file. */
export function valuesFrom(fields: Field[], data: Data): Values {
  const str = (v: unknown) => (typeof v === "string" ? v : "");
  return Object.fromEntries(
    fields.map((f) => {
      const raw = dig(data, f.key);
      if (f.kind === "toggle") return [f.key, raw !== false];
      if (f.kind === "photo") return [f.key, str(raw).trim() || str(dig(data, `${f.key}Url`)).trim()];
      if (f.kind === "lines") return [f.key, (Array.isArray(raw) ? raw : []).map(str).filter(Boolean).join("\n")];
      return [f.key, str(raw)];
    }),
  );
}

export const changedIn = (fields: Field[], before: Values, next: Values) => fields.filter((f) => before[f.key] !== next[f.key]);

const linesOf = (v: string) => v.split("\n").map((s) => s.trim()).filter(Boolean);

/** Trims only what was changed. */
export function tidyValues(fields: Field[], before: Values, next: Values): Values {
  const out = { ...next };
  for (const f of changedIn(fields, before, next)) {
    const v = next[f.key];
    if (typeof v !== "string") continue;
    out[f.key] = f.kind === "lines" ? linesOf(v).join("\n") : v.replace(/\r\n?/g, "\n").trim();
  }
  return out;
}

const SOCIAL_SITES = ["facebook.com", "fb.com", "instagram.com", "tiktok.com"];
function socialLink(v: string) {
  try {
    const url = new URL(v);
    return url.protocol === "https:" && !url.username && !/\s/.test(v) && SOCIAL_SITES.some((d) => url.hostname === d || url.hostname.endsWith(`.${d}`));
  } catch {
    return false;
  }
}

/** The field's full name, so two "Title" boxes cannot be confused. */
export const nameOf = (f: Field) => (f.where ? `${f.where}: ${f.label}` : f.label);

/** A plain explanation of what is wrong with the changed fields, or "" when they are fine. */
export function valuesProblem(changed: Field[], next: Values) {
  for (const f of changed) {
    const v = next[f.key];
    const where = nameOf(f);
    if (f.kind === "toggle") {
      if (typeof v !== "boolean") return "Please reload the page and try again.";
      continue;
    }
    if (typeof v !== "string") return "Please reload the page and try again.";
    if (f.kind === "photo") {
      if (!/^upload:[0-9a-z-]{1,60}$/.test(v)) return `${where}: choose a new photo.`;
      continue;
    }
    if (f.kind === "lines") {
      const lines = linesOf(v);
      if (lines.length > MAX_LINES) return `Use up to ${MAX_LINES} messages.`;
      if (lines.some((l) => l.length > f.max || /[\u0000-\u001f\u007f]/.test(l))) return `Each message can be up to ${f.max} characters.`;
      continue;
    }
    if (v.length > f.max) return `${where} can be up to ${f.max} characters.`;
    if ((f.kind === "text" ? /[\u0000-\u0009\u000b-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(v)) return `${where} has a character that cannot be used.`;
    if (f.kind === "link" && v && !socialLink(v)) return `${where}: use a https:// Facebook, Instagram or TikTok link, or leave it empty.`;
  }
  return "";
}

/** A copy of the file with only the changed fields written. `address` gives the saved path of each new photo. */
export function applyValues(data: Data, changed: Field[], next: Values, address: Map<string, string>): Data {
  const out = structuredClone(data);
  const put = (path: string, value: unknown) => {
    const keys = path.split(".");
    const last = keys.pop()!;
    const parent = (keys.length ? dig(out, keys.join(".")) : out) as Data;
    parent[last] = value;
  };
  for (const f of changed) {
    const v = next[f.key];
    if (f.kind === "photo") {
      put(f.key, "");
      put(`${f.key}Url`, address.get(v as string)!);
    } else put(f.key, f.kind === "lines" ? linesOf(v as string) : v);
  }
  return out;
}
