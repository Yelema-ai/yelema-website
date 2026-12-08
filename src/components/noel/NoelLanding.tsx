"use client";

import { useState } from "react";
import type { CoffretCard } from "@/lib/coffret";
import { NoelCodeForm } from "./NoelCodeForm";
import { NoelRegister } from "./NoelRegister";
import { ExpertCard, GOLD, GOLD_BUTTON, NoelHeading, NoelShell } from "./NoelShell";

// L'accueil d'une carte : l'événement (commun aux 6 cartes), puis l'Expert de la carte qui se présente, puis le portail.
export function NoelLanding({ card, photoUrl }: { card: CoffretCard; photoUrl: string | null }) {
  const [register, setRegister] = useState(false);
  return (
    <NoelShell>
      {register ? (
        <NoelRegister onBack={() => setRegister(false)} />
      ) : (
        <>
          <NoelCodeForm compact />
          <NoelHeading title="Le coffret de Noël Yelema">
            6 Experts offerts à ton entreprise, 10 jours chacun. Inscris-la ici : tu reçois un code par Expert, à utiliser toi-même ou à offrir à un collègue.
          </NoelHeading>
          <ExpertCard expert={card} photoUrl={photoUrl}>
            <p className="mt-4 text-[15px] leading-relaxed text-white/85">« {card.intro} »</p>
          </ExpertCard>
          <button type="button" onClick={() => setRegister(true)} className={GOLD_BUTTON}>Recevoir mes 6 Experts</button>
        </>
      )}
      <p className={`text-center text-[12px] ${GOLD} opacity-80`}>Yelema · Coffret de Noël 2026</p>
    </NoelShell>
  );
}
