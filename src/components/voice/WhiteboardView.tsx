"use client";

import { Maximize2, Mic, MicOff, PhoneOff, Presentation } from "lucide-react";
import { cn } from "@/lib/utils";
import { HALO_COLOR, haloOf, tint, type CallPhase } from "@/lib/call-turns";
import { FRAME_LOOK, type Board, type BoardFrame } from "@/lib/whiteboard";
import { Status, Subtitle } from "./CallDialog";
import { faceProps } from "./face";
import type { Caption } from "./useVoiceCall";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * Le tableau blanc d'un appel, plein écran (Leslie, 02/12 : « il faut que ça soit l'appel et qu'il y ait un bouton
 * qui permette de passer à cet écran-là ») : l'appel continue dans la colonne de gauche (en haut sur un téléphone),
 * le tableau que l'Expert remplit prend le reste. « Revenir à l'appel » rend l'écran d'appel habituel.
 */
export function WhiteboardView(p: {
  name: string;
  photoUrl: string | null;
  phase: CallPhase;
  muted: boolean;
  tool: boolean;
  captions: Caption[];
  elapsed: number;
  board: Board | null;
  onMute: () => void;
  onHangUp: () => void;
  onBack: () => void;
}) {
  const halo = haloOf(p.phase, p.muted, p.tool);
  const color = halo ? HALO_COLOR[halo] : null;
  const face = p.photoUrl ? faceProps(p.photoUrl) : null;
  const first = p.name.split(" ")[0];
  const frames = p.board?.frames ?? [];
  const wide = (f: BoardFrame) => f.kind === "calendrier" || f.notes.length > 4;
  return (
    <div role="dialog" aria-modal="true" aria-label={`Tableau blanc, appel avec ${p.name}`} data-whiteboard="" className="fixed inset-0 z-50 flex bg-bg max-sm:flex-col">
      <aside className="flex shrink-0 flex-col items-center gap-3 bg-[color-mix(in_srgb,var(--brand)_30%,#140c26)] px-5 py-5 text-white sm:w-[340px] max-sm:flex-row max-sm:gap-3 max-sm:px-4 max-sm:py-3">
        <span className="relative grid size-[132px] shrink-0 place-items-center max-sm:size-12 sm:mt-4">
          {color && <span aria-hidden className="absolute -inset-2 rounded-full transition-colors duration-300 max-sm:-inset-1" style={{ backgroundColor: tint(color, 0.35), boxShadow: `0 0 0 8px ${tint(color, 0.15)}` }} />}
          <span className="relative grid size-full place-items-center overflow-hidden rounded-full bg-tint text-3xl font-bold text-brand-ink">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {face ? <img {...face} className="size-full object-cover object-[50%_18%]" /> : first.charAt(0)}
          </span>
        </span>
        <div className="flex min-w-0 flex-col items-center text-center max-sm:flex-1 max-sm:items-start max-sm:text-left">
          <p className="font-display text-[20px] font-bold leading-tight max-sm:text-[15px]">{p.name}</p>
          <p className="text-[12px] tabular-nums text-white/60">{clock(p.elapsed)}</p>
          <div className="mt-3 max-sm:hidden [&_[data-call-status]]:bg-white/10 [&_[data-call-status]]:text-white [&_p]:text-white/70">
            <Status phase={p.phase} halo={halo} first={first} reason={null} />
          </div>
          <div className="max-sm:hidden [&_[data-call-subtitle]]:text-white/90 [&_[data-call-subtitle]_span]:text-white/90">
            <Subtitle captions={p.captions} speaking={p.phase === "speaking"} />
          </div>
        </div>
        <div className="mt-auto flex items-center gap-3 max-sm:mt-0 max-sm:gap-2">
          <button
            type="button"
            onClick={p.onMute}
            aria-label={p.muted ? "Réactiver le micro" : "Couper le micro"}
            aria-pressed={p.muted}
            className={cn("grid size-12 place-items-center rounded-full transition-colors max-sm:size-11", p.muted ? "bg-white text-ink" : "bg-white/15 hover:bg-white/25")}
          >
            {p.muted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
          </button>
          <button type="button" onClick={p.onBack} className="inline-flex h-12 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-semibold text-brand-ink max-sm:size-11 max-sm:justify-center max-sm:px-0" aria-label="Revenir à l’appel">
            <Maximize2 className="size-[18px]" />
            <span className="max-sm:hidden">Revenir à l’appel</span>
          </button>
          <button type="button" onClick={p.onHangUp} aria-label="Raccrocher" className="grid size-12 place-items-center rounded-full bg-[#E24848] text-white hover:opacity-90 max-sm:size-11">
            <PhoneOff className="size-5" />
          </button>
        </div>
      </aside>

      <section className="relative min-h-0 min-w-0 flex-1 overflow-y-auto bg-[#fbfaff] bg-[radial-gradient(#dcd6ee_1.2px,transparent_1.2px)] bg-[length:22px_22px] dark:bg-soft dark:bg-[radial-gradient(#3a3550_1.2px,transparent_1.2px)]">
        <header className="sticky top-0 z-10 flex items-center gap-3 px-6 py-4 max-sm:px-4">
          <Presentation className="size-[22px] shrink-0 text-brand-ink" />
          <h2 className="min-w-0 truncate font-display text-[19px] font-bold">{p.board?.title ?? "Tableau blanc"}</h2>
        </header>
        {frames.length === 0 ? (
          <div className="grid h-[70%] place-items-center px-6 text-center">
            <p className="max-w-[340px] text-[15px] text-ink-3">{first} remplit le tableau au fil de l’appel.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 px-6 pb-8 max-sm:px-3 lg:grid-cols-2 2xl:grid-cols-3">
            {frames.map((f) => (
              <Frame key={f.id} frame={f} className={wide(f) ? "lg:col-span-2" : undefined} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function Frame({ frame, className }: { frame: BoardFrame; className?: string }) {
  const look = FRAME_LOOK[frame.kind];
  return (
    <div data-board-frame={frame.kind} className={cn("rounded-[18px] border border-line bg-surface p-3.5 shadow-[0_6px_18px_rgb(48_22_103/0.06)]", className)}>
      <p className="mb-2.5 flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-[0.04em] text-ink-2">
        <span aria-hidden>{look.emoji}</span>
        {frame.title}
      </p>
      {frame.kind === "calendrier" ? (
        <ol className="flex overflow-x-auto pb-1">
          {frame.notes.map((n) => (
            <li key={n.id} className="relative min-w-[110px] flex-1 px-1 pt-5 text-center text-[13px] before:absolute before:inset-x-0 before:top-[6px] before:h-[3px] before:bg-tint-2 after:absolute after:left-1/2 after:top-0 after:size-[13px] after:-translate-x-1/2 after:rounded-full after:bg-brand">
              {n.when && <b className="block text-[13px]">{n.when}</b>}
              {n.text}
            </li>
          ))}
        </ol>
      ) : (
        <ul className="flex flex-wrap gap-2.5">
          {frame.notes.map((n) => (
            <li
              key={n.id}
              data-fresh={n.fresh || undefined}
              className={cn("w-[160px] min-h-[80px] rounded-md p-2.5 text-[13.5px] leading-snug text-[#17112b] shadow-[0_3px_8px_rgb(0_0_0/0.07)] max-sm:w-[calc(50%-5px)]", n.fresh && "outline outline-[2.5px] outline-offset-2 outline-[#8D68FA]")}
              style={{ backgroundColor: look.note }}
            >
              {n.text}
              {(n.by || n.when) && <small className="mt-1.5 block text-[11.5px] text-black/50">{[n.by, n.when].filter(Boolean).join(", ")}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
