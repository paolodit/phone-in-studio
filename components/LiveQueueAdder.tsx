"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Check, Dice5, Plus, Search } from "lucide-react";
import type { GuestPreview } from "@/lib/channel-creation-options";

type CallerOption = { id: string; firstName: string; surnameInitial: string | null; issueHeadline: string };
type Pick = GuestPreview & { packId: string; packName: string };
type Status = "loading" | "ready" | "error";
const emptyIds: string[] = [];

export function LiveQueueAdder({ showId, ...props }: {
  showId: string; initialCallers: CallerOption[]; showIsLive: boolean; queuedCallerIds?: string[]; onAdded?: () => Promise<void>;
}) {
  return <GuestShelf key={showId} showId={showId} {...props} />;
}

function GuestShelf({ showId, initialCallers, showIsLive, queuedCallerIds = emptyIds, onAdded }: Parameters<typeof LiveQueueAdder>[0]) {
  const router = useRouter();
  const [callers, setCallers] = useState(initialCallers);
  const [picks, setPicks] = useState<Pick[]>([]);
  const [view, setView] = useState<"discover" | "library" | null>(null);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState<string | null>(null);
  const [queued, setQueued] = useState(new Set(queuedCallerIds));
  const [message, setMessage] = useState("");
  const [loadStatus, setLoadStatus] = useState<Status>(initialCallers.length ? "ready" : "loading");
  const [pickStatus, setPickStatus] = useState<Status>("loading");
  const otherTab = onAdded ? { target: "_blank", rel: "noopener" } : {};
  const endpoint = `/api/shows/${showId}/queue`;
  useEffect(() => { setQueued(new Set(queuedCallerIds)); }, [queuedCallerIds]);
  const discover = view === "discover" || (!view && loadStatus === "ready" && callers.every(c => queued.has(c.id)));
  const refreshCallers = useCallback(async () => {
    try {
      const response = await fetch("/api/callers/approved", { cache: "no-store" });
      if (!response.ok) throw new Error();
      setCallers(await response.json() as CallerOption[]); setLoadStatus("ready");
    } catch { setLoadStatus("error"); }
  }, []);
  useEffect(() => {
    void refreshCallers();
    if (!showIsLive) return;
    const interval = window.setInterval(() => void refreshCallers(), 4_000);
    return () => window.clearInterval(interval);
  }, [refreshCallers, showIsLive]);

  const [reload, setReload] = useState(0);
  useEffect(() => {
    if (!discover) return;
    const controller = new AbortController();
    setPickStatus("loading");
    fetch(endpoint, { signal: controller.signal, cache: "no-store" }).then(async response => {
      if (!response.ok) throw new Error();
      const list: Pick[] = await response.json();
      if (!controller.signal.aborted) { setPicks(list); setPickStatus("ready"); }
    }).catch(() => { if (!controller.signal.aborted) setPickStatus("error"); });
    return () => controller.abort();
  }, [endpoint, discover, reload]);

  async function addCaller(caller: CallerOption | Pick) {
    if (adding) return;
    const curated = "packId" in caller;
    const source = curated ? { packId: caller.packId, guestId: caller.id } : { callerId: caller.id };
    const name = curated ? caller.name : caller.firstName;
    setView(curated ? "discover" : "library");
    setAdding(caller.id);
    setMessage(`Adding ${name}…`);
    try {
      const response = await fetch(endpoint, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(source),
      });
      const data = await response.json() as { error?: string; callerId: string };
      if (!response.ok) throw new Error(data.error ?? "Unable to add caller.");
      setQueued(current => new Set([...current, data.callerId]));
      setMessage(`${name} added to the end of the running order.`);
      if (curated) {
        if (suggestions.length === 1) setQuery(current => current === query ? "" : current);
        setSpotlight(null);
        setPicks(current => current.filter(guest => guest !== caller));
        void refreshCallers();
      }
      if (onAdded) void onAdded().catch(() => setMessage(`${name} added. Reopen Studio if the queue hasn’t refreshed.`));
      else router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Unable to add caller."); }
    finally { setAdding(null); }
  }

  const search = query.trim().toLowerCase();
  const matches = callers.filter(c => `${c.firstName} ${c.surnameInitial ?? ""} ${c.issueHeadline}`.toLowerCase().includes(search))
    .sort((a, b) => Number(queued.has(a.id)) - Number(queued.has(b.id)) || a.firstName.localeCompare(b.firstName));
  const suggestions = picks.filter(c => `${c.name} ${c.packName} ${c.headline} ${c.personality}`.toLowerCase().includes(search));
  const [spotlight, setSpotlight] = useState<Pick | null>(null);
  const featured = spotlight && suggestions.includes(spotlight) ? spotlight : suggestions[0];
  function shuffle() {
    const rest = suggestions.filter(item => item !== featured);
    setSpotlight(rest[Math.floor(Math.random() * rest.length)]);
  }

  return <section className={onAdded ? "" : "panel panel-pad h-fit"}>
    {!onAdded && <p className="eyebrow mb-3">{showIsLive ? "Live producer lane" : "Build your line-up"}</p>}
    <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-950 p-1">
      {(["library", "discover"] as const).map(tab => <button key={tab} type="button" disabled={!!adding} aria-pressed={discover === (tab === "discover")}
        onClick={() => { setView(tab); setQuery(""); setMessage(""); }}
        className="min-h-10 rounded-lg px-1 text-sm font-bold text-slate-300 hover:text-white aria-pressed:bg-slate-700 aria-pressed:text-cyan-200">
        {tab === "library" ? "My callers" : "Discover guests"}
      </button>)}
    </div>
    <label className="relative mt-3 block"><span className="sr-only">Find a ready caller</span>
      <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
      <input className="field !pl-9" type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder={discover ? "Name, pack or story…" : "Name or topic…"} />
    </label>
    {message && <p className="mt-2 rounded-lg bg-cyan-400/5 p-2 text-sm text-cyan-100" role="status">{message}</p>}
    {discover ? <>
      {pickStatus === "error" ? <button className="button-secondary mt-2" type="button" onClick={() => setReload(n => n+1)}>Retry guest list</button>
        : pickStatus === "loading" ? <p className="py-4 text-sm" role="status">Finding fresh guests…</p>
        : !featured ? <p className="py-4 text-sm text-slate-300">{picks.length ? "No matches. Try another name or pack." : "You’ve booked every pack guest. Try your library or build a new caller."}</p>
        : <>
          <div className="mt-3 rounded-xl border border-violet-300/25 bg-violet-400/10 p-3">
            <div className="flex items-center gap-3" aria-live="polite">
              <img src={featured.portrait} alt="" className="h-14 w-14 shrink-0 rounded-xl" />
              <div><p className="text-xs font-bold text-violet-200">{featured.packName}</p><p className="font-bold text-white">{featured.name}</p></div>
            </div>
            <p className="mt-2 text-base font-bold leading-5 text-white">{featured.headline}</p>
            <p className="mt-1 text-xs leading-5 text-slate-300">{featured.personality}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" className="button-primary flex-1 !px-2" disabled={!!adding} onClick={() => void addCaller(featured)}><Plus size={16} />Add {featured.name.split(" ")[0]}</button>
              {suggestions.length > 1 && <button type="button" disabled={!!adding} onClick={shuffle} className="button-secondary !px-3"><Dice5 size={16}/>Shuffle</button>}
            </div>
          </div>
          <p className="mt-2 text-xs leading-5 text-slate-400">Only guests you add are copied into your library.</p>
          <ul className="mt-1 max-h-44 divide-y divide-slate-800 overflow-y-auto">
            {suggestions.filter(item => item !== featured).map(item => <li key={item.packId + item.id} className="flex items-center gap-2 py-2">
              <button type="button" onClick={() => setSpotlight(item)} disabled={!!adding} className="flex min-w-0 flex-1 items-center gap-3 text-left text-xs leading-4 text-slate-300 hover:text-cyan-200">
                <img src={item.portrait} alt="" className="h-9 w-9 rounded-full" />
                <span><strong className="mb-0.5 block text-sm text-white">{item.name}</strong>{item.headline}</span>
              </button>
              <button type="button" aria-label={`Add to show: ${item.name}`} disabled={!!adding} className="button-secondary !px-3" onClick={() => void addCaller(item)}><Plus size={16}/></button>
            </li>)}
          </ul>
        </>}
    </> : <>
      <ul className="mt-3 max-h-72 divide-y divide-slate-800 overflow-y-auto">
        {matches.map(caller => <li key={caller.id} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1"><Link {...otherTab} href={`/callers/${caller.id}?show=${showId}`} className="text-sm font-bold text-white hover:text-cyan-200">{caller.firstName} {caller.surnameInitial}</Link><p className="mt-1 line-clamp-2 text-xs leading-4 text-slate-400">{caller.issueHeadline}</p></div>
          <button type="button" onClick={() => void addCaller(caller)} disabled={!!adding || queued.has(caller.id)} className="button-secondary !px-3" aria-label={`${queued.has(caller.id) ? "In show:" : "Add to show:"} ${caller.firstName}`}>{queued.has(caller.id) ? <Check size={16}/> : adding === caller.id ? "…" : <Plus size={16}/>}</button>
        </li>)}
        {!matches.length && <li className="py-5 text-sm text-slate-400">{loadStatus === "loading" ? "Loading ready callers…" : loadStatus === "error" ? "Couldn’t load the caller library." : "No ready callers match. Try Discover guests."}</li>}
      </ul>
      {loadStatus === "error" && <button className="button-secondary" type="button" onClick={() => void refreshCallers()}>Retry library</button>}
    </>}
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3"><Link {...otherTab} href={`/callers?show=${showId}`} className="text-xs font-bold text-cyan-200">Browse all callers {onAdded ? "↗" : "→"}</Link><Link {...otherTab} href={`/callers/develop?show=${encodeURIComponent(showId)}`} className="text-xs font-bold text-slate-300">Build with AI{onAdded ? " ↗" : ""}</Link></div>
  </section>;
}
