"use client";

import { useState } from "react";
import { MAX_COMMAND, type Proposal, type Reply } from "@/lib/assistant-types";
import { card, errorBox, heading, input, note, okBox, primary, secondary } from "./ui";

const EXAMPLES = ["Which items are low in stock?", "How much did I sell this week?", "Set the stock of … to 10", "Write a better description for …"];
type Chat = { id: number; command: string; reply?: Reply; error?: string };

function Card({ item }: { item: Proposal }) {
  const [state, setState] = useState<"open" | "busy" | "saved" | "skipped">("open");
  const [error, setError] = useState("");

  async function approve() {
    setState("busy");
    setError("");
    try {
      const res = await fetch(item.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item.body) });
      if (res.status === 401) return window.location.assign("/admin/login");
      const reply: { error?: string } = await res.json().catch(() => ({}));
      if (res.ok) return setState("saved");
      setError(reply.error || "The change was not saved.");
    } catch {
      setError("No connection. Check the page to see what was saved.");
    }
    setState("open");
  }

  return (
    <li className={`${card} grid gap-3 p-4`}>
      <h2 className={heading}>{item.title}</h2>
      {item.lines.map((l, i) => (
        <dl key={i} className="text-sm [overflow-wrap:anywhere]">
          <dt className="text-xs font-medium text-adm-muted">{l.label}</dt>
          <dd className="text-adm-muted"><span className="sr-only">Now: </span><del className="whitespace-pre-line">{l.before}</del></dd>
          <dd className="whitespace-pre-line font-medium"><span className="sr-only">New: </span>{l.after}</dd>
        </dl>
      ))}
      {error && <p role="alert" className={errorBox}>{error}</p>}
      {state === "saved" ? <p role="status" className={okBox}>{item.done}</p> : state === "skipped" ? <p role="status" className="text-sm text-adm-muted">Skipped. Nothing changed.</p> : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className={primary} disabled={state === "busy"} onClick={approve}>{state === "busy" ? "Saving…" : "Approve"}</button>
          <button type="button" className={secondary} disabled={state === "busy"} onClick={() => setState("skipped")}>Skip</button>
        </div>
      )}
    </li>
  );
}

export function Assistant() {
  const [command, setCommand] = useState("");
  const [chat, setChat] = useState<Chat[]>([]);
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = command.trim();
    if (!text || busy) return;
    const id = chat.length;
    const history = chat.flatMap((c) => (c.reply ? [{ command: c.command, answer: c.reply.answer }] : [])).slice(-3);
    setChat([...chat, { id, command: text }]);
    setBusy(true);
    setCommand("");
    let result: Partial<Chat>;
    try {
      const res = await fetch("/api/admin/assistant", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ command: text, history }) });
      if (res.status === 401) return window.location.assign("/admin/login");
      const body = await res.json().catch(() => ({}));
      result = res.ok ? { reply: body as Reply } : { error: body.error || "The AI did not answer. Send it again." };
    } catch {
      result = { error: "No connection. Send it again." };
    }
    // A failed command goes back in the box, so it need not be typed again.
    if (result.error) setCommand(text);
    setChat((list) => list.map((c) => (c.id === id ? { ...c, ...result } : c)));
    setBusy(false);
  }

  return (
    <div className="mt-4 max-w-2xl">
      <div aria-live="polite" className="grid gap-4">
        {chat.map((c) => (
          <section key={c.id} className="grid gap-3">
            <p className="justify-self-end rounded-ctl bg-adm-subtle px-3 py-2 text-sm [overflow-wrap:anywhere]"><span className="sr-only">You: </span>{c.command}</p>
            {c.error && <p className={errorBox}>{c.error}</p>}
            {!c.reply && !c.error && <p className="text-sm text-adm-muted">Thinking… this can take up to a minute.</p>}
            {c.reply?.answer && <p className="whitespace-pre-line text-sm [overflow-wrap:anywhere]">{c.reply.answer}</p>}
            {!!c.reply?.refused.length && <ul className={errorBox}>{c.reply.refused.map((r) => <li key={r}>{r}</li>)}</ul>}
            {!!c.reply?.proposals.length && <ul className="grid gap-3">{c.reply.proposals.map((p) => <Card key={p.key} item={p} />)}</ul>}
          </section>
        ))}
      </div>
      <form onSubmit={send} className="mt-4 grid gap-2">
        <label className="text-sm font-medium">Your command<span className={note}>English or Bangla.</span>
          <textarea className={`${input} py-2`} rows={3} value={command} maxLength={MAX_COMMAND} onChange={(e) => setCommand(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) send(e); }} />
        </label>
        <button type="submit" className={`${primary} justify-self-start`} disabled={busy || !command.trim()}>{busy ? "Thinking…" : "Send"}</button>
      </form>
      {!chat.length && (
        <ul className="mt-4 flex flex-wrap gap-2">{EXAMPLES.map((x) => <li key={x}><button type="button" className={secondary} onClick={() => setCommand(x)}>{x}</button></li>)}</ul>
      )}
    </div>
  );
}
