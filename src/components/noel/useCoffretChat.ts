"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { cardOfProfile, openingWait, retryAfterSeconds, type MemberCard } from "@/lib/coffret";
import type { SendSettings } from "@/components/chat/useChat";
import { useCoffretCards, useRememberedCoffret } from "./useCoffret";

// La conversation d'une carte : à la première ouverture, l'Expert écrit le premier (le message d'ouverture rendu par le
// back-office, envoyé comme un tour normal) ; une carte fermée se lit sans écrire.

type Opening = "writing" | "done" | "failed";
// Par profil et par onglet : une ouverture en cours ou faite n'est jamais redemandée, même si le chat se remonte.
const openings = new Map<string, Opening>();
const listeners = new Set<() => void>();
const setOpening = (profile: string, s: Opening | null) => {
  if (s) openings.set(profile, s);
  else openings.delete(profile);
  for (const fn of listeners) fn();
};

type Send = (text: string, settings?: SendSettings) => void;

export interface CoffretChat { card: MemberCard | null; closed: boolean; writing: boolean; failed: boolean; retry: () => void; pending: boolean }

export function useCoffretChat(args: { profile: string | null; empty: boolean; send: Send }): CoffretChat {
  const { profile, empty, send } = args;
  const cards = useCoffretCards();
  const flagged = useRememberedCoffret();
  const card = cardOfProfile(cards, profile);
  // Le n° de la demande pour ce profil (0 : pas encore due) ; « Réessayer » l'avance.
  const [round, setRound] = useState<{ p: string | null; n: number }>({ p: null, n: 0 });
  const n = round.p === profile ? round.n : 0;
  const [, rerender] = useReducer((x: number) => x + 1, 0);
  const sendRef = useRef(send);
  sendRef.current = send;
  const due = Boolean(card && card.state === "active" && empty && profile);

  useEffect(() => {
    listeners.add(rerender);
    return () => void listeners.delete(rerender);
  }, []);
  useEffect(() => {
    if (due) setRound((r) => (r.p === profile && r.n ? r : { p: profile, n: 1 }));
  }, [due, profile]);

  useEffect(() => {
    if (!profile || !n) return;
    const now = openings.get(profile);
    if (now === "writing" || now === "done") return;
    setOpening(profile, "writing");
    let live = true;
    let sent = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const failed = (attempt: number, retryAfterS: number | null) => {
      sent = false;
      if (!live) return setOpening(profile, null);
      const wait = openingWait(attempt, retryAfterS);
      if (wait === null) return setOpening(profile, "failed");
      timer = setTimeout(() => void ask(attempt + 1), wait);
    };
    const ask = async (attempt: number) => {
      let input: unknown;
      try {
        const res = await fetch("/api/noel/opening", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile }), cache: "no-store" });
        if (!live) return;
        if (!res.ok) return failed(attempt, retryAfterSeconds(res.headers.get("Retry-After")));
        input = ((await res.json()) as { input?: unknown }).input;
      } catch {
        return failed(attempt, null);
      }
      if (!live) return;
      // Plus de message : l'Expert a déjà écrit, ou la fenêtre de 15 min est passée.
      if (typeof input !== "string") return setOpening(profile, "done");
      sent = true;
      sendRef.current(input, { onOutcome: (o) => (o.ok ? setOpening(profile, "done") : o.stopped ? setOpening(profile, "failed") : failed(attempt, o.retryAfterS)) });
    };
    void ask(1);
    return () => {
      live = false;
      clearTimeout(timer);
      // Pas encore envoyé (StrictMode, page quittée) : la prochaine monture redemande.
      if (!sent && openings.get(profile) === "writing") setOpening(profile, null);
    };
  }, [profile, n]);

  const retry = useCallback(() => setRound((r) => ({ p: profile, n: (r.p === profile ? r.n : 0) + 1 })), [profile]);
  const opening = profile ? openings.get(profile) ?? null : null;
  return {
    card,
    closed: card?.state === "closed",
    writing: Boolean(card && (opening === "writing" || (due && !opening))),
    failed: opening === "failed",
    retry,
    // Cartes pas encore lues sur un appareil déjà en mode coffret : rien ne part avant de savoir si la carte est fermée.
    pending: cards === null && flagged,
  };
}
