import assert from "node:assert/strict";
import { test } from "node:test";
import { activatedView, afterReady, cardOfCode, homeCard, cardOfProfile, cardView, checkSignup, coffretHidden, coffretMode, coffretVisible, isConversationClosed, isExpertStarting, isOpeningMessage, memberCards, canonicalCode, checkRegistration, coffretRedirect, displayCode, welcomeView, OPENING_PREFIX, openingWait, retryable, retryAfterSeconds, sessionOutcome, stepOf, type MemberCard } from "./coffret.ts";
import { visibleHistory } from "./compaction.ts";
import { sessionTitle } from "./session-title.ts";

const person = { firstName: "Awa", lastName: "Koné", email: "Awa@Exemple.ci", company: "Mstudio", jobTitle: "Directrice", consent: true };

test("a card code is typed freely and read without ambiguous signs", () => {
  for (const raw of ["7KQ2-M9XD", "7kq2 m9xd", "FATIMA · 7KQ2-M9XD", "7KQ2M9XD"]) assert.equal(canonicalCode(raw), "7KQ2M9XD", raw);
  for (const raw of ["7KQ2-M9X", "OKQ2-M9XD", "1KQ2-M9XD", "", null, "x".repeat(70)]) assert.equal(canonicalCode(raw), null, String(raw));
  assert.equal(displayCode("7KQ2M9XD"), "7KQ2-M9XD");
});

test("the coffret's short addresses lead to its pages, on its host only", () => {
  const host = "christmas-with-yelema.app.yelema.ai";
  assert.equal(coffretRedirect(host, "/"), "/noel");
  assert.equal(coffretRedirect(host, "/fatima"), "/noel/fatima");
  assert.equal(coffretRedirect(host, "/santa/"), "/noel/santa");
  assert.equal(coffretRedirect(host, "/c/7KQ2M9XD"), "/noel/c/7KQ2M9XD");
  assert.equal(coffretRedirect(host, "/confirmer/" + "a".repeat(43)), "/noel/confirmer/" + "a".repeat(43));
  assert.equal(coffretRedirect(host, "/conversations"), null);
  assert.equal(coffretRedirect(host, "/noel/fatima"), null);
  assert.equal(coffretRedirect("sotra.app.yelema.ai", "/fatima"), null);
  assert.equal(coffretRedirect(null, "/"), null);
});

test("company registration: four fields and consent; the welcome keeps valid codes only", () => {
  const ok = { firstName: "Awa", lastName: "Koné", email: "Awa@Sotra.ci", company: "SOTRA", consent: true };
  const r = checkRegistration(ok);
  assert.ok(r.ok && r.value.email === "awa@sotra.ci");
  const field = (x: ReturnType<typeof checkRegistration>) => (x.ok ? null : x.field);
  assert.equal(field(checkRegistration({ ...ok, company: "" })), "company");
  assert.equal(field(checkRegistration({ ...ok, consent: false })), "consent");
  const w = welcomeView({ company: "SOTRA", firstName: "Awa", codes: [{ slug: "fatima", name: "Fatima", role: "Marketing", gift: "x", code: "7KQ2-M9XD" }, { code: "bad" }] });
  assert.deepEqual(w.codes.map((c) => c.code), ["7KQ2-M9XD"]);
});

test("the back office's view is reduced to what the page shows, unknown values neutral", () => {
  const v = cardView({ state: "active", expert: { key: "kouassi-noel", name: "Kouassi", role: "Commercial", gift: "Votre pitch commercial" }, askChildren: false, ready: true, daysLeft: 9.6, closesAt: "2026-12-30T00:00:00Z", extra: "x" });
  assert.deepEqual(v, { state: "active", code: null, expert: { key: "kouassi-noel", name: "Kouassi", role: "Commercial", gift: "Votre pitch commercial" }, askChildren: false, ready: true, daysLeft: 9, closesAt: "2026-12-30T00:00:00Z" });
  assert.equal(cardView({ state: "hacked" }).state, "void");
  assert.equal(cardView(null).expert.name, "ton Expert");
  assert.equal(cardView({ state: "active", code: "C3-0007" }).code, "C3-0007");
  assert.equal(activatedView({ state: "provisioning", signIn: "email" }).signIn, "email");
  assert.equal(activatedView({ state: "provisioning", signIn: "other" }).signIn, null);
});

test("a member's cards keep only well-formed profiles", () => {
  const cards = memberCards({ data: [{ code: "C1", profile: "u-abc123__kouassi-noel", state: "active", expert: { key: "kouassi-noel", name: "Kouassi" } }, { profile: "../etc" }, null] });
  assert.equal(cards.length, 1);
  assert.equal(cardOfProfile(cards, "u-abc123__kouassi-noel")?.code, "C1");
  assert.equal(cardOfProfile(cards, "u-abc123__fatima-noel"), null);
  assert.equal(cardOfProfile(null, "x"), null);
  assert.deepEqual(memberCards({}), []);
});

