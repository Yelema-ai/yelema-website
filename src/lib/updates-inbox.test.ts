import { test } from "node:test";
import assert from "node:assert/strict";
import { entryKey, inboxSections, keepSeen, readyText, sectionOf, unseenCount } from "./updates-inbox.ts";
import type { InboxItem } from "./a-traiter.ts";

const item = (id: string, kind: InboxItem["kind"], source: InboxItem["source"]): InboxItem => ({
  id, agentId: "a", profile: "p", kind, source, title: id, detail: null, dueAt: null, createdAt: 0, sessionId: null, link: null, sendId: null,
});

test("sectionOf: blocking, promises, questions, the rest", () => {
  assert.equal(sectionOf(item("1", "valider", "expert")), "bloque");
  assert.equal(sectionOf(item("2", "prevenir", "tache")), "bloque");
  assert.equal(sectionOf(item("3", "demander", "greffier")), "questions");
  assert.equal(sectionOf(item("4", "prevenir", "greffier")), "promesses");
  assert.equal(sectionOf(item("5", "prevenir", "evenement")), "info");
  assert.equal(sectionOf(item("6", "valider", "veilleur")), null);
  assert.equal(sectionOf(item("routine-echec:ab12:2026-12-22", "demander", "routine")), "bloque");
  assert.equal(sectionOf(item("routine-bloquee:j1:20261222", "demander", "expert")), "bloque");
});

test("inboxSections: live agreements first, empty groups out", () => {
  const p = { requestId: "r1", agentId: "a", profile: "p", sessionId: null, responseId: "", message: "m", expiresAt: 1, askedAt: 0 };
  const s = inboxSections({ approvals: [p], groups: [{ kind: "demander", items: [item("q", "demander", "expert")] }], count: 2 });
  assert.deepEqual(s.map((x) => x.id), ["bloque", "questions"]);
  assert.equal(entryKey(s[0].entries[0]), "accord:r1");
  assert.equal(entryKey(s[1].entries[0]), "item:a/q");
});

test("seen: counted and trimmed to the list", () => {
  assert.equal(unseenCount(["a", "b", "c"], new Set(["b"])), 2);
  assert.deepEqual(keepSeen(["a", "gone"], ["a", "b"]), ["a"]);
});

test("readyText", () => {
  assert.equal(readyText(0), null);
  assert.equal(readyText(1), "1 document prêt");
  assert.equal(readyText(3), "3 documents prêts");
});
