import { ExpertImage } from "@/components/experts/ExpertImage";
import type { CardExpert } from "@/lib/coffret";

// Le décor du coffret : nuit violette, accents or, carte noir et or. Pensé d'abord pour un téléphone (360–430 px).

export const INPUT =
  "h-12 w-full rounded-xl border border-white/20 bg-white/10 px-4 text-[16px] text-white placeholder:text-white/40 outline-none focus:border-[#E8C766] focus:ring-2 focus:ring-[#E8C766]/40 aria-[invalid=true]:border-[#FF8A7A]";
export const GOLD = "text-[#E8C766]";
export const GOLD_BUTTON =
  "inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#F1D98A] to-[#C9A23F] px-5 text-[16px] font-bold text-[#1A1030] shadow-[0_10px_30px_-12px_rgba(232,199,102,.7)] transition-opacity hover:opacity-95 disabled:opacity-60";
export const GHOST_LINK = "inline-flex min-h-11 items-center justify-center rounded-2xl border border-[#E8C766]/50 px-5 text-[15px] font-semibold text-[#F3E3AE] hover:bg-white/5";

export function NoelShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] justify-center overflow-x-hidden bg-[radial-gradient(120%_80%_at_50%_0%,#3B1F7A_0%,#1B0E3D_45%,#0C0620_100%)] px-4 py-6 text-white sm:items-center sm:py-10">
      <main className="flex w-full max-w-[440px] flex-col gap-6">{children}</main>
    </div>
  );
}

/** La carte noir et or : le visage de l'Expert, son nom, son métier et son cadeau. */
export function ExpertCard({ expert, photoUrl, children }: { expert: CardExpert; photoUrl: string | null; children?: React.ReactNode }) {
  return (
    <section className="rounded-[26px] border border-[#E8C766]/40 bg-gradient-to-b from-[#17112B] to-[#0B0716] p-5 shadow-[0_30px_60px_-30px_rgba(0,0,0,.8)]">
      <div className="flex items-center gap-4">
        <span className="relative grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-[#2A1C55] ring-2 ring-[#E8C766]">
          <span aria-hidden className={`font-display text-3xl font-bold ${GOLD}`}>{(expert.name.trim()[0] ?? "?").toUpperCase()}</span>
          {photoUrl && <ExpertImage src={photoUrl} size={80} priority className="absolute inset-0 size-full object-cover" />}
        </span>
        <div className="min-w-0">
          <p className="font-display text-[24px] font-bold leading-tight">{expert.name}</p>
          {expert.role && <p className="text-[14px] text-white/70">{expert.role}</p>}
        </div>
      </div>
      {expert.gift && (
        <p className="mt-4 rounded-2xl bg-white/5 px-4 py-3 text-[15px]">
          <span className={`block text-[12px] font-semibold uppercase tracking-wide ${GOLD}`}>Ton cadeau</span>
          {expert.gift}
        </p>
      )}
      {children}
    </section>
  );
}

export function NoelHeading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <header>
      <p className={`text-[13px] font-semibold uppercase tracking-[0.18em] ${GOLD}`}>Coffret de Noël</p>
      <h1 className="mt-1 font-display text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
      {children ? <p className="mt-2 text-[15px] text-white/80">{children}</p> : null}
    </header>
  );
}