test("the sign-up mirrors the back office's bounds", () => {
  const ok = checkSignup({ ...person, whatsapp: "+225 07 00 00 00 00" }, false);
  assert.ok(ok.ok);
  assert.equal(ok.ok && ok.value.email, "awa@exemple.ci");
  assert.equal(ok.ok && ok.value.children, undefined);
  const field = (r: ReturnType<typeof checkSignup>) => (r.ok ? null : r.field);
  assert.equal(field(checkSignup({ ...person, firstName: "a".repeat(61) }, false)), "firstName");
  assert.equal(field(checkSignup({ ...person, lastName: "<b>x</b>" }, false)), "lastName");
  assert.equal(field(checkSignup({ ...person, email: "awa@" }, false)), "email");
  assert.equal(field(checkSignup({ ...person, company: "" }, false)), null, "the company comes from the registration");
  assert.equal(field(checkSignup({ ...person, company: "c".repeat(121) }, false)), "company");
  assert.equal(field(checkSignup({ ...person, jobTitle: "j".repeat(81) }, false)), "jobTitle");
  assert.equal(field(checkSignup({ ...person, whatsapp: "07-00" }, false)), "whatsapp");
  assert.equal(field(checkSignup({ ...person, consent: "true" }, false)), "consent");
});

test("Père Noël: company and job optional, up to three children aged 1 to 14", () => {
  const base = { ...person, company: "", jobTitle: "" };
  const r = checkSignup({ ...base, children: [{ name: "Moussa", age: 7 }, { name: "", age: 0 }] }, true);
  assert.ok(r.ok);
  assert.deepEqual(r.ok && r.value.children, [{ name: "Moussa", age: 7 }]);
  assert.ok(!checkSignup({ ...base, children: [{ name: "Moussa", age: 15 }] }, true).ok);
  assert.ok(!checkSignup({ ...base, children: [{ name: "Moussa", age: 0 }] }, true).ok);
  const four = Array.from({ length: 4 }, (_, i) => ({ name: `Enfant${"abcd"[i]}`, age: 3 }));
  assert.ok(!checkSignup({ ...base, children: four }, true).ok);
  // Hors carte du Père Noël, les enfants ne partent pas.
  const adult = checkSignup({ ...person, children: [{ name: "Moussa", age: 7 }] }, false);
  assert.equal(adult.ok && adult.value.children, undefined);
});

test("where a card leads", () => {
  assert.equal(stepOf({ state: "new", ready: false }, false), "landing");
  assert.equal(stepOf({ state: "provisioning", ready: false }, true), "waiting");
  assert.equal(stepOf({ state: "active", ready: false }, false), "waiting");
  assert.equal(stepOf({ state: "active", ready: true }, true), "chat");
  assert.equal(stepOf({ state: "active", ready: true }, false), "waiting");
  assert.equal(stepOf({ state: "closed", ready: true }, true), "closed");
  assert.equal(stepOf({ state: "void", ready: false }, true), "void");
});

test("once ready: the device's session, the card's own, or the e-mailed link", () => {
  assert.equal(afterReady("email", true), "go");
  assert.equal(afterReady("email", false), "email");
  assert.equal(afterReady("direct", false), "session");
  assert.equal(afterReady(null, false), "session");
  assert.equal(sessionOutcome(200, null), "go");
  assert.equal(sessionOutcome(409, "not_ready"), "wait");
  assert.equal(sessionOutcome(409, "sign_in_by_email"), "email");
  assert.equal(sessionOutcome(403, "expired"), "login");
  assert.ok(retryable(503, "coffret_full"));
  assert.ok(retryable(409, "busy"));
  assert.ok(!retryable(409, "already_open"));
  assert.ok(!retryable(422, "invalid_field"));
});

test("the opening message is never shown: live, in history, in the conversation's name", () => {
  const opening = `${OPENING_PREFIX} — présente-toi à Awa.`;
  assert.ok(isOpeningMessage({ role: "user", content: opening }));
  assert.ok(isOpeningMessage({ role: "user", content: `  ${opening}` }));
  assert.ok(!isOpeningMessage({ role: "assistant", content: opening }));
  assert.ok(!isOpeningMessage({ role: "user", content: `Peux-tu parler de l'${OPENING_PREFIX.toLowerCase()} ?` }));
  const rows = [
    { role: "user", content: opening },
    { role: "assistant", content: "Bonjour Awa, je suis Kouassi." },
    { role: "user", content: "Merci !" },
  ];
  assert.deepEqual(visibleHistory(rows).map((r) => r.content), ["Bonjour Awa, je suis Kouassi.", "Merci !"]);
  assert.equal(sessionTitle(null, opening), "Bienvenue");
  assert.equal(sessionTitle(opening, opening), "Bienvenue");
  assert.equal(sessionTitle("Mon pitch", opening), "Mon pitch");
});

