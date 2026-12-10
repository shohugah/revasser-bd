"use client";

import { useState } from "react";
import type { Grant } from "@/lib/roles";
import { CHOICES, type Member } from "@/lib/team";
import { card, danger, dangerSolid, errorBox, heading, input, note, okBox, primary, secondary } from "./ui";

type Save = (email: string, name: string, can: Grant[] | null) => Promise<string>;

function Ticks({ value, onChange }: { value: Grant[]; onChange: (v: Grant[]) => void }) {
  return (
    <fieldset className="grid gap-1">
      <legend className="mb-1 text-sm font-medium">Can open</legend>
      {CHOICES.map((c) => (
        <label key={c.id} className="flex min-h-11 items-start gap-3 py-1 text-sm">
          <input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-adm-brand" checked={value.includes(c.id)} onChange={(e) => onChange(e.target.checked ? [...value, c.id] : value.filter((v) => v !== c.id))} />
          <span><span className="font-medium">{c.name}</span><span className={note}>{c.about}</span></span>
        </label>
      ))}
    </fieldset>
  );
}

function Row({ member, save }: { member: Member; save: Save }) {
  const [ticks, setTicks] = useState(member.can);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sure, setSure] = useState(false);
  const changed = CHOICES.some((c) => ticks.includes(c.id) !== member.can.includes(c.id));
  async function send(can: Grant[] | null) {
    setBusy(true);
    setError(await save(member.email, member.name, can));
    setBusy(false);
    setSure(false);
  }
  return (
    <li className={`${card} grid gap-3 p-4`}>
      <div>
        <h2 className={`${heading} [overflow-wrap:anywhere]`}>{member.name || member.email}</h2>
        <p className="text-sm text-adm-muted [overflow-wrap:anywhere]">{member.email}{!member.can.length && " · no access"}</p>
      </div>
      <Ticks value={ticks} onChange={setTicks} />
      {error && <p role="alert" className={errorBox}>{error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className={primary} disabled={busy || !changed} onClick={() => send(ticks)}>{busy ? "Saving…" : "Save changes"}</button>
        {sure ? (
          <>
            <button type="button" className={dangerSolid} disabled={busy} onClick={() => send(null)}>Yes, remove {member.name || "them"}</button>
            <button type="button" className={secondary} disabled={busy} onClick={() => setSure(false)}>Keep</button>
          </>
        ) : (
          <button type="button" className={danger} disabled={busy} onClick={() => setSure(true)}>Remove</button>
        )}
      </div>
    </li>
  );
}

export function TeamEditor({ start, old }: { start: Member[]; old: string[] }) {
  const [team, setTeam] = useState(start);
  const [message, setMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [ticks, setTicks] = useState<Grant[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const save: Save = async (to, who, can) => {
    setMessage("");
    try {
      const res = await fetch("/api/admin/team", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: to, name: who, can }) });
      if (res.status === 401) { window.location.assign("/admin/login"); return ""; }
      const reply: { error?: string; team?: Member[] } = await res.json().catch(() => ({}));
      if (!res.ok || !reply.team) return reply.error || "The change was not saved.";
      setTeam(reply.team);
      setMessage(can === null ? (reply.team.some((m) => m.email === to) ? `${who || to} now has no access. They are also on an old Vercel list, so they stay here, switched off.` : `Removed ${who || to}.`) : `Saved ${who || to}. It works from their next click.`);
      return "";
    } catch {
      return "No connection. Reload the page to see what was saved.";
    }
  };

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const to = email.trim().toLowerCase();
    if (team.some((m) => m.email === to)) return setError("That person is already on the list below.");
    if (!ticks.length) return setError("Tick at least one thing they can open.");
    setBusy(true);
    const problem = await save(to, name.trim(), ticks);
    setError(problem);
    if (!problem) { setName(""); setEmail(""); setTicks([]); }
    setBusy(false);
  }

  return (
    <div className="mt-4 grid max-w-2xl gap-4">
      <p role="status" className={message ? okBox : "sr-only"}>{message}</p>
      <form onSubmit={add} className={`${card} grid gap-3 p-4`}>
        <h2 className={heading}>Add a worker</h2>
        <label className="text-sm font-medium">Name<input className={input} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
        <label className="text-sm font-medium">Google email<input className={input} type="email" required value={email} maxLength={100} autoComplete="off" onChange={(e) => setEmail(e.target.value)} /></label>
        <Ticks value={ticks} onChange={setTicks} />
        {error && <p role="alert" className={errorBox}>{error}</p>}
        <button type="submit" className={`${primary} justify-self-start`} disabled={busy}>{busy ? "Adding…" : "Add worker"}</button>
      </form>
      {team.length ? (
        <ul aria-label="Workers" className="grid gap-4">{team.map((m) => <Row key={`${m.email} ${m.can.join()}`} member={m} save={save} />)}</ul>
      ) : (
        <p className="text-sm text-adm-muted">No workers added yet.</p>
      )}
      {old.length > 0 && <p className="text-sm text-adm-muted [overflow-wrap:anywhere]">Also allowed by the older Vercel lists: {old.join(", ")}. Add them here to choose exactly what they can open.</p>}
    </div>
  );
}
