import { test } from "node:test";
import assert from "node:assert/strict";
import { titleCandidates } from "./rename-title.ts";

test("le nom choisi d'abord, puis (2), (3)…", () => {
  assert.deepEqual(titleCandidates("  ERIUM ", 3), ["ERIUM", "ERIUM (2)", "ERIUM (3)"]);
});

test("un nom vide ne donne rien", () => {
  assert.deepEqual(titleCandidates("   "), []);
});

test("le suffixe tient dans les 200 signes", () => {
  const long = "a".repeat(250);
  for (const t of titleCandidates(long)) assert.ok(t.length <= 200);
  assert.ok(titleCandidates(long)[1].endsWith(" (2)"));
});
