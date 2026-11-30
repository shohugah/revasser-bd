// Shared by the Policy pages screen and the save route.

export interface PolicyPage {
  title: string;
  intro: string;
  sections: { title: string; text: string }[];
}

export const POLICIES = [
  { id: "delivery", name: "Delivery" },
  { id: "payments", name: "Payments" },
  { id: "returns", name: "Exchanges & returns" },
  { id: "privacy", name: "Privacy" },
];
export const isPolicy = (id: unknown): id is string => POLICIES.some((p) => p.id === id);
export const policyFile = (id: string) => `content/pages/${id}.json`;

export const MAX_SECTIONS = 20;
export const LIMITS = { title: 80, intro: 300, heading: 120, text: 3000 };
/** Words in {brackets} that the website replaces with your current settings. */
export const CODES = ["insideFee", "outsideFee", "payments", "email"];

const str = (v: unknown) => (typeof v === "string" ? v : "");
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** The editable words exactly as the file holds them. */
export function policyFrom(file: unknown): PolicyPage {
  const f = isObject(file) ? file : {};
  const sections = (Array.isArray(f.sections) ? f.sections : []).filter(isObject);
  return { title: str(f.title), intro: str(f.intro), sections: sections.map((s) => ({ title: str(s.title), text: str(s.text) })) };
}

export const samePage = (a: PolicyPage, b: PolicyPage) => JSON.stringify(policyFrom(a)) === JSON.stringify(policyFrom(b));

/** True when every value is the expected kind, so tidying cannot silently blank something. */
export const policyShape = (p: unknown) =>
  isObject(p) && typeof p.title === "string" && typeof p.intro === "string" && Array.isArray(p.sections) &&
  p.sections.every((s) => isObject(s) && typeof s.title === "string" && typeof s.text === "string");

/** Trims the ends and uses one kind of line break. */
export function policyTidy(page: PolicyPage): PolicyPage {
  const clean = (v: string) => v.replace(/\r\n?/g, "\n").trim();
  const p = policyFrom(page);
  return { title: clean(p.title), intro: clean(p.intro), sections: p.sections.map((s) => ({ title: clean(s.title), text: clean(s.text) })) };
}

function textProblem(v: unknown, name: string, max: number, { required = true, lines = false } = {}) {
  if (typeof v !== "string") return "Please reload the page and try again.";
  if (required && !v.trim()) return `${name} cannot be empty.`;
  if (v.length > max) return `${name} can be up to ${max} characters.`;
  if ((lines ? /[\u0000-\u0009\u000b-\u001f\u007f]/ : /[\u0000-\u001f\u007f]/).test(v)) return `${name} has a character that cannot be used.`;
  const unknown = (v.match(/\{[^{}]*\}/g) ?? []).find((c) => !CODES.includes(c.slice(1, -1)));
  if (unknown) return `${name}: the website does not know ${unknown}. Use only ${CODES.map((c) => `{${c}}`).join(" ")}.`;
  return "";
}

/** A plain explanation of what is wrong with the page, or "" when it is fine. */
export function policyProblem(page: PolicyPage) {
  if (!isObject(page) || !Array.isArray(page.sections) || !page.sections.every(isObject)) return "Please reload the page and try again.";
  if (!page.sections.length) return "Keep at least one section on the page.";
  if (page.sections.length > MAX_SECTIONS) return `Use up to ${MAX_SECTIONS} sections.`;
  let problem = textProblem(page.title, "Page title", LIMITS.title) || textProblem(page.intro, "Introduction", LIMITS.intro, { required: false });
  page.sections.forEach((s, i) => {
    problem ||= textProblem(s.title, `Section ${i + 1} heading`, LIMITS.heading) || textProblem(s.text, `Section ${i + 1} text`, LIMITS.text, { lines: true });
  });
  return problem;
}
