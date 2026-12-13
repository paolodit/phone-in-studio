"use client";

import Link from "next/link";
import Image from "next/image";
import { useActionState, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Bot, Check, Dice5, KeyRound, Mic2, Plus } from "lucide-react";
import { ChannelDialog } from "@/components/ChannelDialog";
import { ChannelArtwork } from "@/components/ChannelArtwork";
import { PackOpeningPlayer } from "@/components/PackOpeningPlayer";
import { channelCreationModes, defaultChannelCreationMode, type ChannelCreationMode, type StarterPackMenuItem } from "@/lib/channel-creation-options";

type ActionState = { error?: string };

function PackPreview({ pack }: { pack: StarterPackMenuItem }) {
  const [cast, showCast] = useState(!pack.opening);
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0 flex-1" aria-live="polite">
        <h3 className="font-bold text-white">{pack.name}</h3>
        <p className="mt-0.5 text-sm leading-5 text-slate-300">{pack.description}</p>
      </div>
      {!!pack.guests.length && <button type="button" disabled={!pack.opening} className="flex min-h-11 items-center gap-3 rounded-lg px-1 text-sm font-bold text-cyan-200 hover:bg-slate-800" aria-expanded={cast} onClick={() => showCast(!cast)}>
        <span className="hidden -space-x-2 md:flex">{pack.guests.map(guest => <img key={guest.id} src={guest.portrait} alt="" className="h-8 w-8 rounded-full border-2 border-slate-900" />)}</span>
        {cast && pack.opening ? "Try a call" : `Meet all ${pack.guests.length}`}
      </button>}
    </div>
    {cast ? <div className="grid gap-2 sm:grid-cols-2">{pack.guests.map(guest =>
      <div key={guest.id} className="flex items-start gap-3 rounded-xl bg-slate-950/50 p-3">
        <img src={guest.portrait} alt="" className="h-10 w-10 shrink-0 rounded-full"/>
        <div><p className="text-sm font-bold text-cyan-200">{guest.name}</p>
          <p className="mt-1 text-sm leading-5 text-white">{guest.headline}</p>
          <p className="mt-1 text-xs leading-5 text-slate-400">{guest.personality}</p></div>
      </div>)}</div> : pack.opening && <PackOpeningPlayer opening={pack.opening} portrait={pack.guests[0].portrait} />}
  </>;
}

