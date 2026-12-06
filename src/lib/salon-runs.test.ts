import assert from "node:assert/strict";
import { test } from "node:test";
import { keepSession, readRuns, salonAnswer, salonPrompt, sessionFor, waitedTooLong, withoutSalonContext, writeRuns, type SalonRun } from "./salon-runs.ts";
import { cleanUserMessage } from "./chat-errors.ts";

const prompt = salonPrompt({
  salon: "Cloture mensuelle",
  people: ["Leslie", "Aïcha"],
  recent: [{ who: "Leslie", at: 1_764_854_940, text: "@Adjoua on recrute un comptable pour Mstudio, fais la fiche de poste" }],
  request: "@Adjoua on recrute un comptable pour Mstudio, fais la fiche de poste",
  handles: ["Adjoua"],
});

test("salon : l'Expert reçoit le contexte du salon dans un bloc balisé, puis la demande sans la mention", () => {
  assert.match(prompt, /^<yelema-salon nom="Cloture mensuelle">/);
  assert.match(prompt, /avec Leslie, Aïcha/);
  assert.match(prompt, /Leslie \(\d\d:\d\d\) : @Adjoua on recrute/);
  assert.ok(prompt.endsWith("\non recrute un comptable pour Mstudio, fais la fiche de poste"));
});

test("salon : le chat ne montre que la demande, jamais le bloc du salon", () => {
  assert.equal(withoutSalonContext(prompt), "on recrute un comptable pour Mstudio, fais la fiche de poste");
  assert.equal(cleanUserMessage(prompt), "on recrute un comptable pour Mstudio, fais la fiche de poste");
  assert.equal(cleanUserMessage("Bonjour"), "Bonjour");
});

test("salon : la réponse posée garde le texte, une carte de choix devient une liste, Connecter une ligne", () => {
  const content = 'Voici la fiche.\n\n```yelema-choix\n{"questions":[{"question":"Contrat ?","options":["CDI","CDD"]}]}\n```\n';
  assert.equal(salonAnswer(content), "Voici la fiche.\n\n1. Contrat ? CDI / CDD");
  assert.equal(salonAnswer("C'est dans [Post B12.docx](~/Livrables/Fatima/Post B12.docx), et [le site](https://unifood.ci)."), "C'est dans « Post B12.docx », et [le site](https://unifood.ci).");
  assert.equal(salonAnswer("Il me faut Drive.\n\n```yelema-connecter\ngoogledrive\n```\n"), "Il me faut Drive.\n\nIl me faut l'accès à googledrive : connectez-le dans Intégrations.");
});

test("salon : 10 minutes sans réponse, et la mémoire des demandes et des conversations", () => {
  assert.equal(waitedTooLong(1000, 1000 * 1000 + 9 * 60_000), false);
  assert.equal(waitedTooLong(1000, 1000 * 1000 + 11 * 60_000), true);
  const mem = new Map<string, string>();
  const s = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
  const run: SalonRun = { salon: "c1", agentId: "a", profileId: "p__adjoua", key: "k", asked: "m1", askedAt: Date.now() / 1000, prompt, sent: false, posted: false };
  writeRuns([run, { ...run, asked: "old", askedAt: 10 }], s);
  assert.deepEqual(readRuns(s).map((r) => r.asked), ["m1"], "une demande de plus d'un jour est oubliée");
  assert.equal(sessionFor("c1", "p__adjoua", s), null);
  keepSession("c1", "p__adjoua", "sess-1", s);
  assert.equal(sessionFor("c1", "p__adjoua", s), "sess-1");
});
