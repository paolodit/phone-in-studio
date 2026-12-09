"use client";

import { useState } from "react";
import { Scale } from "lucide-react";
import { verdictChoices, type HostVerdict, type VerdictChoice } from "@/lib/verdict";

export function VerdictDesk({ showId, queueItemId, caller, saved, onSaved, mark }: {
  showId: string; queueItemId: string; caller: string; saved: HostVerdict | null;
  onSaved: () => Promise<void>; mark: (label: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState<VerdictChoice | null>(null);
  const [publish, setPublish] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  function open() {
    setChoice(saved?.choice ?? null); setPublish(saved?.published ?? false); setMessage(""); setEditing(true);
  }
  async function save(next: VerdictChoice, published: boolean) {
    if (busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch(`/api/shows/${showId}/verdict`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queueItemId, choice: next, published }),
      });
      if (!response.ok) throw new Error(response.status === 409 ? "The call has moved on. No verdict was changed." : "Couldn’t save your verdict. Please try again.");
      if (saved?.choice !== next) mark(`${caller} · Verdict: ${verdictChoices[next]}`);
      setEditing(false);
      setMessage(published ? "The verdict is on the broadcast." : "The verdict is off screen.");
      await onSaved().catch(() => {}); // The broadcast event also refreshes the private desk.
    } catch (error) { setMessage(error instanceof Error ? error.message : "Couldn’t save your verdict."); }
    finally { setBusy(false); }
  }
  return <section aria-label="Host’s verdict" className="mt-4 rounded-xl border border-amber-300/35 bg-amber-200/[0.05] p-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-amber-200"><Scale size={16} />Your call</p>
      <p className="mt-1 text-sm text-slate-200">{saved ? `${verdictChoices[saved.choice]} · ${saved.published ? "On screen" : "Host only"}` : "You’ve heard their side. Where do you land?"}</p></div>
      {!editing && <div className="flex flex-wrap gap-2">{saved?.published && <button type="button" disabled={busy} className="button-secondary" onClick={() => void save(saved.choice, false)}>Take off screen</button>}<button type="button" disabled={busy} className="button-secondary" onClick={open}>{saved ? "Change verdict" : "Give your verdict"}</button></div>}
    </div>
    {editing && <fieldset disabled={busy} className="mt-3"><legend className="sr-only">Your verdict for {caller}</legend>
      <div className="grid gap-2 sm:grid-cols-2">{(Object.entries(verdictChoices) as [VerdictChoice, string][]).map(([id, label]) => <label key={id} className={`flex cursor-pointer items-center gap-2 rounded-lg border p-2 text-sm ${choice === id ? "border-amber-300 bg-amber-300/10 text-amber-100" : "border-slate-700 text-slate-200"}`}><input type="radio" name="host-verdict" value={id} checked={choice === id} onChange={() => setChoice(id)} className="accent-amber-300" />{label}</label>)}</div>
      <label className="my-3 flex items-center gap-2 text-sm text-white"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />Show verdict to viewers</label>
      <div className="flex flex-wrap gap-2"><button type="button" className="button-primary" disabled={!choice || busy} onClick={() => choice && void save(choice, publish)}>{busy ? "Saving…" : publish ? "Put verdict on screen" : "Keep verdict private"}</button><button type="button" className="button-secondary" onClick={() => setEditing(false)}>Cancel</button></div>
    </fieldset>}
    {message && <p className="mt-2 text-xs text-amber-100" role="status">{message}</p>}
  </section>;
}
