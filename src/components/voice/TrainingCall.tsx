"use client";

import { useMemo } from "react";
import { Activity, Check, Mic, MicOff, PhoneOff, RotateCcw, Target, X, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CallPhase } from "@/lib/call-turns";
import { DECORS, DIFFICULTY_LABEL, liveOf, type Live, type TrainingChoice } from "@/lib/training";
import { inCallPhase } from "./CallDialog";
import type { Caption } from "./useVoiceCall";

const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/**
 * L'appel d'entraînement (Leslie, 02/12) : le client en grand dans son décor, ses phrases en sous-titres, et à
 * droite ce que le membre fait de bien ou de moins bien, en direct. Le client est joué par l'Expert. À la fin,
 * le bilan reste à l'écran avec « Rejouer ».
 */
export function TrainingCall(p: {
  scenario: TrainingChoice;
  phase: CallPhase;
  muted: boolean;
  captions: Caption[];
  elapsed: number;
  /** Ms du décroché, pour dater les phrases. */
  answeredAt: number | null;
  reason: string | null;
  onMute: () => void;
  onHangUp: () => void;
  onReplay: () => void;
  onClose: () => void;
}) {
  const { persona } = p.scenario;
  const decor = DECORS[persona.decor];
  const inCall = inCallPhase(p.phase);
  const t0 = p.answeredAt ?? Date.now();
  const lines = useMemo(() => p.captions.map((c) => ({ who: c.who, text: c.text, at: Math.max(0, Math.round((c.at - t0) / 1000)) })), [p.captions, t0]);
  const live = useMemo(() => liveOf(lines, persona.objections, p.elapsed), [lines, persona.objections, p.elapsed]);
  const said = p.captions.filter((c) => c.who === "expert").at(-1)?.text ?? "";
  const speaking = p.phase === "speaking";
  const ended = p.phase === "ended" || p.phase === "unreachable";
  const status = p.phase === "connecting" ? "Ça sonne…" : p.phase === "reconnecting" ? "Reconnexion…" : p.muted ? "Micro coupé" : speaking ? `${persona.name} parle` : p.phase === "thinking" ? `${persona.name} réfléchit…` : "À vous";

  return (
    <div role="dialog" aria-modal="true" aria-label={`Entraînement avec ${persona.name}`} data-training-call="" className="fixed inset-0 z-50 grid bg-[#0f0b1d] lg:grid-cols-[1fr_420px]">
      <div className="relative min-h-0 overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={decor.src} alt="" className={cn(
            "absolute inset-0 size-full object-cover transition-[filter,transform] duration-[1800ms] ease-out motion-reduce:transition-none",
            speaking ? "scale-[1.045]" : "scale-100",
            p.phase === "listening" && "brightness-[.82]",
            (p.phase === "connecting" || ended) && "brightness-50 grayscale-[40%]"
          )} style={{ objectPosition: decor.focus }} />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(10,6,20,.55)_0,rgba(10,6,20,0)_22%,rgba(10,6,20,0)_50%,rgba(10,6,20,.88)_100%)]" />

        <div className="absolute inset-x-5 top-4 flex flex-wrap items-center gap-2 text-white max-sm:inset-x-3">
          <span className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-bold", inCall ? "bg-[#d23c30]/90" : "bg-white/20")}>
            <i className={cn("size-2 rounded-full bg-white", inCall && p.phase !== "connecting" && "animate-pulse")} />
            {inCall ? `EN DIRECT ${clock(p.elapsed)}` : `Terminé, ${clock(p.elapsed)}`}
          </span>
          <Chip>
            {p.scenario.label}, {DIFFICULTY_LABEL[p.scenario.difficulty]}
          </Chip>
          {p.scenario.goal && (
            <Chip className="ml-auto max-md:hidden">
              <Target className="size-3.5" />
              Objectif : {p.scenario.goal}
            </Chip>
          )}
        </div>

        <div className="absolute left-6 bottom-[200px] text-white max-sm:bottom-[330px] max-sm:left-4">
          <p className="flex items-center gap-2.5 font-display text-[30px] font-bold leading-tight max-sm:text-[24px]">
            {persona.name}
            {speaking && <Bars />}
          </p>
          <p className="text-[15px] text-white/85">{[persona.role, persona.place].filter(Boolean).join(", ")}</p>
        </div>

        <p aria-live="polite" className={cn("absolute bottom-[100px] left-1/2 w-[84%] -translate-x-1/2 text-center font-medium text-white [text-shadow:0_2px_12px_rgba(0,0,0,.6)] max-sm:bottom-[172px] max-sm:line-clamp-4 max-sm:w-[92%]", said ? "text-[22px] leading-snug max-sm:text-[16px]" : "text-[15px] text-white/70")}>
          {ended && p.elapsed > 0
            ? `${live.objections.filter((o) => o.state === "traitee").length} objection${live.objections.filter((o) => o.state === "traitee").length > 1 ? "s" : ""} traitée${live.objections.filter((o) => o.state === "traitee").length > 1 ? "s" : ""} sur ${live.objections.length}, score ${live.score} sur 100`
            : said
              ? `« ${said} »`
              : status}
        </p>

        {/* Téléphone : les trois chiffres et le dernier conseil au-dessus des boutons. */}
        <div className="absolute inset-x-3 top-14 flex gap-2 lg:hidden">
          <Small value={String(live.score)} label={live.trend ? `score ${live.trend > 0 ? "▲" : "▼"} ${Math.abs(live.trend)}` : "score"} />
          <Small value={`${live.objections.filter((o) => o.state === "traitee").length} / ${live.objections.length}`} label="objections" />
          <Small value={`${live.memberShare} %`} label="vous parlez" warn={live.memberShare > 65} />
        </div>
        {live.tips.at(-1) && (
          <div className="absolute inset-x-3 bottom-[96px] lg:hidden">
            <Tip tip={live.tips.at(-1)!} />
          </div>
        )}

        <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-3">
          {inCall ? (
            <>
              <RoundButton onClick={p.onMute} label={p.muted ? "Réactiver le micro" : "Couper le micro"} pressed={p.muted} className={p.muted ? "bg-white text-ink" : undefined}>
                {p.muted ? <MicOff className="size-5" /> : <Mic className="size-5" />}
              </RoundButton>
              <button type="button" onClick={p.onHangUp} className="inline-flex h-[52px] items-center gap-2 rounded-full bg-[#d23c30] px-5 text-[15px] font-semibold text-white">
                <PhoneOff className="size-5" />
                Raccrocher
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={p.onClose} className="inline-flex h-[52px] items-center gap-2 rounded-full border border-white/25 bg-white/15 px-5 text-[15px] font-semibold text-white backdrop-blur">
                <X className="size-5" />
                Fermer
              </button>
              <button type="button" onClick={p.onReplay} className="inline-flex h-[52px] items-center gap-2 rounded-full bg-white px-5 text-[15px] font-semibold text-brand-ink">
                <RotateCcw className="size-5" />
                Rejouer
              </button>
            </>
          )}
        </div>
      </div>

      <aside className="flex min-h-0 flex-col gap-3.5 overflow-y-auto bg-surface px-5 py-5 max-lg:hidden">
        <Head icon={Activity}>{ended ? "Bilan" : "En direct"}</Head>
        {p.phase === "unreachable" && p.reason && <p className="text-[14px] text-ko">{p.reason}</p>}
        <Score live={live} />
        <Card title="Objections">
          {live.objections.length === 0 ? (
            <p className="text-[13.5px] text-ink-3">Aucune objection prévue.</p>
          ) : (
            live.objections.map((o) => (
              <div key={o.text} className={cn("flex items-center gap-2.5 py-1.5 text-[14px]", o.state === "maintenant" && "font-bold")}>
                <span className={cn("grid size-[22px] shrink-0 place-items-center rounded-full text-white", o.state === "traitee" ? "bg-ok" : o.state === "maintenant" ? "bg-[#E95B0F]" : "bg-line")}>
                  {o.state === "traitee" ? <Check className="size-3.5" /> : o.state === "maintenant" ? <Zap className="size-3" /> : null}
                </span>
                <span className={cn("min-w-0 flex-1", o.state === "attente" && "text-ink-3")}>« {o.text} »</span>
                {o.state !== "attente" && <small className={cn("text-[12px]", o.state === "maintenant" ? "text-[#E95B0F]" : "text-ink-3")}>{o.state === "traitee" ? "traitée" : ended ? "à retravailler" : "maintenant"}</small>}
              </div>
            ))
          )}
        </Card>
        <Card>
          <Meter label="Vous parlez" value={live.memberShare} text={`${live.memberShare} %`} color={live.memberShare > 65 ? "#E95B0F" : "var(--ok)"} />
          <Meter label="Questions" value={Math.min(100, live.questions * 15)} text={String(live.questions)} color="#8D68FA" />
        </Card>
        <div className="flex flex-col gap-2">
          {live.tips.map((t) => (
            <Tip key={`${t.at}-${t.text}`} tip={t} />
          ))}
        </div>
      </aside>
    </div>
  );
}