export function ChannelCreationDialog({ action, packs, initialOpen = false, firstChannel = false }: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  packs: StarterPackMenuItem[]; initialOpen?: boolean; firstChannel?: boolean;
}) {
  const [open, setOpen] = useState(initialOpen);
  const [step, setStep] = useState<"mode" | "setup">("mode");
  const [mode, setMode] = useState<ChannelCreationMode>(defaultChannelCreationMode);
  const [packId, setPackId] = useState("");
  const [title, setTitle] = useState<string | null>(null);
  const [state, formAction, pending] = useActionState(action, {});
  const choices = packs.filter(pack => pack.mode === mode);
  const selected = choices.find(pack => pack.id === packId) ?? choices.find(pack => !pack.unavailableReason) ?? choices[0];
  const name = title ?? selected?.name ?? "";
  useEffect(() => { if (initialOpen) setOpen(true); }, [initialOpen]);
  const close = () => {
    setOpen(false);
    const url = new URL(window.location.href); url.searchParams.delete("new");
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };
  const begin = () => {
    setMode(defaultChannelCreationMode); setPackId(""); setTitle(null); setStep("mode"); setOpen(true);
  };
  const others = choices.filter(pack => !pack.unavailableReason && pack.id !== selected?.id);
  const heading = step === "mode" ? firstChannel ? "Create your first channel" : "Create a channel"
    : mode === "custom" ? "Name your channel" : "Choose your starter pack";
  return <>
    <button type="button" className="button-primary" onClick={begin}><Plus className="h-4 w-4" />New channel</button>
    <ChannelDialog open={open} wide={step === "setup" && mode !== "custom"} title={heading} busy={pending} onClose={close}>
      {step === "mode" ? <>
        <div className="mt-4 flex items-center justify-between gap-2 overflow-hidden rounded-xl bg-cyan-300 pl-4 text-slate-950 sm:pl-6">
          <div className="py-4">
            <p className="text-xl font-black tracking-tight sm:text-2xl">Who’s on the line tonight?</p>
            <p className="mt-1 max-w-md text-sm leading-5">Pick a cast or bring your own. Try a sample call for free. Nothing goes on air until you start the show.</p>
          </div>
          <Image src="/branding/caller-chatty.png" alt="" width={154} height={132} className="hidden h-32 w-40 shrink-0 self-end object-contain sm:block" />
        </div>
        <fieldset className="mt-4 space-y-2"><legend className="sr-only">How would you like to start?</legend>{channelCreationModes.map((option) => {
          const Icon = option.id === "custom" ? KeyRound : option.id === "human" ? Mic2 : Bot;
          const upcoming = option.id === "auto" && !packs.some((pack) => pack.mode === "auto" && !pack.unavailableReason);
          return <label key={option.id} className={`flex items-center gap-3 rounded-xl border p-3 sm:p-4 ${upcoming ? "cursor-not-allowed border-dashed border-slate-700" : mode === option.id ? "cursor-pointer border-cyan-300 bg-cyan-300/10" : "cursor-pointer border-slate-700 bg-slate-950/40 hover:border-slate-500"}`}>
            <input type="radio" name="creation-mode" value={option.id} disabled={upcoming} checked={mode === option.id} onChange={() => {setMode(option.id); setTitle(null); setPackId("");}} className="accent-cyan-300" />
            <Icon className="hidden h-5 w-5 shrink-0 text-cyan-200 sm:block" />
            <span><span className="flex flex-wrap items-center gap-2 font-bold text-white">{option.name}
              {(upcoming || option.id === "human") && <span className="text-[10px] uppercase tracking-wide text-cyan-200">{upcoming ? "Coming soon" : "Recommended"}</span>}</span>
              <span className="mt-1 block text-sm leading-5 text-slate-300">{option.description}</span></span>
          </label>;
        })}</fieldset>
        <div className="mt-4 flex justify-end"><button type="button" className="button-primary" onClick={() => setStep("setup")}>{mode === "custom" ? "Name my channel" : "Explore the packs"}<ArrowRight size={16} /></button></div>
      </> : <form action={formAction} className="mt-3">
        <input type="hidden" name="mode" value={mode} /><input type="hidden" name="packId" value={selected?.id ?? ""} />
        <fieldset disabled={pending} className="space-y-3">
          {mode === "custom" ? <div className="rounded-xl border border-slate-700 bg-slate-950/40 p-4">
            <p className="font-bold text-white">Give Me the Keys</p>
            <p className="mt-1 text-sm text-slate-300">Start with an empty running order. Pick the format and guests next.</p>
            <Link href="/shows/plan" className="mt-3 inline-block text-sm font-bold text-cyan-200">Or plan a whole show from one idea →</Link>
          </div> : <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow">{mode === "human" ? "You host · six guests" : "AI presenter · five guests"}</p>
              {!!others.length && <button type="button" onClick={() => setPackId(others[Math.floor(Math.random() * others.length)].id)} className="flex min-h-8 items-center gap-2 text-sm font-bold text-cyan-200 hover:text-white"><Dice5 size={18}/>Surprise me</button>}
            </div>
            <fieldset className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
              <legend className="sr-only">Show format</legend>
              {choices.map(pack => <label key={pack.id} className={`relative cursor-pointer overflow-hidden rounded-xl border-2 transition focus-within:ring-2 focus-within:ring-cyan-100 focus-within:ring-offset-2 focus-within:ring-offset-slate-900 ${selected?.id === pack.id ? "border-cyan-300" : "border-slate-700 hover:border-slate-400"}`}>
                <input type="radio" name="pack-choice" value={pack.id} aria-label={pack.name} checked={selected?.id === pack.id} onChange={() => setPackId(pack.id)} className="absolute inset-0 z-10 h-full w-full cursor-pointer opacity-0" />
                <ChannelArtwork title={pack.name} identity={pack.identity} decorative className="w-full" />
                {selected?.id === pack.id && <span className="absolute right-1 top-1 rounded-full bg-cyan-300 p-1 text-slate-950 shadow-md"><Check size={15} strokeWidth={3}/></span>}
              </label>)}
            </fieldset>
            {open && !pending && selected && !selected.unavailableReason && <PackPreview key={selected.id} pack={selected} />}
            {selected?.unavailableReason && <p role="status" className="text-sm text-amber-200">{selected.unavailableReason}</p>}
            {mode === "auto" && <p className="text-xs leading-5 text-violet-100">This enables AI Host and creates a presenter. You’ll need provider keys and credits to start auto-run in Studio.</p>}
          </>}
          {selected && title && name !== selected.name && <ChannelArtwork title={name} identity={selected.identity} className="mx-auto w-full max-w-[12rem] rounded-xl" />}
          {state.error && <p role="alert" className="text-sm text-rose-200">{state.error}</p>}
          <label className="block"><span className="label">Channel name</span><input className="field" name="title" value={name} onChange={(event) => setTitle(event.target.value)} placeholder="Friday night phone-in" minLength={3} maxLength={120} required /></label>
          {mode !== "custom" && <p className="text-xs leading-4 text-slate-400">Music and image autoplay start on. Edit everything in Studio before you go live.</p>}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button type="button" className="button-secondary !px-3" onClick={() => setStep("mode")}><ArrowLeft size={16} />Back</button>
            <button className="button-primary !px-3" disabled={pending || (mode !== "custom" && (!selected || Boolean(selected.unavailableReason)))}>
              {pending ? "Preparing your channel…" : mode === "human" ? "Create & open Studio" : "Create channel"}<ArrowRight size={16}/>
            </button>
          </div>
        </fieldset>
      </form>}
    </ChannelDialog>
  </>;
}
