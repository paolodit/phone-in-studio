"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Circle, Headphones, Radio, Sparkles } from "lucide-react";
import type { StudioState } from "@/lib/studio-state";
import openings from "@/lib/pack-openings.json";
import { ChannelDialog } from "./ChannelDialog";
import { PackOpeningPlayer } from "./PackOpeningPlayer";
import { StudioGuestButton } from "./StudioGuestPicker";

export function NextGuestCard({ showId, row, preview, offAir, complete }: {
  showId: string; row?: StudioState["queue"][number]; preview?: StudioState["nextGuest"];
  offAir: boolean; complete: boolean;
}) {
  const [sampling, setSampling] = useState(false);
  if (!row) return <div className="flex items-center justify-between gap-4">
    <div><p className="eyebrow">{complete ? "Line-up complete" : "Your phone-in"}</p>
      <h2 className="mt-1 text-xl font-bold">{complete ? "Fancy an encore?" : "Who’s calling first?"}</h2>
      <p className="mt-1 text-sm text-slate-300">Pick a story from the guest list or add one of your own.</p>
    </div>
    <StudioGuestButton className="button-primary shrink-0"><Sparkles size={16}/>Find guests</StudioGuestButton>
  </div>;
  const guest = preview?.itemId === row.id ? preview : undefined;
  const sample = guest?.packId ? openings[guest.packId as keyof typeof openings] : undefined;
  const canSample = offAir && sample && sample.guestId === guest?.guestId && sample.speaker === row.name && guest?.portrait;
  return <>
    <div className="flex items-start gap-4">
      {guest?.portrait && <img src={guest.portrait} alt="" className="h-16 w-16 shrink-0 rounded-2xl bg-slate-800 object-cover sm:h-24 sm:w-24"/>}
      <div className="min-w-0">
        <p className="eyebrow">Up next · private preview</p>
        <h2 className="mt-1 text-xl font-black text-white">{row.name} <span className="text-sm font-normal text-slate-400">{guest?.location}</span></h2>
        <p className="mt-1 text-base font-bold leading-6 text-white sm:text-lg">{row.issue}</p>
      </div>
    </div>
    {guest?.icebreaker && <div className="mt-4 rounded-lg border-l-2 border-cyan-300 bg-cyan-300/5 px-4 py-3">
      <p className="text-xs font-bold text-cyan-200">Try asking</p>
      <p className="mt-1 text-sm text-slate-100">{guest.icebreaker}</p>
    </div>}
    {offAir && <div className="mt-3 flex flex-wrap items-center gap-3">
      {canSample && <button type="button" className="button-secondary" onClick={() => setSampling(true)}><Headphones size={16}/>Try a sample call</button>}
      <Link className="inline-flex min-h-10 items-center text-sm font-bold text-cyan-200" target="_blank" rel="noopener" href={`/callers/${row.callerId}/test?show=${showId}`}>Private voice test ↗</Link>
      <Link className="inline-flex min-h-10 items-center text-sm text-slate-300" target="_blank" rel="noopener" href={`/callers/${row.callerId}?show=${showId}`}>Edit caller ↗</Link>
    </div>}
    {canSample && sampling && <ChannelDialog open title="Try a sample call" onClose={() => setSampling(false)}>
      <p className="my-3 text-sm text-slate-300">This is the original pack demo. Nothing goes on air. The live voice will improvise.</p>
      <PackOpeningPlayer opening={sample} portrait={canSample} />
      <button type="button" className="button-primary mt-4" onClick={() => setSampling(false)}>Back to Studio</button>
    </ChannelDialog>}
  </>;
}

export function HostQuestions({ prompts }: { prompts: string[] }) {
  const [used, setUsed] = useState<string[]>([]);
  if (!prompts.length) return null;
  return <div className="mt-4 grid gap-2">
    <p className="text-xs text-slate-400">Host prompts · tick as you go · only you see this</p>
    {prompts.map((prompt, index) => {
      const done = used.includes(prompt);
      const Icon = done ? CheckCircle2 : Circle;
      return <button type="button" key={index} aria-pressed={done} onClick={() => setUsed(done ? used.filter(item => item !== prompt) : [...used, prompt])}
        className="flex min-h-10 items-center gap-3 rounded-lg bg-cyan-400/5 px-3 py-2 text-left text-sm text-cyan-50 hover:bg-cyan-400/10 aria-pressed:bg-slate-950/40 aria-pressed:text-slate-400">
        <Icon className="shrink-0 text-cyan-300" size={16} /><span className={done ? "line-through" : ""}>{prompt}</span>
      </button>;
    })}
  </div>;
}

export function WrapShow({ title, busy, onFinish }: { title: string; busy: boolean; onFinish: () => void }) {
  const [open, setOpen] = useState(false);
  return <>
    <button type="button" disabled={busy} onClick={() => setOpen(true)} className="button-secondary"><Radio size={16}/>End show</button>
    <ChannelDialog open={open} title={`End “${title}”?`} onClose={() => setOpen(false)}>
      <p className="my-4 text-sm leading-6 text-slate-300">This ends any live call, takes the show off air and stops Studio audio and recording in this tab. Unanswered guests stay in the queue. Stop your external stream separately.</p>
      <div className="flex justify-end gap-2"><button type="button" className="button-secondary" onClick={() => setOpen(false)}>Keep going</button>
        <button type="button" className="button-danger" disabled={busy} onClick={() => { setOpen(false); onFinish(); }}>End show now</button></div>
    </ChannelDialog>
  </>;
}
