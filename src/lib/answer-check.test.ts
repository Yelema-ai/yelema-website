import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { answerCheckRefusal, checkLine, parseCheckChoice, readAnswerCheck } from "./answer-check.ts";

describe("answer check", () => {
  it("reads the back office's view; anything missing or odd reads as off", () => {
    const v = readAnswerCheck({ source: "instance", enabled: true, effective: { provider: "openrouter", providerLabel: "OpenRouter", model: "x/y", mode: "relance" }, own: { provider: "openrouter", model: "x/y" }, main: { value: "anthropic", label: "Anthropic" }, providers: [{ value: "openrouter", label: "OpenRouter" }, { value: "anthropic", label: "Anthropic" }, { value: 3 }], lost: false });
    assert.equal(v.enabled, true);
    assert.equal(v.effective.mode, "relance");
    assert.deepEqual(v.providers, [{ value: "openrouter", label: "OpenRouter" }], "the main provider is never offered");
    const empty = readAnswerCheck(null);
    assert.deepEqual(empty, { source: "global", enabled: false, effective: { provider: null, providerLabel: null, model: null, mode: "off" }, own: { provider: null, providerLabel: null, model: null }, main: null, providers: [], lost: false, others: [], canAdd: false });
    assert.equal(readAnswerCheck({ enabled: true, effective: { mode: "off" } }).enabled, false, "enabled with mode off is off");
  });

  it("reads the providers to add, with their catalogue entries; one without entries is dropped", () => {
    const v = readAnswerCheck({ others: [{ value: "openrouter", label: "OpenRouter", keys: ["openrouter"] }, { value: "x", label: "X", keys: [] }, { value: "y", label: "Y", keys: ["a b"] }], canAdd: true });
    assert.deepEqual(v.others, [{ value: "openrouter", label: "OpenRouter", keys: ["openrouter"] }]);
    assert.equal(v.canAdd, true);
  });

  it("the line under the picker: off says why and what it costs; on says who checks", () => {
    const off = readAnswerCheck({ main: { value: "anthropic", label: "Anthropic" } });
    assert.match(checkLine(off), /^Désactivée\..*Anthropic sert déjà vos Experts/);
    const on = readAnswerCheck({ source: "instance", enabled: true, effective: { provider: "openrouter", providerLabel: "OpenRouter", model: "x/y", mode: "observation" } });
    assert.equal(checkLine(on), "Vérifié par OpenRouter · x/y, avec votre compte chez ce fournisseur.");
    const yelema = readAnswerCheck({ source: "global", enabled: true, effective: { provider: "gemini", providerLabel: "Gemini", mode: "observation" } });
    assert.equal(checkLine(yelema), "Réglé par Yelema : Gemini, modèle par défaut.");
  });

  it("sends off, or on with a provider and model; never a mode; refuses odd values", () => {
    assert.deepEqual(parseCheckChoice({ enabled: false, provider: "x" }), { enabled: false });
    assert.deepEqual(parseCheckChoice({ provider: "openrouter", model: "deepseek/deepseek-v3", mode: "relance" }), { provider: "openrouter", model: "deepseek/deepseek-v3" });
    assert.deepEqual(parseCheckChoice({ enabled: true }), { enabled: true });
    assert.equal(parseCheckChoice({ provider: "anthropic; rm", model: "x" }), null);
    assert.equal(parseCheckChoice({ model: "x" }), null, "a model alone turns nothing on");
    assert.equal(parseCheckChoice("x"), null);
  });

  it("refusals get their own sentence", () => {
    assert.match(answerCheckRefusal("judge_same_provider") ?? "", /sert déjà vos Experts/);
    assert.match(answerCheckRefusal("bad_judge") ?? "", /ajoutez d’abord sa clé/);
    assert.equal(answerCheckRefusal("internal_error"), null);
  });
});
