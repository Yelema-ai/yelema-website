"use client";

import { useEffect, useState } from "react";
import { checkRegistration, LIMITS } from "@/lib/coffret";
import { GOLD_BUTTON, NoelHeading } from "./NoelShell";
import { INPUT } from "./NoelForm";

// Le portail : l'entreprise s'inscrit une fois ; ses 6 codes partent par e-mail après confirmation de l'adresse.

type Err = { field?: string; message: string } | null;
const FIELDS = [
  { k: "firstName", label: "Prénom", auto: "given-name", max: LIMITS.name },
  { k: "lastName", label: "Nom", auto: "family-name", max: LIMITS.name },
  { k: "email", label: "E-mail professionnel", auto: "email", max: 254, type: "email" },
  { k: "company", label: "Entreprise", auto: "organization", max: LIMITS.company },
] as const;

export function NoelRegister({ onBack }: { onBack: () => void }) {
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", company: "" });
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<Err>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => {
    if (error?.field) document.getElementById(`reg-${error.field}`)?.focus();
  }, [error]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const checked = checkRegistration({ ...f, consent });
    if (!checked.ok) return setError({ field: checked.field, message: checked.message });
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/noel/inscription", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(checked.value), cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as { error?: { message?: string; field?: string } };
      if (res.ok) return setSent(checked.value.email);
      setError({ field: data.error?.field, message: data.error?.message ?? "Ton inscription n’a pas pu être envoyée. Réessaie dans un instant." });
    } catch {
      setError({ message: "Connexion impossible. Vérifie ton réseau, puis réessaie." });
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return <NoelHeading title="Regarde tes e-mails">Les codes de tes 6 Experts viennent de partir à {sent}. Tape l’un d’eux sur cette page, ou donne-le à un collègue.</NoelHeading>;
  }
  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <NoelHeading title="Inscris ton entreprise">Une seule fois : tu reçois tout de suite par e-mail un code pour chacun des 6 Experts.</NoelHeading>
      {FIELDS.map((x) => (
        <div key={x.k} className="flex flex-col gap-1.5">
          <label htmlFor={`reg-${x.k}`} className="text-[14px] font-semibold">{x.label}</label>
          <input id={`reg-${x.k}`} type={"type" in x ? x.type : "text"} autoComplete={x.auto} maxLength={x.max} value={f[x.k]} onChange={(e) => setF((v) => ({ ...v, [x.k]: e.target.value }))} aria-invalid={error?.field === x.k} aria-describedby={error?.field === x.k ? "reg-error" : undefined} className={INPUT} />
        </div>
      ))}
      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px]">
        <input id="reg-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={error?.field === "consent"} className="mt-0.5 size-6 shrink-0 accent-[#E8C766]" />
        <span>J’accepte de recevoir mes codes par e-mail. Ces informations servent au coffret de Noël seulement.</span>
      </label>
      {error && <p id="reg-error" role="alert" className="rounded-2xl bg-[#B42318]/25 px-4 py-3 text-[14px]">{error.message}</p>}
      <button type="submit" disabled={busy} className={GOLD_BUTTON}>
        {busy && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-[#1A1030] border-t-transparent" />}
        Recevoir mes codes
      </button>
      <button type="button" onClick={onBack} className="min-h-11 text-[15px] text-white/70 hover:text-white">Retour</button>
    </form>
  );
}
