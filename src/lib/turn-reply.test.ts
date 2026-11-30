import assert from "node:assert/strict";
import { test } from "node:test";
import { finalReply, maskLive } from "./turn-reply.ts";

test("the steps written before each tool leave the reply", () => {
  const narration = ["Je cherche le devis.", "Je prépare le PDF."];
  assert.equal(finalReply("Je cherche le devis.Je prépare le PDF.\n\nVoici le devis Unifood.", narration), "Voici le devis Unifood.");
});

test("a reply without steps, or one the runtime already trimmed, is kept as is", () => {
  assert.equal(finalReply("Bonjour, que puis-je faire ?", []), "Bonjour, que puis-je faire ?");
  assert.equal(finalReply("Voici le devis.", ["Je cherche le devis."]), "Voici le devis.");
});

test("when nothing follows the last tool, the last thing said is the reply", () => {
  assert.equal(finalReply("Je regarde.Voici le résumé, je l’enregistre.", ["Je regarde.", "Voici le résumé, je l’enregistre."]), "Voici le résumé, je l’enregistre.");
});

test("the text written live hides keys and the Expert's inner paths", () => {
  assert.equal(maskLive("clé sk-ant-api03-abcdefghijklmnop fin"), "clé … fin");
  assert.equal(maskLive("voir /home/node/.hermes/config.yaml"), "voir …");
  assert.equal(maskLive("lu dans ~/.yelema/client.json"), "lu dans …");
});

test("the text written live keeps the deliverables and plain text", () => {
  assert.equal(maskLive("Déposé dans ~/Livrables/Fatima/post.png"), "Déposé dans ~/Livrables/Fatima/post.png");
  assert.equal(maskLive("Bonjour Aïcha, voici le post."), "Bonjour Aïcha, voici le post.");
});
