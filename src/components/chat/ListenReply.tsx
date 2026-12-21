"use client";

import { useState, useSyncExternalStore } from "react";
import { Loader2, Square, Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { listenChunks, listenText } from "@/lib/listen-text";
import { toast } from "sonner";
import { useExpertsIfAny } from "@/components/experts/ExpertsProvider";

// « Écouter » sous une réponse : le back-office la lit avec la voix de l'expert (MP3). Une lecture à la
// fois ; les derniers MP3 restent en mémoire pour réécouter sans relire ni repayer. Le texte part en morceaux : le
// premier, court, sonne vite pendant que la suite se prépare (Leslie, 21/12) ; un conte se lit sans l'intro ni les
// consignes autour (`listenText`).

const SILENCE = "data:audio/wav;base64,UklGRkQDAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSADAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";
const KEPT = 24;
const cache = new Map<string, string>();
let current: { audio: HTMLAudioElement; key: string } | null = null;
let unavailable = false;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));

function stop() {
  current?.audio.pause();
  current = null;
  changed();
}

function keep(key: string, url: string) {
  cache.set(key, url);
  for (const [k, u] of cache) {
    if (cache.size <= KEPT) break;
    cache.delete(k);
    URL.revokeObjectURL(u);
  }
}

async function fetchAudio(text: string, expert: string | null): Promise<string> {
  const key = `${expert ?? ""}|${text}`;
  const known = cache.get(key);
  if (known) return known;
  const res = await fetch("/api/voice/speak", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text, expert }) });
  if (!res.ok) {
    const message = ((await res.json().catch(() => null)) as { error?: { message?: string } } | null)?.error?.message;
    if (res.status === 404) unavailable = true;
    throw new Error(res.status === 404 ? "La lecture à voix haute n’est pas disponible." : message ?? "La réponse n’a pas pu être lue. Réessayez.");
  }
  const url = URL.createObjectURL(await res.blob());
  keep(key, url);
  return url;
}

export function ListenReply({ text, agentId, profile }: { text: string; agentId: string; profile: string | null }) {
  const experts = useExpertsIfAny();
  const expert = experts.find((e) => e.agentId === agentId && e.profileId === profile)?.catalogueKey ?? null;
  const key = `${expert ?? ""}|${text}`;
  const playing = useSyncExternalStore(subscribe, () => current?.key === key, () => false);
  const off = useSyncExternalStore(subscribe, () => unavailable, () => false);
  const [loading, setLoading] = useState(false);
  if (off) return null;

  async function listen() {
    if (playing) return stop();
    stop();
    // Safari ne joue qu'un son lancé par le geste : l'élément est débloqué ici, avant d'attendre le MP3.
    const audio = new Audio(SILENCE);
    audio.play().catch(() => undefined);
    current = { audio, key };
    changed();
    setLoading(true);
    const chunks = listenChunks(listenText(text));
    const mine = () => current?.audio === audio;
    try {
      let next = fetchAudio(chunks[0], expert);
      for (let i = 0; i < chunks.length; i++) {
        const url = await next;
        if (!mine()) return;
        // La suite se prépare pendant que ce morceau sonne.
        if (i + 1 < chunks.length) {
          next = fetchAudio(chunks[i + 1], expert);
          next.catch(() => undefined);
        }
        audio.src = url;
        setLoading(false);
        await audio.play();
        await new Promise<void>((done) => {
          audio.onended = () => done();
          audio.onpause = () => !audio.ended && done();
        });
        if (!mine()) return;
      }
      stop();
    } catch (e) {
      if (mine()) stop();
      if (unavailable) changed();
      toast.error(e instanceof Error && e.message ? e.message : "La réponse n’a pas pu être lue. Réessayez.");
    } finally {
      setLoading(false);
    }
  }

  // En lecture, le bouton devient une pastille colorée qui dit « Arrêter » (Leslie, 21/12 : le carré seul ne se comprenait pas).
  const label = playing ? "Arrêter la lecture" : "Écouter la réponse";
  return (
    <button
      type="button"
      onClick={() => void listen()}
      aria-label={label}
      title={label}
      aria-pressed={playing}
      className={cn(
        "-mb-2 mt-0.5 flex h-11 items-center justify-center rounded-lg",
        playing ? "gap-1.5 px-1" : "w-11 text-ink-3 hover:bg-surface hover:text-ink"
      )}
    >
      {playing ? (
        <span className="flex h-8 items-center gap-1.5 rounded-full bg-brand px-3 text-[13px] font-semibold text-on-brand">
          {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> : <Square className="h-3 w-3" fill="currentColor" strokeWidth={0} aria-hidden />}
          {loading ? "Préparation…" : "Arrêter"}
        </span>
      ) : (
        <Volume2 className="h-4 w-4" />
      )}
    </button>
  );
}