function Score({ live }: { live: Live }) {
  return (
    <div className="flex items-center gap-4">
      <div className="grid size-[104px] shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(#8D68FA 0 ${live.score}%, var(--tint) ${live.score}% 100%)` }}>
        <div className="grid size-[80px] place-items-center rounded-full bg-surface text-center">
          <div>
            <b className="block font-display text-[30px] leading-none text-brand-ink">{live.score}</b>
            <span className="text-[11px] text-ink-3">sur 100</span>
          </div>
        </div>
      </div>
      <p className="text-[14px] leading-snug text-ink-2">
        {live.trend !== 0 && <b className={live.trend > 0 ? "text-ok" : "text-ko"}>{`${live.trend > 0 ? "▲ +" : "▼ "}${live.trend}`} sur la dernière minute</b>}
      </p>
    </div>
  );
}

function Tip({ tip }: { tip: Live["tips"][number] }) {
  return (
    <div className={cn("flex items-start gap-2.5 rounded-xl px-3 py-2 text-[13.5px] leading-snug", tip.tone === "ok" ? "bg-ok-pale" : tip.tone === "warn" ? "bg-[#fdf0e8]" : "bg-tint")}>
      <time className="w-9 shrink-0 pt-px text-[12px] text-ink-3">{clock(tip.at)}</time>
      <span className="text-ink">
        {tip.tone === "ok" ? "✅ " : tip.tone === "warn" ? "⚠️ " : "💡 "}
        {tip.text}
      </span>
    </div>
  );
}

