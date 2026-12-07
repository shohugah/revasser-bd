// The admin panel's shared looks. One place to change a button or a card.

export const title = "text-adm-title font-semibold";
export const card = "min-w-0 rounded-card border border-adm-line bg-adm-surface shadow-card";
export const panel = `grid gap-3 p-4 sm:p-5 ${card}`;
export const heading = "text-base font-semibold";
export const note = "block text-xs font-normal text-adm-muted";

const btn = "inline-flex min-h-11 items-center justify-center gap-2 rounded-ctl border px-4 text-sm font-medium transition-colors disabled:opacity-50";
export const primary = `${btn} border-adm-brand bg-adm-brand text-white enabled:hover:bg-adm-brand-hover`;
export const secondary = `${btn} border-adm-control bg-adm-surface text-adm-brand enabled:hover:bg-adm-brand-soft [&:is(a):hover]:bg-adm-brand-soft`;
export const danger = `${btn} border-adm-bad bg-adm-surface text-adm-bad enabled:hover:bg-adm-bad-bg`;
export const dangerSolid = `${btn} border-adm-bad bg-adm-bad text-white`;

export const input = "mt-1 block min-h-11 w-full rounded-ctl border border-adm-control bg-white px-3 text-base";
export const search = "min-h-11 w-full rounded-ctl border border-adm-control bg-white px-3 text-base";

export const list = "divide-y divide-adm-line overflow-hidden rounded-card border border-adm-line bg-adm-surface shadow-card";
export const link = "font-medium text-adm-brand underline underline-offset-2";

// Filter buttons stay on one line and slide sideways on a phone.
export const chips = "no-bar flex w-full gap-2 overflow-x-auto p-1 -m-1 sm:w-auto sm:flex-wrap";
export const chip = (on: boolean) => `inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-4 text-sm font-medium ${on ? "border-adm-brand bg-adm-brand text-white" : "border-adm-line bg-adm-surface text-adm-text hover:bg-adm-brand-soft"}`;

export const badge = "inline-block rounded-full px-2.5 py-0.5 text-xs font-medium";
export const tone = {
  ok: "bg-adm-ok-bg text-adm-ok",
  warn: "bg-adm-warn-bg text-adm-warn",
  bad: "bg-adm-bad-bg text-adm-bad",
  info: "bg-adm-info-bg text-adm-info",
  ship: "bg-adm-ship-bg text-adm-ship",
  plain: "bg-adm-subtle text-adm-muted",
};

// Messages under forms. The coloured left edge carries the meaning together with the words.
const message = "rounded-ctl border border-l-4 p-3 text-sm";
export const errorBox = `${message} border-adm-bad bg-adm-bad-bg`;
export const warnBox = `${message} border-adm-warn bg-adm-warn-bg`;
export const okBox = `${message} border-adm-ok bg-adm-ok-bg`;
export const infoBox = `${message} border-adm-info bg-adm-info-bg`;

// "Saved" note: stays in view, never blocks a tap, and fades after a few seconds.
export const toast = "admin-toast pointer-events-none fixed inset-x-4 bottom-20 z-30 mx-auto max-w-md rounded-ctl border border-l-4 border-adm-ok bg-adm-ok-bg p-3 text-sm shadow-pop md:bottom-6";
