import { offeredModel } from "../../lib/offered-models.ts";
import type { ChatSettings } from "./types";

// The model and effort last chosen, kept from one screen to the next (Myriel, Leslie 30/10): the
// home's chat bar, an Expert's and the chat d'entreprise show the same choice. Per browser; a model
// Yelema no longer offers reads as the default, one an Expert does not offer is dropped by `findModel`.
const KEY = "yelema.chat-reglages";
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

export function rememberSettings(s: ChatSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}
