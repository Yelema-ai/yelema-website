import { test } from "node:test";
import assert from "node:assert/strict";
import { routineLabel } from "./routines.ts";

test("routineLabel: a routine reads without the Expert's name its pack put at the end (10/12)", () => {
  assert.equal(routineLabel("Après chaque réunion (Djénéba)"), "Après chaque réunion");
  assert.equal(routineLabel("Point de fin de journée (Djéneba) "), "Point de fin de journée");
  assert.equal(routineLabel("Rangement du soir (Akissi)"), "Rangement du soir");
  assert.equal(routineLabel("Relance des devis (hebdo)"), "Relance des devis (hebdo)");
  assert.equal(routineLabel("(Djénéba)"), "(Djénéba)");
  assert.equal(routineLabel(null), "");
  assert.equal(routineLabel("Point de fin de journée (Djéneba) · Dec 09 17:01"), "Point de fin de journée · Dec 09 17:01");
});
