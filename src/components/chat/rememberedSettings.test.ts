import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { conversationSettings, rememberSettings, rememberedSettings } from "./rememberedSettings.ts";

const store = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) },
});

describe("réglages mémorisés du chat", () => {
  beforeEach(() => store.clear());

  it("un modèle proposé est relu tel quel", () => {
    rememberSettings({ model: "claude-opus-5-5", provider: "anthropic", reasoningEffort: "high" });
    assert.deepEqual(rememberedSettings(), { model: "claude-opus-5-5", provider: "anthropic", reasoningEffort: "high" });
  });

  it("un ancien modèle mémorisé revient au modèle par défaut, l'effort est gardé", () => {
    rememberSettings({ model: "claude-opus-4-5-20251101", provider: "anthropic", reasoningEffort: "low" });
    assert.deepEqual(rememberedSettings(), { model: null, provider: null, reasoningEffort: "low" });
  });

  it("rien de mémorisé, ou une valeur illisible : le défaut, sans erreur", () => {
    assert.deepEqual(rememberedSettings(), { model: null, provider: null, reasoningEffort: null });
    store.set("yelema.chat-reglages", "{pas du json");
    assert.deepEqual(rememberedSettings(), { model: null, provider: null, reasoningEffort: null });
  });
});

describe("modèle d'une conversation", () => {
  beforeEach(() => store.clear());
  const sonnet = { model: "claude-sonnet-5-5", provider: "anthropic" };

  it("Sonnet ouverte, Opus choisi pour une nouvelle, retour à la première : elle reste en Sonnet", () => {
    rememberSettings({ model: "claude-opus-5-5", provider: "anthropic", reasoningEffort: "high" });
    const last = rememberedSettings();
    assert.equal(conversationSettings(last, null, false).model, "claude-opus-5-5", "nouvelle conversation : le dernier choix");
    assert.deepEqual(conversationSettings(last, sonnet, false), { ...sonnet, reasoningEffort: "high" });
  });

  it("un modèle qui n'est plus proposé reste celui de la conversation", () => {
    const old = { model: "claude-opus-4-5-20251101", provider: null };
    assert.equal(conversationSettings({ model: null, provider: null, reasoningEffort: null }, old, false).model, old.model);
  });

  it("un changement fait exprès dans la conversation part", () => {
    const opus = { model: "claude-opus-5-5", provider: "anthropic", reasoningEffort: null };
    assert.deepEqual(conversationSettings(opus, sonnet, true), opus);
  });
});
