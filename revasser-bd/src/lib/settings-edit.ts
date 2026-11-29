// Shared by the Settings screen and the save route.
import { toWhatsAppNumber } from "./whatsapp";

export interface Settings {
  insideFee: number;
  outsideFee: number;
  cod: boolean;
  bkash: boolean;
  nagad: boolean;
  payNumber: string;
  whatsapp: string;
  supportEmail: string;
  facebook: string;
  instagram: string;
  tiktok: string;
  paymentsText: string;
}

/** Which website file each setting lives in. Nothing else in these files is changed. */
export const FILES = {
  "content/checkout.json": ["insideFee", "outsideFee", "cod", "bkash", "nagad", "payNumber", "whatsapp"],
  "content/footer.json": ["supportEmail", "facebook", "instagram", "tiktok", "paymentsText"],
} as const satisfies Record<string, readonly (keyof Settings)[]>;
export const KEYS: (keyof Settings)[] = Object.values(FILES).flat();

export const MAX_FEE = 5000;
const SOCIAL = { facebook: ["facebook.com", "fb.com"], instagram: ["instagram.com"], tiktok: ["tiktok.com"] };

const text = (v: unknown) => (typeof v === "string" ? v : "");

/** The settings exactly as the files hold them (same defaults as the shop uses). */
export function settingsFrom(checkout: Record<string, unknown>, footer: Record<string, unknown>): Settings {
  const fee = (v: unknown) => (Number.isFinite(Number(v)) ? Math.max(0, Number(v)) : 0);
  return {
    insideFee: fee(checkout.insideFee),
    outsideFee: fee(checkout.outsideFee),
    cod: checkout.cod !== false,
    bkash: checkout.bkash === true,
    nagad: checkout.nagad === true,
    payNumber: text(checkout.payNumber),
    whatsapp: text(checkout.whatsapp),
    supportEmail: text(footer.supportEmail),
    facebook: text(footer.facebook),
    instagram: text(footer.instagram),
    tiktok: text(footer.tiktok),
    paymentsText: text(footer.paymentsText),
  };
}

export const changedKeys = (before: Settings, next: Settings) => KEYS.filter((k) => before[k] !== next[k]);

/** 01XXXXXXXXX for any usual way of typing a Bangladeshi mobile; otherwise the trimmed text. */
export function localNumber(input: string) {
  const full = toWhatsAppNumber(input);
  // Letters mean it is not a phone number, even if enough digits are inside.
  return full && /^[\d০-৯+\s()-]+$/.test(input) ? `0${full.slice(3)}` : input.trim();
}

/** Tidies only what was changed, so untouched values are written back exactly as they were. */
export function tidy(before: Settings, next: Settings): Settings {
  const out = { ...next };
  for (const k of changedKeys(before, next)) {
    const v = next[k];
    if (typeof v !== "string") continue;
    (out[k] as string) = k === "payNumber" || k === "whatsapp" ? localNumber(v) : v.trim();
  }
  return out;
}

const isNumber = (v: string) => /^01[3-9]\d{8}$/.test(localNumber(v));

/** A plain explanation of what is wrong with the changed settings, or "" when they are fine. */
export function settingsProblem(next: Settings, changed: (keyof Settings)[]) {
  const has = (k: keyof Settings) => changed.includes(k);
  for (const k of changed) {
    const v = next[k];
    const wanted = k === "insideFee" || k === "outsideFee" ? "number" : k === "cod" || k === "bkash" || k === "nagad" ? "boolean" : "string";
    if (typeof v !== wanted) return k.endsWith("Fee") ? "Enter each delivery fee as a whole number of taka." : "Please reload the page and try again.";
    if (typeof v === "string" && (v.length > 200 || /[\u0000-\u001f\u007f]/.test(v))) return "Keep each box to one line of up to 200 characters.";
  }
  for (const k of ["insideFee", "outsideFee"] as const)
    if (has(k) && !(Number.isInteger(next[k]) && next[k] >= 0 && next[k] <= MAX_FEE)) return `Each delivery fee must be a whole number from 0 to ${MAX_FEE} taka.`;
  if (has("payNumber") && next.payNumber && !isNumber(next.payNumber)) return "The payment number must be an 11-digit mobile number like 017XXXXXXXX.";
  if ((has("payNumber") || has("bkash") || has("nagad")) && (next.bkash || next.nagad) && !isNumber(next.payNumber)) return "Add a payment number, or switch bKash and Nagad off.";
  if (has("whatsapp") && next.whatsapp && !isNumber(next.whatsapp)) return "The WhatsApp number must be an 11-digit mobile number like 017XXXXXXXX, or empty.";
  if (has("supportEmail") && next.supportEmail && !/^[^\s@?&:/<>]+@[^\s@?&:/<>]+\.[^\s@?&:/<>]+$/.test(next.supportEmail)) return "Check the support email address.";
  for (const k of ["facebook", "instagram", "tiktok"] as const) {
    if (!has(k) || !next[k]) continue;
    let ok = false;
    try {
      const url = new URL(next[k]);
      ok = url.protocol === "https:" && !url.username && !/\s/.test(next[k]) && SOCIAL[k].some((d) => url.hostname === d || url.hostname.endsWith(`.${d}`));
    } catch {}
    if (!ok) return `The ${k === "tiktok" ? "TikTok" : k[0].toUpperCase() + k.slice(1)} link must start with https:// and be a ${SOCIAL[k][0]} address, or be empty.`;
  }
  return "";
}
