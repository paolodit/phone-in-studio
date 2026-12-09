"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones, Square } from "lucide-react";
import type { PackOpening } from "@/lib/channel-creation-options";

// One player for the selected pack. Never opens a microphone or a voice session.
export function PackOpeningPlayer({ opening }: { opening: PackOpening }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const element = audio.current;
    return () => { element?.pause(); };
  }, []);
  async function toggle() {
    const element = audio.current;
    if (!element) return;
    if (!element.paused) { element.pause(); element.currentTime = 0; return; }
    setFailed(false);
    try { element.currentTime = 0; await element.play(); } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setFailed(true);
    }
  }
  return <section aria-label="Pack opening" className="rounded-xl border border-cyan-300/25 bg-cyan-300/5 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><div><p className="eyebrow">First on the line</p><p className="mt-1 font-bold text-white">{opening.speaker}</p></div>
      <button className="button-secondary" type="button" onClick={() => void toggle()}>{playing ? <Square size={15} /> : <Headphones size={16} />}{playing ? "Stop opening" : "Hear the opening"}</button></div>
    <blockquote className="mt-2 text-sm leading-6 text-slate-200">“{opening.transcript}”</blockquote>
    <p className="mt-1 text-xs text-slate-400" role="status">{failed ? "Audio couldn’t play. The full opening is written above." : "Sample reading · the live caller will improvise."}</p>
    <audio ref={audio} src={opening.src} preload="none" onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => { setFailed(true); setPlaying(false); }} />
  </section>;
}
