import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { adoptSettings, conversationSettings, rememberedFor, rememberSettings, rememberedSettings } from "./rememberedSettings.ts";
import type { ChatSettings, ModelGroup } from "./types.ts";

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

describe("le choix suit le membre (web et mobile)", () => {
  beforeEach(() => store.clear());
  const opus: ChatSettings = { model: "claude-opus-5-5", provider: "anthropic", reasoningEffort: "high" };

  it("un choix fait ici part au compte, une seule fois tant qu'il ne change pas", () => {
    const sent: ChatSettings[] = [];
    rememberSettings(opus, (s) => sent.push(s));
    rememberSettings({ ...opus }, (s) => sent.push(s));
    rememberSettings({ ...opus, reasoningEffort: "low" }, (s) => sent.push(s));
    assert.deepEqual(sent, [opus, { ...opus, reasoningEffort: "low" }]);
  });

  it("le choix du compte est gardé ici sans être renvoyé", () => {
    const sent: ChatSettings[] = [];
    adoptSettings(opus);
    assert.deepEqual(rememberedSettings(), opus);
    rememberSettings(opus, (s) => sent.push(s));
    assert.deepEqual(sent, []);
  });

  it("Opus choisi sous l'alias de la passerelle est reconnu sur une instance qui liste l'identifiant Anthropic, et l'inverse", () => {
    const anthropic: ModelGroup[] = [{ provider: "anthropic", models: [{ id: "claude-opus-5-5", label: "Opus 5.5", provider: "anthropic" }] }];
    const gateway: ModelGroup[] = [{ provider: "custom:Yelema", models: [{ id: "anthropic/claude-opus-5.5", label: "Opus 5.5", provider: "custom:Yelema" }] }];
    adoptSettings({ model: "anthropic/claude-opus-5.5", provider: "custom:Yelema", reasoningEffort: "high" });
    assert.deepEqual(rememberedFor(anthropic), opus);
    adoptSettings(opus);
    assert.deepEqual(rememberedFor(gateway), { model: "anthropic/claude-opus-5.5", provider: "custom:Yelema", reasoningEffort: "high" });
  });

  it("un modèle que l'Expert ne propose pas revient à son défaut, l'effort est gardé", () => {
    adoptSettings({ model: "claude-haiku-5-5", provider: "anthropic", reasoningEffort: "low" });
    const onlyOpus: ModelGroup[] = [{ provider: "anthropic", models: [{ id: "claude-opus-5-5", label: "Opus 5.5", provider: "anthropic" }] }];
    assert.deepEqual(rememberedFor(onlyOpus), { model: null, provider: null, reasoningEffort: "low" });
  });
});
