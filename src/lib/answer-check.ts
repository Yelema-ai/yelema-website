import { isRecord, recordsOf } from "./llm-accounts.ts";
import { llmRefusalMessage } from "./llm.ts";

// Vérification des réponses de l'instance du membre (back office : `/app/judge`). Une réponse qui affirme un fait est
// relue par un modèle d'un AUTRE fournisseur que celui des Experts, payé par le compte du membre chez ce fournisseur.
// Désactivée par défaut ; le mode (note seulement ou reprise) se règle chez Yelema.

export interface CheckChoice {
  provider: string | null;
  providerLabel: string | null;
  model: string | null;
}

export type CheckMode = "off" | "observation" | "relance";

export interface AnswerCheckView {
  source: "instance" | "global";
  enabled: boolean;
  effective: CheckChoice & { mode: CheckMode };
  own: CheckChoice;
  /** Fournisseur des Experts : jamais proposé pour la vérification. */
  main: { value: string; label: string } | null;
  /** Fournisseurs avec un compte, le principal exclu. */
  providers: { value: string; label: string }[];
  /** Le choix ne vaut plus (compte retiré, ou devenu le principal) : désactivée. */
  lost: boolean;
  /** Fournisseurs sans compte, à ajouter d'abord ; `keys` : leurs entrées du catalogue des comptes. */
  others: { value: string; label: string; keys: string[] }[];
  /** Faux tant que l'espace n'a pas ses propres comptes : un compte ajouté deviendrait le modèle des Experts. */
  canAdd: boolean;
}

const PROVIDER = /^(custom:[A-Za-z][A-Za-z0-9_-]{1,39}|[a-z0-9][a-z0-9-]{0,63})$/;
const MODEL = /^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,127}$/;
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const option = (p: Record<string, unknown>) => (str(p.value) && str(p.label) ? { value: p.value as string, label: p.label as string } : null);

function choiceOf(v: unknown): CheckChoice {
  const o = isRecord(v) ? v : {};
  return { provider: str(o.provider), providerLabel: str(o.providerLabel), model: str(o.model) };
}

/** La réponse du back office, réduite à ce que l'écran affiche ; tout doute vaut « désactivée ». */
export function readAnswerCheck(v: unknown): AnswerCheckView {
  const o = isRecord(v) ? v : {};
  const effective = isRecord(o.effective) ? o.effective : {};
  const mode: CheckMode = effective.mode === "relance" ? "relance" : effective.mode === "observation" ? "observation" : "off";
  const main = isRecord(o.main) ? option(o.main) : null;
  return {
    source: o.source === "instance" ? "instance" : "global",
    enabled: o.enabled === true && mode !== "off",
    effective: { ...choiceOf(effective), mode },
    own: choiceOf(o.own),
    main,
    providers: recordsOf(o.providers, option).filter((p) => p.value !== main?.value),
    lost: o.lost === true,
    others: recordsOf(o.others, (p) => {
      const keys = Array.isArray(p.keys) ? p.keys.filter((k): k is string => typeof k === "string" && PROVIDER.test(k)) : [];
      return str(p.value) && str(p.label) && keys.length ? { value: p.value as string, label: p.label as string, keys } : null;
    }),
    canAdd: o.canAdd === true,
  };
}

/** La phrase sous l'interrupteur. */
export function checkLine(view: AnswerCheckView): string {
  if (view.enabled) {
    const e = view.effective;
    const who = `${e.providerLabel ?? e.provider}${e.model ? ` · ${e.model}` : ", modèle par défaut"}`;
    return view.source === "global" ? `Réglé par Yelema : ${who}.` : `Vérifié par ${who}, avec votre compte chez ce fournisseur.`;
  }
  const main = view.main ? ` (${view.main.label} sert déjà vos Experts)` : "";
  return `Désactivée. Pour l’activer, choisissez un autre fournisseur que celui de vos Experts${main} : chaque vérification est un appel de plus, facturé sur ce compte.`;
}

export type CheckWrite = { enabled: false } | { provider?: string; model?: string; enabled?: true };

/** Le corps envoyé au back office : désactiver, ou activer avec un fournisseur et un modèle ; jamais le mode. */
export function parseCheckChoice(body: unknown): CheckWrite | null {
  if (!isRecord(body)) return null;
  if (body.enabled === false) return { enabled: false };
  const { provider, model } = body;
  if (provider !== undefined && (typeof provider !== "string" || !PROVIDER.test(provider))) return null;
  if (model !== undefined && (typeof model !== "string" || (model !== "" && !MODEL.test(model)))) return null;
  if (provider === undefined && body.enabled !== true) return null;
  return { ...(provider !== undefined ? { provider } : {}), ...(model !== undefined ? { model } : {}), ...(body.enabled === true ? { enabled: true as const } : {}) };
}

export function answerCheckRefusal(code: string): string | null {
  if (code === "judge_same_provider") return "Ce fournisseur sert déjà vos Experts : choisissez-en un autre pour la vérification.";
  if (code === "bad_judge") return "Ce fournisseur n’a pas de compte sur votre espace : ajoutez d’abord sa clé dans vos comptes d’IA.";
  return llmRefusalMessage(code);
}
