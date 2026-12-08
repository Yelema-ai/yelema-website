"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { activatedView, afterReady, cardView, POLL_DEADLINE_MS, POLL_MS, retryable, sessionOutcome, stepOf, type CardView, type SignIn } from "@/lib/coffret";
import { NoelForm } from "./NoelForm";
import { ExpertCard, GOLD, GOLD_BUTTON, NoelHeading, NoelShell } from "./NoelShell";

// La carte, du premier écran à la conversation : accueil, inscription, attente de l'espace, puis la session.
// Le navigateur ne parle qu'aux routes `/noel/c/<code>/*` de ce site ; le back-office reste derrière le serveur.

type Step = "landing" | "form" | "waiting" | "email" | "login" | "timeout";
type Answer = { status: number; code: string | null; field?: string; message?: string; data: unknown };

async function call(url: string, body?: unknown): Promise<Answer> {
  const res = await fetch(url, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as { error?: { code?: string; field?: string; message?: string } };
  return { status: res.status, code: data.error?.code ?? null, field: data.error?.field, message: data.error?.message, data };
}

const OFFLINE = "Connexion impossible. Vérifie ton réseau, puis réessaie.";

export function NoelEntry({ code, initial, hasSession, photoUrl }: { code: string; initial: CardView; hasSession: boolean; photoUrl: string | null }) {
  const here = `/noel/c/${code}`;
  const [view, setView] = useState(initial);
  const [step, setStep] = useState<Step>(stepOf(initial, hasSession) === "waiting" ? "waiting" : "landing");
  const [error, setError] = useState<{ field?: string; message: string; retry?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const signIn = useRef<SignIn>(null);
  const name = view.expert.name;

  // Une fois l'espace prêt : la conversation si ce navigateur a une session, sinon celle ouverte par la carte.
  const ready = useCallback(async (): Promise<boolean> => {
    const next = afterReady(signIn.current, hasSession);
    if (next === "email") return setStep("email"), true;
    if (next === "session") {
      const r = await call(`${here}/session`, {});
      const outcome = sessionOutcome(r.status, r.code);
      if (outcome === "wait") return false;
      if (outcome === "email") return setStep("email"), true;
      if (outcome === "login") return setStep("login"), true;
    }
    window.location.assign(here);
    return true;
  }, [hasSession, here]);

  useEffect(() => {
    if (step !== "waiting") return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const until = Date.now() + POLL_DEADLINE_MS;
    const tick = async () => {
      try {
        const r = await call(`${here}/state`);
        if (stop) return;
        if (r.status === 200) {
          const v = cardView(r.data);
          setView(v);
          if (v.state === "closed" || v.state === "void") return window.location.assign(here);
          if (v.state === "active" && v.ready && (await ready())) return;
        }
      } catch {}
      if (stop) return;
      if (Date.now() > until) return setStep("timeout");
      timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, 0);
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [step, here, ready]);

  async function activate(body: unknown) {
    setBusy(true);
    setError(null);
    try {
      const r = await call(`${here}/activate`, body);
      if (r.status === 200) {
        const v = activatedView(r.data);
        signIn.current = v.signIn;
        setView(v);
        return setStep("waiting");
      }
      if (r.status === 404) return setError({ message: "Ce code n’est pas valable." });
      if (r.status === 410) return window.location.assign(here);
      setError({ field: r.field, message: r.message ?? "Ton inscription n’a pas pu être envoyée. Réessaie dans un instant.", retry: retryable(r.status, r.code) });
    } catch {
      setError({ message: OFFLINE, retry: true });
    } finally {
      setBusy(false);
    }
  }

  if (step === "form") {
    return (
      <NoelShell>
        <NoelHeading title="Faisons connaissance">Une seule fois : {name} saura qui tu es et pourra t’aider tout de suite.</NoelHeading>
        <NoelForm expertName={name} askChildren={view.askChildren} busy={busy} error={error} onSubmit={activate} onBack={() => setStep("landing")} />
      </NoelShell>
    );
  }

  return (
    <NoelShell>
      {step === "landing" && (
        <>
          <NoelHeading title={`${name} t’attend`}>Pendant 10 jours, {name} travaille avec toi.</NoelHeading>
          <ExpertCard expert={view.expert} photoUrl={photoUrl}>
            <button type="button" onClick={() => setStep("form")} className={`${GOLD_BUTTON} mt-5`}>
              Commencer avec {name}
            </button>
          </ExpertCard>
        </>
      )}
      {step === "waiting" && (
        <>
          <ExpertCard expert={view.expert} photoUrl={photoUrl} />
          <div role="status" aria-live="polite" className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-4">
            <span aria-hidden className="size-5 shrink-0 animate-spin rounded-full border-2 border-[#E8C766] border-t-transparent" />
            <p className="text-[16px]">{view.ready ? `On t’ouvre ${name}…` : `${name} prépare ton espace…`}</p>
          </div>
          {!view.ready && <p className="text-[14px] text-white/70">Cela prend en général moins d’une minute. Garde cette page ouverte.</p>}
        </>
      )}
      {step === "email" && (
        <NoelHeading title="Regarde tes e-mails">Ouvre le lien qu’on vient de t’envoyer par e-mail : il t’amène directement chez {name}.</NoelHeading>
      )}
      {step === "login" && (
        <>
          <NoelHeading title={`${name} t’attend`}>Reçois un lien par e-mail pour retrouver ta conversation.</NoelHeading>
          <a href="/noel/connexion" className={GOLD_BUTTON}>Recevoir mon lien par e-mail</a>
        </>
      )}
      {step === "timeout" && (
        <>
          <NoelHeading title="Encore un instant">{name} met plus de temps que prévu à préparer ton espace.</NoelHeading>
          <button type="button" onClick={() => setStep("waiting")} className={GOLD_BUTTON}>Réessayer</button>
        </>
      )}
      <p className={`text-center text-[12px] ${GOLD} opacity-80`}>Yelema · Coffret de Noël 2026</p>
    </NoelShell>
  );
}