function Meter({ label, value, text, color }: { label: string; value: number; text: string; color: string }) {
  return (
    <div className="my-1.5 flex items-center gap-2.5 text-[13.5px]">
      <span className="w-[92px] shrink-0 text-ink-2">{label}</span>
      <span className="h-2 flex-1 overflow-hidden rounded-full bg-tint">
        <span className="block h-full rounded-full transition-[width] duration-500" style={{ width: `${value}%`, backgroundColor: color }} />
      </span>
      <b className="w-11 shrink-0 text-right" style={{ color }}>
        {text}
      </b>
    </div>
  );
}

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-line px-3.5 py-3">
      {title && <p className="mb-1 text-[12px] font-bold uppercase tracking-[0.06em] text-ink-3">{title}</p>}
      {children}
    </div>
  );
}

function Head({ icon: Icon, children }: { icon: typeof Activity; children: React.ReactNode }) {
  return (
    <p className="flex items-center gap-2 text-[12.5px] font-bold uppercase tracking-[0.06em] text-ink-3">
      <Icon className="size-4" />
      {children}
    </p>
  );
}

function Chip({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[13px] font-semibold text-white backdrop-blur", className)}>{children}</span>;
}

function Small({ value, label, warn }: { value: string; label: string; warn?: boolean }) {
  return (
    <div className="flex-1 rounded-xl bg-white/95 px-2 py-1.5 text-center">
      <b className={cn("block font-display text-[19px] leading-tight", warn ? "text-[#E95B0F]" : "text-brand-ink")}>{value}</b>
      <span className="text-[11px] text-ink-2">{label}</span>
    </div>
  );
}

function RoundButton({ onClick, label, pressed, className, children }: { onClick: () => void; label: string; pressed?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} aria-pressed={pressed} className={cn("grid size-[52px] place-items-center rounded-full border border-white/20 bg-white/15 text-white backdrop-blur", className)}>
      {children}
    </button>
  );
}

function Bars() {
  return (
    <span aria-hidden className="flex h-[18px] items-end gap-[3px]">
      {[8, 16, 11, 18, 7].map((h, i) => (
        <i key={i} className="call-breathe w-1 rounded-sm bg-[#C5C4FF]" style={{ height: h, animationDelay: `${i * 120}ms` }} />
      ))}
    </span>
  );
}
