import assert from "node:assert/strict";
import { describe, it, test } from "node:test";

import { boardOfCall, boardTree, FRAME_LOOK, noteCount, parseBoard } from "./whiteboard.ts";

describe("tableau blanc", () => {
  it("relit le fichier de l'Expert, en français ou en anglais, et laisse de côté ce qui ne tient pas", () => {
    const b = parseBoard({ titre: "Plan 2027", cadres: [{ type: "Décisions", notes: [{ texte: "Ouvrir San-Pedro", par: "Le DG", nouveau: true }, { texte: "" }, "Recruter deux commerciaux"] }, { type: "inconnu", titre: "Divers", notes: [] }, 3] }, 10);
    assert.equal(b?.title, "Plan 2027");
    assert.equal(b?.frames[0].kind, "decisions");
    assert.equal(b?.frames[0].notes.length, 2);
    assert.equal(b?.frames[0].notes[0].fresh, true);
    assert.equal(b?.frames[1].kind, "libre");
    assert.equal(noteCount(b), 2);
    assert.equal(parseBoard({}, 1), null);
    assert.equal(parseBoard("x", 1), null);
  });

  it("prend le tableau changé pendant l'appel, jamais un ancien", () => {
    const entries = [
      { name: "vieux.json", type: "file", modified: 1000 },
      { name: "appel.json", type: "file", modified: 500_000 },
      { name: "notes.md", type: "file", modified: 600_000 },
    ];
    assert.equal(boardOfCall(entries, 400_000)?.name, "appel.json");
    assert.equal(boardOfCall(entries, 900_000), null);
  });
});

test("carte mentale : titre au centre, un cadre par branche, texte de l'Expert échappé, nouveauté surlignée", () => {
  const b = parseBoard({ titre: "Plan <b>2027</b>", cadres: [{ type: "risques", notes: [{ texte: "<img src=x onerror=alert(1)>", nouveau: true }] }, { type: "calendrier", notes: [{ texte: "Lancement", quand: "Juin" }] }] }, 0)!;
  const t = boardTree(b, "#301667");
  assert.equal(t.content, "<strong>Plan &lt;b&gt;2027&lt;/b&gt;</strong>");
  assert.equal(t.children.length, 2);
  assert.equal(t.children[0].payload.color, FRAME_LOOK.risques.line);
  assert.equal(t.children[0].children[0].content, "<mark>&lt;img src=x onerror=alert(1)&gt;</mark>");
  assert.equal(t.children[1].children[0].content, "<strong>Juin</strong> Lancement");
});