test("a closed copy's refusal is told apart from any other 403", () => {
  assert.ok(isConversationClosed(403, { error: { code: "conversation_closed" } }));
  assert.ok(isConversationClosed(403, { code: "conversation_closed" }));
  assert.ok(!isConversationClosed(403, { error: { code: "forbidden" } }));
  assert.ok(!isConversationClosed(409, { error: { code: "conversation_closed" } }));
  assert.ok(!isConversationClosed(403, null));
});

const card = (code: string, key: string, state: MemberCard["state"]): MemberCard => ({ code, profile: `u__${code}`, state, expert: { key, name: key, role: "", gift: "" }, readyAt: null, closesAt: null, daysLeft: null });

test("coffret mode needs a card that still counts; a void card alone does not", () => {
  assert.equal(coffretMode([]), false);
  assert.equal(coffretMode([card("C1", "kouassi-noel", "void")]), false);
  assert.equal(coffretMode([card("C1", "kouassi-noel", "void"), card("C2", "awa-noel", "closed")]), true);
});

test("the screens closed in coffret mode, and only those", () => {
  for (const p of ["/equipe", "/echanges", "/echanges/x", "/parametres/membres", "/parametres/organigramme", "/parametres/entreprise", "/parametres/instances"]) assert.ok(coffretHidden(p), p);
  for (const p of ["/", "/experts/x", "/parametres/profil", "/parametres/facturation", "/equipement"]) assert.ok(!coffretHidden(p), p);
});

test("the card a token leads to: its code first, its Expert only without one, never a void card", () => {
  const cards = [card("C1", "kouassi-noel", "void"), card("C2", "kouassi-noel", "active"), card("C3", "kouassi-noel", "closed")];
  assert.equal(cardOfCode(cards, "C3", "kouassi-noel")?.code, "C3");
  assert.equal(cardOfCode(cards, null, "kouassi-noel")?.code, "C2");
  assert.equal(cardOfCode(cards, "C1", "kouassi-noel"), null);
  assert.equal(cardOfCode(cards, "C9", "kouassi-noel"), null);
});

test("an expert still starting is told apart, with its Retry-After bounded", () => {
  assert.ok(isExpertStarting(503, { error: { code: "expert_starting" } }));
  assert.ok(!isExpertStarting(503, { error: { code: "migrating" } }));
  assert.ok(!isExpertStarting(502, { error: { code: "expert_starting" } }));
  assert.equal(retryAfterSeconds("5"), 5);
  assert.equal(retryAfterSeconds("9999"), 120);
  for (const h of [null, "", "0", "-3", "1.5", "Wed, 21 Oct 2026 07:28:00 GMT"]) assert.equal(retryAfterSeconds(h), null, String(h));
});

test("the opening retries with backoff, Retry-After first, then stops", () => {
  assert.deepEqual([1, 2, 3, 4].map((a) => openingWait(a, null)), [3_000, 6_000, 12_000, 24_000]);
  assert.equal(openingWait(1, 10), 10_000);
  assert.equal(openingWait(3, 2), 12_000);
  assert.equal(openingWait(5, null), null);
});

test("the thread hides the opening and the empty bubble waiting on it, never a real reply", () => {
  const open = { role: "user", content: `${OPENING_PREFIX} — x` };
  const blank = { role: "assistant", content: "" };
  const reply = { role: "assistant", content: "Bonjour Awa" };
  assert.deepEqual(coffretVisible([open, blank, open, blank]), []);
  assert.deepEqual(coffretVisible([open, blank, open, reply]), [reply]);
  assert.deepEqual(coffretVisible([open, { role: "assistant", content: "", tools: [{}] }]).length, 1);
  assert.deepEqual(coffretVisible([{ role: "user", content: "Salut" }, blank]).length, 2);
});

test("connexion par e-mail : la carte ouverte d’abord, sinon les livrables d’une carte finie", () => {
  const card = (code: string, state: MemberCard["state"]): MemberCard => ({ code, profile: `u-abcdef__${code}`, state, expert: { key: "k", name: "K", role: "", gift: "" }, readyAt: null, closesAt: null, daysLeft: null });
  assert.deepEqual(homeCard([card("a", "closed"), card("b", "active")]), { card: card("b", "active"), tab: "chat" });
  assert.deepEqual(homeCard([card("a", "void"), card("c", "closed")]), { card: card("c", "closed"), tab: "files" });
  assert.equal(homeCard([card("a", "void")]), null);
});
