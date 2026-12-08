"use client";

import { useState } from "react";
import { canonicalCode } from "@/lib/coffret";
import { GOLD_BUTTON, GHOST_LINK } from "./NoelShell";
import { INPUT } from "./NoelForm";

// « Ton code » : le code reçu par e-mail ouvre la page de son Expert. `compact` : la petite version en haut d'un accueil.
export function NoelCodeForm({ compact = false }: { compact?: boolean }) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  function go(e: React.FormEvent) {
    e.preventDefault();
    const code = canonicalCode(value);
    if (!code) return setError("Un code a 8 signes, par exemple 7KQ2-M9XD.");
    window.location.assign(`/noel/c/${code}`);
  }
  return (
    <form onSubmit={go} noValidate className={compact ? "flex flex-col gap-2 rounded-2xl bg-white/5 p-3" : "flex flex-col gap-3"}>
      <label htmlFor="noel-code" className="text-[14px] font-semibold">{compact ? "Tu as déjà un code ?" : "Ton code"}</label>
      <div className="flex min-w-0 gap-2">
        <input id="noel-code" value={value} onChange={(e) => setValue(e.target.value)} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={40} placeholder="7KQ2-M9XD" aria-invalid={Boolean(error)} aria-describedby={error ? "noel-code-error" : undefined} className={`${INPUT} min-w-0 flex-1 font-mono tracking-widest`} />
        <button type="submit" className={`${compact ? GHOST_LINK : GOLD_BUTTON.replace("w-full", "")} shrink-0`}>Entrer</button>
      </div>
      {error && <p id="noel-code-error" role="alert" className="text-[14px] text-[#FFB4A8]">{error}</p>}
    </form>
  );
}
