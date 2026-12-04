import assert from "node:assert/strict";
import { test } from "node:test";
import { isDelegatedRun, isSystemSession } from "./system-sessions.ts";

test("the day-zero preparation is no conversation of the member", () => {
  assert.equal(isSystemSession({ title: "Préparation du jour zéro : applique ta compétence jour-zero", preview: null }), true);
  assert.equal(isSystemSession({ title: null, preview: "Preparation du jour zero : applique…" }), true);
  assert.equal(isSystemSession({ title: "Préparer la réunion du jour", preview: "Prépare la réunion" }), false);
  assert.equal(isSystemSession({ title: "Le jour zéro de la campagne", preview: "" }), false);
});

test("isDelegatedRun: a helper's brief is hidden, a member's conversation stays (Leslie 01/12)", () => {
  const brief = (title: string, id = "20261201_214457_0a5b59") => isDelegatedRun({ id, title });
  assert.equal(brief("Relire une planche de 20 pages et signaler les défauts nets de mise en page.\n\n[Image attached at: /home/node/.cache/x.png]"), true);
  assert.equal(brief("Contrôle visuel strict de 8 diapositives d'un recueil commercial (Travel Blue). Pour chaque page : chevauchements, textes coupés ou débordants, images vides/mal cadrées, éléments sortant de la page, m"), true);
  assert.equal(brief("Traiter les tâches de l'onglet Google Sheet"), false); // a short title: Telegram
  assert.equal(brief("Relire une planche de 20 pages et signaler les défauts nets de mise en page.\n\nsuite", "14331595dd244eb69d9342a0ebb6ebf7"), false); // the web's own id
  assert.equal(isDelegatedRun({ id: "20261201_214457_0a5b59", title: null, preview: "Visual QA of the Neemba deck.\nCheck every slide." }), true);
});
