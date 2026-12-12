import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { renamesOf, withNewNames } from "./expert-renames.ts";

describe("expert renames", () => {
  const r = renamesOf([
    { displayName: "Alma", defaultName: "Djénéba", driveFolder: "Djénéba" },
    { displayName: "Victor", defaultName: "Kouassi", driveFolder: "Kouassi" },
    { displayName: "Fatima", defaultName: "Fatima", driveFolder: "Fatima" },
  ]);
  it("keeps only the Experts renamed", () => {
    assert.equal(r.length, 2);
    assert.deepEqual(r[0].old, ["Djénéba", "Djeneba"]);
  });
  it("replaces the old name, accented or not, as a whole word", () => {
    assert.equal(withNewNames("Votre journée (Djénéba), 11 déc.", r), "Votre journée (Alma), 11 déc.");
    assert.equal(withNewNames("Veille de Djeneba", r), "Veille d’Alma");
    assert.equal(withNewNames("Routines de Kouassi", r), "Routines de Victor");
    assert.equal(withNewNames("Kouassi relance les devis", r), "Victor relance les devis");
    assert.equal(withNewNames("Kouassiland", r), "Kouassiland");
    assert.equal(withNewNames("Plan de Fatima", r), "Plan de Fatima");
  });
  it("renames a routine's consigne too (Leslie, 12/12)", () => {
    assert.equal(withNewNames("Prépare le point du matin pour Kouassi : relances et devis.", r), "Prépare le point du matin pour Victor : relances et devis.");
  });
});
