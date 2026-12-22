"use client";

import { useEffect } from "react";
import { cardOfProfile, isCompanyAccess, startMessage, welcomeCardOf, type MemberCard, type WelcomeCard } from "@/lib/coffret";
import { useWorkspace } from "@/components/WorkspaceProvider";
import { useCoffretCards, useRememberedCoffret } from "./useCoffret";

// La conversation d'une carte : vide, elle s'ouvre sur l'accueil de l'Expert, affiché tout de suite (écrit à l'avance,
// adressé à l'inscrit dont le prénom a été gardé à l'entrée) ; l'Expert répond au premier message. Chaque nouvelle conversation
// s'ouvre aussi sur cet accueil, jamais sur « Que veux-tu confier à … ? » (Leslie, 22/12). Les 10 jours finis ne ferment
// rien : le décompte n'est qu'un affichage sur la bannière (Leslie, 22/12 : « le décompte doit juste être visuel »).

// Par onglet : la première ouverture n'est datée qu'une fois par profil.
const dated = new Set<string>();

export interface CoffretChat { card: MemberCard | null; welcome: WelcomeCard | null; start: string; pending: boolean }

/** `empty` : la conversation affichée n'a aucun message ; `first` : l'Expert n'en a encore aucune (la carte est ouverte). */
export function useCoffretChat(args: { profile: string | null; empty: boolean; first: boolean }): CoffretChat {
  const { profile, empty, first } = args;
  const cards = useCoffretCards();
  const flagged = useRememberedCoffret();
  const { userEmail, userFirstName } = useWorkspace();
  const card = cardOfProfile(cards, profile);
  const firstName = isCompanyAccess(userEmail) ? userFirstName : null;
  const welcome = card && (card.state === "active" || card.state === "closed") && empty ? welcomeCardOf(card, firstName) : null;
  const opening = Boolean(welcome) && first && card?.state === "active";

  useEffect(() => {
    if (!opening || !profile || dated.has(profile)) return;
    dated.add(profile);
    void fetch("/api/noel/opening", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ profile }), cache: "no-store" }).catch(() => dated.delete(profile));
  }, [opening, profile]);

  return {
    card,
    welcome,
    start: startMessage(firstName || card?.greetName || null),
    // Cartes pas encore lues sur un appareil déjà en mode coffret : rien ne part avant de connaître la carte.
    pending: cards === null && flagged,
  };
}
