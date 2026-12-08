import { notFound } from "next/navigation";
import { authViaBackoffice } from "@/lib/runtime-config";
import { NoelCodeForm } from "@/components/noel/NoelCodeForm";
import { GOLD, NoelHeading, NoelShell } from "@/components/noel/NoelShell";

// `/noel` (l'adresse nue du coffret) : taper son code ; carte perdue, un lien par e-mail.
export const metadata = { title: "Coffret de Noël Yelema", robots: { index: false, follow: false } };

export default function NoelHome() {
  if (!authViaBackoffice()) notFound();
  return (
    <NoelShell>
      <NoelHeading title="Retrouve ton Expert">Tape le code reçu dans ton e-mail de bienvenue, ou scanne ta carte.</NoelHeading>
      <NoelCodeForm />
      <p className="text-[14px] text-white/75">Code perdu ? La personne qui a inscrit l’entreprise reçoit à nouveau les 6 codes en se réinscrivant depuis la carte, avec la même adresse.</p>
      <p className={`text-center text-[12px] ${GOLD} opacity-80`}>Yelema · Coffret de Noël 2026</p>
    </NoelShell>
  );
}
