import assert from "node:assert/strict";
import { test } from "node:test";
import { listenChunks, listenText } from "./listen-text.ts";

const story = Array.from({ length: 8 }, (_, i) => `Il était une fois, au paragraphe ${i + 1}, une petite Ama qui marchait sous les étoiles d'Abidjan avec son ami Kofi et leur lanterne dorée.`).join("\n\n");

test("un conte entouré d'une intro et de consignes : seul le conte est lu (Leslie, 21/12)", () => {
  const reply = `Voici le conte d'Ama, comme promis :\n\n${story}\n\nVeux-tu que je l'enregistre en PDF ?\n\n👉 Tu peux aussi me demander un coloriage.`;
  assert.equal(listenText(reply), story);
});

test("un conte sous un titre : le titre puis le conte, sans le reste", () => {
  const reply = `Je t'ai préparé deux choses.\n\n## La lanterne d'Ama\n\n${story}\n\n## Et ensuite\n\nDis-moi si tu veux une autre fin ?`;
  assert.equal(listenText(reply), `La lanterne d'Ama.\n\n${story}`);
});

test("une réponse ordinaire est lue entière", () => {
  const short = "Voici ton bilan :\n\nTrois points ressortent.\n\nVeux-tu que je continue ?";
  assert.equal(listenText(short), short);
});

test("le premier morceau est court, la suite par paragraphes, rien ne se perd", () => {
  const chunks = listenChunks(story);
  assert.ok(chunks[0].length <= 220, String(chunks[0].length));
  assert.ok(chunks.slice(1).every((c) => c.length <= 1200));
  assert.equal(chunks.join(" ").replace(/\s+/g, " "), story.replace(/\s+/g, " "));
  assert.deepEqual(listenChunks("Bonjour."), ["Bonjour."]);
  assert.deepEqual(listenChunks("  "), []);
});
