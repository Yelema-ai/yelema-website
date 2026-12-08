import { offeredModel, sameOfferedModel } from "../../lib/offered-models.ts";
import { findModel, type ChatSettings, type ModelGroup } from "./types.ts";

// The model and effort last chosen, kept from one screen to the next: the home's chat bar, an Expert's and the
// chat d'entreprise show the same choice. Kept by the account (web and mobile), cached here; a model Yelema no
// longer offers reads as the default, one an Expert does not offer is dropped by `rememberedFor`.
const KEY = "yelema.chat-reglages";
const EVENT = "yelema:chat-reglages";
const NONE: ChatSettings = { model: null, provider: null, reasoningEffort: null };

/** A turn in a conversation: its own model unless changed in it (`chosenHere`), even one Yelema no longer
 *  offers; the last menu choice only opens new conversations. Switching mid-conversation re-sends the whole context. */
export function conversationSettings(s: ChatSettings, own: { model: string; provider: string | null } | null, chosenHere: boolean): ChatSettings {
  return own && !chosenHere ? { ...s, model: own.model, provider: own.provider } : s;
}

export function rememberedSettings(): ChatSettings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!v || typeof v !== "object") return NONE;
    const s: ChatSettings = { ...NONE, ...v };
    return offeredModel(s.model) ? s : { ...s, model: null, provider: null };
  } catch {
    return NONE;
  }
}

/** The remembered choice as this Expert's list names it: the same offered model under either id, else its default. */
export function rememberedFor(groups: ModelGroup[]): ChatSettings {
  const r = rememberedSettings();
  const m = findModel(groups, r.model, r.provider) ?? groups.flatMap((g) => g.models).find((o) => sameOfferedModel(o.id, r.model));
  return { model: m?.id ?? null, provider: m?.provider ?? null, reasoningEffort: r.reasoningEffort };
}

/** False when nothing changed. Without storage, the choice still goes to the account. */
function store(s: ChatSettings): boolean {
  const v = JSON.stringify({ model: s.model, provider: s.provider, reasoningEffort: s.reasoningEffort });
  try {
    if (localStorage.getItem(KEY) === v) return false;
    localStorage.setItem(KEY, v);
  } catch {}
  return true;
}

const toAccount = (s: ChatSettings): void => {
  if (typeof window !== "undefined") void import("@/lib/prefs-sync").then((m) => m.pushPrefs({ chatSettings: s }));
};

/** A choice made here: kept, and sent to the account when it changed. */
export function rememberSettings(s: ChatSettings, push: (s: ChatSettings) => void = toAccount): void {
  if (store(s)) push(s);
}

/** The account's choice (another device's): kept here, never sent back; open screens pick it up. */
export function adoptSettings(s: ChatSettings): void {
  if (store(s) && typeof window !== "undefined") window.dispatchEvent(new Event(EVENT));
}

/** Calls `fn` when the account's choice replaced this browser's; returns the unsubscribe. */
export function onAdoptedSettings(fn: () => void): () => void {
  window.addEventListener(EVENT, fn);
  return () => window.removeEventListener(EVENT, fn);
}
