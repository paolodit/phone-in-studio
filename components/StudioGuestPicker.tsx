"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { ChannelDialog } from "@/components/ChannelDialog";
import { LiveQueueAdder } from "@/components/LiveQueueAdder";

const Picker = createContext<{ open: boolean; setOpen: (open: boolean) => void } | null>(null);

export function StudioGuestScope({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <Picker.Provider value={{ open, setOpen }}>{children}</Picker.Provider>;
}

export function StudioGuestButton({ children, className }: { children: ReactNode; className: string }) {
  const picker = useContext(Picker);
  return <button type="button" className={className} aria-haspopup="dialog" onClick={() => picker?.setOpen(true)}>{children}</button>;
}

export function StudioGuestPicker({ showId, title, live, queuedCallerIds, onAdded }: {
  showId: string; title: string; live: boolean; queuedCallerIds: string[]; onAdded: () => Promise<void>;
}) {
  const picker = useContext(Picker);
  if (!picker?.open) return null;
  return <ChannelDialog open title={`Add callers to ${title}`} onClose={() => picker.setOpen(false)}>
    <p className="my-3 text-sm text-slate-300">Guests join the end of this channel’s queue. Your mic and recording stay right here.</p>
    <LiveQueueAdder showId={showId} initialCallers={[]} showIsLive={live} queuedCallerIds={queuedCallerIds} onAdded={onAdded} />
    <button type="button" className="button-primary mt-4" onClick={() => picker.setOpen(false)}>Back to Studio</button>
  </ChannelDialog>;
}
