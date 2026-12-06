"use client";

import { useEffect, useState } from "react";
import { checkSignup, LIMITS } from "@/lib/coffret";
import { GOLD, GOLD_BUTTON } from "./NoelShell";

// L'inscription, une seule fois : vérifiée ici comme au serveur, pour dire tout de suite quel champ corriger.

type Err = { field?: string; message: string; retry?: boolean } | null;
type Kid = { name: string; age: string };

// Le champ à corriger reçoit le focus ; pour les enfants, le premier prénom.
const idOf = (field: string): string => (field === "children" ? "noel-kid-0" : `noel-${field}`);

const INPUT =
  "h-12 w-full rounded-xl border border-white/20 bg-white/10 px-4 text-[16px] text-white placeholder:text-white/40 outline-none focus:border-[#E8C766] focus:ring-2 focus:ring-[#E8C766]/40 aria-[invalid=true]:border-[#FF8A7A]";

export function NoelForm({ expertName, askChildren, busy, error, onSubmit, onBack }: { expertName: string; askChildren: boolean; busy: boolean; error: Err; onSubmit: (body: unknown) => void; onBack: () => void }) {
  const [f, setF] = useState({ firstName: "", lastName: "", email: "", company: "", jobTitle: "", whatsapp: "" });
  const [kids, setKids] = useState<Kid[]>(askChildren ? [{ name: "", age: "" }] : []);
  const [consent, setConsent] = useState(false);
  const [local, setLocal] = useState<Err>(null);
  const shown = local ?? error;
  useEffect(() => {
    if (shown?.field) document.getElementById(idOf(shown.field))?.focus();
  }, [shown]);
  const kidErr = shown?.field === "children" ? { "aria-invalid": true, "aria-describedby": "noel-error" } : {};
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((v) => ({ ...v, [k]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const body = { ...f, children: kids.map((k) => ({ name: k.name, age: k.age ? Number(k.age) : 0 })), consent };
    const checked = checkSignup(body, askChildren);
    if (!checked.ok) return setLocal({ field: checked.field, message: checked.message });
    setLocal(null);
    onSubmit(checked.value);
  }

  const field = (k: keyof typeof f, label: string, opts: { type?: string; auto?: string; mode?: "email" | "tel" | "text"; max: number; optional?: boolean; hint?: string }) => (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={`noel-${k}`} className="text-[14px] font-semibold">
        {label} {opts.optional && <span className="font-normal text-white/60">(facultatif)</span>}
      </label>
      <input
        id={`noel-${k}`}
        type={opts.type ?? "text"}
        autoComplete={opts.auto}
        inputMode={opts.mode}
        maxLength={opts.max}
        value={f[k]}
        onChange={set(k)}
        aria-invalid={shown?.field === k}
        aria-describedby={shown?.field === k ? "noel-error" : undefined}
        placeholder={opts.hint}
        className={INPUT}
      />
    </div>
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 min-[400px]:grid-cols-2">
        {field("firstName", "Prénom", { auto: "given-name", max: LIMITS.name })}
        {field("lastName", "Nom", { auto: "family-name", max: LIMITS.name })}
      </div>
      {field("email", "E-mail", { type: "email", auto: "email", mode: "email", max: 254 })}
      {field("company", "Entreprise", { auto: "organization", max: LIMITS.company, optional: askChildren })}
      {field("jobTitle", "Poste", { auto: "organization-title", max: LIMITS.job, optional: askChildren })}
      {field("whatsapp", "WhatsApp", { type: "tel", auto: "tel", mode: "tel", max: 20, optional: true, hint: "+225 07 00 00 00 00" })}

      {askChildren && (
        <fieldset className="flex flex-col gap-3 rounded-2xl border border-[#E8C766]/30 p-4" aria-describedby={shown?.field === "children" ? "noel-error" : undefined}>
          <legend className={`px-1 text-[14px] font-semibold ${GOLD}`}>Tes enfants (3 au plus)</legend>
          {kids.map((k, i) => (
            <div key={i} className="flex items-end gap-2">
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <label htmlFor={`noel-kid-${i}`} className="text-[13px]">Prénom</label>
                <input id={`noel-kid-${i}`} {...kidErr} maxLength={LIMITS.name} value={k.name} onChange={(e) => setKids((l) => l.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className={INPUT} />
              </div>
              <div className="flex w-20 flex-col gap-1.5">
                <label htmlFor={`noel-age-${i}`} className="text-[13px]">Âge</label>
                <input id={`noel-age-${i}`} {...kidErr} type="number" inputMode="numeric" min={1} max={14} value={k.age} onChange={(e) => setKids((l) => l.map((x, j) => (j === i ? { ...x, age: e.target.value.slice(0, 2) } : x)))} className={INPUT} />
              </div>
              {kids.length > 1 && (
                <button type="button" aria-label={`Retirer l’enfant ${i + 1}`} onClick={() => setKids((l) => l.filter((_, j) => j !== i))} className="grid size-12 shrink-0 place-items-center rounded-xl text-white/70 hover:bg-white/10">
                  ×
                </button>
              )}
            </div>
          ))}
          {kids.length < LIMITS.children && (
            <button type="button" onClick={() => setKids((l) => [...l, { name: "", age: "" }])} className={`min-h-11 rounded-xl text-left text-[15px] font-semibold ${GOLD}`}>
              + Ajouter un enfant
            </button>
          )}
        </fieldset>
      )}

      <label className="flex min-h-11 cursor-pointer items-start gap-3 text-[15px]">
        <input id="noel-consent" type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} aria-invalid={shown?.field === "consent"} aria-describedby={shown?.field === "consent" ? "noel-error" : undefined} className="mt-0.5 size-6 shrink-0 accent-[#E8C766]" />
        <span>J’accepte que {expertName} reçoive ces informations.</span>
      </label>

      {shown && (
        <p id="noel-error" role="alert" className="rounded-2xl bg-[#B42318]/25 px-4 py-3 text-[14px]">
          {shown.message}
        </p>
      )}
      <button type="submit" disabled={busy} className={GOLD_BUTTON}>
        {busy && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-[#1A1030] border-t-transparent" />}
        {shown?.retry ? "Réessayer" : `Rencontrer ${expertName}`}
      </button>
      <button type="button" onClick={onBack} className="min-h-11 text-[15px] text-white/70 hover:text-white">
        Retour
      </button>
    </form>
  );
}
