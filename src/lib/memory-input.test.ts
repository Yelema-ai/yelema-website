import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { MemoryItem } from "./memory.ts";
import { memoryErrorText, parseSites, sameDocument, sameSite, siteKey } from "./memory-input.ts";

const item = (p: Partial<MemoryItem>): MemoryItem => ({
  id: "mem_1", title: "x", kind: "website", description: null, note: null, fileName: null, unit: null, active: true,
  status: "synced", error: null, sentAt: null, canEdit: true, ...p,
});

describe("plusieurs sites d'un coup (Leslie, 02/12)", () => {
  it("lit une liste collée, séparée par lignes, virgules, points-virgules ou espaces", () => {
    assert.deepEqual(parseSites("unifood.ci\nhttps://www.cfao.com/fr/, sacri.ci; exemple@mail.com bonjour https://jeko.africa/a?b=1."), [
      "https://unifood.ci", "https://www.cfao.com/fr", "https://sacri.ci", "https://jeko.africa/a?b=1",
    ]);
  });
  it("une même adresse écrite deux fois n'est gardée qu'une fois", () => {
    assert.deepEqual(parseSites("unifood.ci https://www.unifood.ci/ HTTPS://UNIFOOD.CI"), ["https://unifood.ci"]);
    assert.equal(siteKey("https://www.Unifood.ci/contact/"), "unifood.ci/contact");
  });
  it("ce qui vient d'une cellule Excel (texte et liens) est lu pareil", () => {
    assert.deepEqual(parseSites(" Site   https://orange.ci   Nom  mtn.ci "), ["https://orange.ci", "https://mtn.ci"]);
  });
});

describe("doublons dans la mémoire", () => {
  const items = [item({ url: "https://www.unifood.ci/" }), item({ id: "mem_2", kind: "document", title: "Catalogue 2026", fileName: "Catalogue-2026.pdf" })];
  it("le même lien, écrit autrement, est reconnu", () => {
    assert.equal(sameSite(items, "unifood.ci")?.id, "mem_1");
    assert.equal(sameSite(items, "unifood.ci/contact"), undefined);
  });
  it("le même document, par son nom de fichier", () => {
    assert.equal(sameDocument(items, "catalogue-2026.pdf")?.id, "mem_2");
    assert.equal(sameDocument(items, "Catalogue-2025.pdf"), undefined);
  });
});

describe("erreurs en français", () => {
  it("traduit les lignes brutes du back-office", () => {
    assert.match(memoryErrorText("Honcho POST /messages → HTTP 402 : {\"detail\":\"Insufficient credits\"}") ?? "", /à court de crédit/);
    assert.match(memoryErrorText("Site injoignable : Headers Overflow Error") ?? "", /page précise du site/);
    assert.match(memoryErrorText("fetch failed: ETIMEDOUT") ?? "", /ne répond pas/);
    assert.match(memoryErrorText("Request failed with status code 500") ?? "", /Réessayez plus tard/);
    assert.match(memoryErrorText("Something odd happened in the request") ?? "", /L’envoi n’a pas abouti/);
  });
  it("un texte déjà en français reste tel quel", () => {
    assert.equal(memoryErrorText("Le fichier est vide."), "Le fichier est vide.");
    assert.equal(memoryErrorText(null), null);
  });
});
