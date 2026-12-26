"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import type { WelcomeCard } from "@/lib/coffret";
import { ExpertImage } from "@/components/experts/ExpertImage";

// La carte d'accueil d'une conversation vide du coffret (Leslie, 21/12) : un seul accueil, festif, puis un bouton
// qui lance la conversation ; l'Expert répond par ses choix, sans se représenter.
export function CoffretWelcome({ welcome, photoUrl, name, onStart }: { welcome: WelcomeCard; photoUrl: string | null; name: string; onStart: () => void }) {
  const [started, setStarted] = useState(false);
  return (
    <div data-coffret-welcome className="w-full max-w-[560px] shrink-0 overflow-hidden rounded-[26px] border border-[#EFE7D2] bg-surface shadow-[0_18px_50px_rgba(31,60,40,0.14)] dark:border-line">
      {/* Ordinateur : la bande verte et la photo au centre. Téléphone : photo et vœux sur une ligne, pour que « Commencer »
          tienne sur le premier écran. */}
      <div className="relative hidden h-[112px] bg-gradient-to-br from-[#1F6B46] to-[#2F8A5A] sm:block" aria-hidden>
        <span className="absolute inset-x-0 bottom-3 text-center text-[13px] tracking-[0.6em] text-white/35">❄ ❄ ❄ ❄ ❄ ❄</span>
      </div>
      <div className="h-1.5 bg-gradient-to-r from-[#1F6B46] to-[#2F8A5A] sm:hidden" aria-hidden />
      <div className="px-4 pb-4 pt-4 sm:px-9 sm:pb-8 sm:pt-0">
        <div className="flex items-center gap-3 sm:-mt-[70px] sm:flex-col sm:gap-4">
          <span className="relative size-[60px] shrink-0 overflow-hidden rounded-full border-[3px] border-[#F2C14E] bg-surface shadow-[0_6px_14px_rgba(0,0,0,0.15)] sm:size-[124px] sm:border-[5px]">
            {photoUrl ? (
              <ExpertImage src={photoUrl} size={128} className="absolute inset-0 size-full object-cover object-[50%_20%]" />
            ) : (
              <span className="grid size-full place-items-center font-display text-2xl font-bold text-[#1F6B46] sm:text-4xl">{name.trim()[0] ?? "?"}</span>
            )}
          </span>
          <h1 className="font-display text-[22px] font-extrabold leading-tight text-[#1F6B46] dark:text-[#7FD3A4] sm:text-center sm:text-[32px]">{welcome.hello}</h1>
        </div>
        <div className="sm:text-center">
        <p className="mt-3 text-[15px] font-semibold leading-snug text-ink sm:mt-2 sm:text-[17px]">{welcome.who}</p>
        <p className="mt-1.5 text-[14px] leading-normal sm:mt-2 sm:leading-relaxed text-ink-2 sm:text-[16px]">{welcome.daily}</p>
        <div className="mt-4 flex items-start gap-3 rounded-2xl sm:mt-5 border-[1.5px] border-dashed border-[#E0B23F] bg-[#FFF7E3] px-4 py-3 text-left dark:bg-[#3A3220]">
          <span className="text-[24px] leading-none" aria-hidden>🎁</span>
          <span>
            <span className="block text-[11px] font-bold tracking-[0.08em] text-[#A5781A] dark:text-[#E8C766]">TON CADEAU</span>
            <span className="block text-[14px] font-medium leading-snug text-ink sm:text-[15.5px]">{welcome.offer}</span>
          </span>
        </div>
        <button
          type="button"
          disabled={started}
          onClick={() => {
            setStarted(true);
            onStart();
          }}
          className="mt-4 flex min-h-[50px] sm:mt-5 sm:min-h-[52px] w-full items-center justify-center gap-2 rounded-full bg-[#E0463A] px-5 text-[16px] font-bold text-white shadow-[0_8px_18px_rgba(224,70,58,0.3)] transition hover:bg-[#C93A2F] disabled:opacity-80"
        >
          {started ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <span aria-hidden>✨</span>}
          {welcome.start}
        </button>
        <p className="mt-3 text-center text-[13px] text-ink-3">Tu peux aussi écrire, parler 🎙️ ou appeler 📞</p>
        </div>
      </div>
    </div>
  );
}
