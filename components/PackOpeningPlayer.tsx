"use client";

import { useEffect, useRef, useState } from "react";
import { Headphones, RotateCcw, Square } from "lucide-react";
import type { PackOpening } from "@/lib/channel-creation-options";

// All clips are local, scripted readings. A preview never starts a real call.
export function PackOpeningPlayer({ opening, portrait }: { opening: PackOpening; portrait: string }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const answer = choice === null ? null : opening.choices[choice];
  const nextAction = useRef<HTMLButtonElement>(null);
  const moveFocus = useRef(false);
  useEffect(() => {
    if (moveFocus.current) nextAction.current?.focus({ preventScroll: true });
    moveFocus.current = false;
  }, [choice]);

  function stop() {
    const clip = audio.current;
    audio.current = null;
    clip?.pause();
    setPlaying(false);
    setFailed(false);
  }
  useEffect(() => () => { audio.current?.pause(); audio.current = null; }, []);
  function play(src: string) {
    stop();
    const clip = new Audio(src);
    audio.current = clip;
    setPlaying(true);
    clip.onended = () => { if (audio.current === clip) stop(); };
    clip.play().catch(() => {
      if (audio.current === clip) { stop(); setFailed(true); }
    });
  }
  return <section aria-label="Pack opening" className="rounded-xl border border-cyan-300/20 bg-cyan-300/5 p-3 sm:p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-3">
        <img className="h-12 w-12 rounded-full bg-slate-800" alt="" src={portrait} />
        <div><p className="eyebrow">First up · {opening.speaker}</p>
          <p className="mt-0.5 text-xs text-slate-300">Sample call · no mic or credits</p></div>
      </div>
      <button className="button-secondary !px-3" type="button" onClick={() => playing ? stop() : play(answer?.src ?? opening.src)}>
        {playing ? <Square size={14} /> : <Headphones size={16} />}
        {playing ? "Stop audio" : answer ? "Replay reply" : "Hear the opening"}
      </button>
    </div>
    <div aria-live="polite" aria-atomic="true">
      {answer && <p className="mt-2 text-xs font-bold text-cyan-200">You: {answer.ask}</p>}
      <blockquote className="mt-2 text-sm leading-5 text-slate-100">“{answer?.reply ?? opening.transcript}”</blockquote>
      {failed && <p className="mt-1 text-xs text-amber-200">Audio couldn’t play. You can still follow the conversation in text.</p>}
    </div>
    {answer ? <button ref={nextAction} type="button" className="mt-2 inline-flex min-h-9 items-center gap-2 text-sm font-bold text-cyan-200" onClick={() => { stop(); moveFocus.current = true; setChoice(null); }}><RotateCcw size={14} />Try the other question</button>
      : <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-cyan-200">Ask {opening.speaker.split(" ")[0]}</span>
        {opening.choices.map((option, i) => <button key={option.src} ref={i === 0 ? nextAction : undefined} type="button" className="min-h-9 rounded-lg border border-slate-600 bg-slate-900 px-3 py-1.5 text-left text-xs font-bold text-white hover:border-cyan-300" onClick={() => { moveFocus.current = true; setChoice(i); play(option.src); }}>{option.ask}</button>)}
      </div>}
  </section>;
}
