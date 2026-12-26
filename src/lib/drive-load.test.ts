import assert from "node:assert/strict";
import { test } from "node:test";
import { afterFailedRead, isMissingFolder, isTransient, loadErrorMessage, WAKE_DELAYS_MS, withTimeout } from "./drive-load.ts";
import type { FileListResponse } from "./types.ts";

class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
const notFound = new HttpError("Introuvable", 404);
const down = new HttpError("L’instance est arrêtée.", 503);
const listing = (path: string): FileListResponse => ({ path, parentPath: "~/Livrables", entries: [], truncated: false });
const never = () => Promise.reject(new Error("pas d'autre lecture attendue"));

test("isMissingFolder / loadErrorMessage : unknown rétréci sans cast", () => {
  assert.equal(isMissingFolder(notFound), true);
  assert.equal(isMissingFolder(down), false);
  assert.equal(isMissingFolder({ status: "404" }), false);
  assert.equal(isMissingFolder("404"), false);
  assert.equal(isMissingFolder(null), false);
  assert.equal(loadErrorMessage(down), "L’instance est arrêtée.");
  assert.equal(loadErrorMessage("boom"), "Ce dossier n’a pas pu être ouvert.");
  assert.equal(loadErrorMessage(new Error("")), "Ce dossier n’a pas pu être ouvert.");
});

test("dossier d'un Expert absent : son orthographe sans accent, sinon un dossier vide, jamais tout le drive", async () => {
  const found = await afterFailedRead(notFound, { target: "~/Livrables/Djénéba", mode: "home" }, async (p) => listing(p));
  assert.deepEqual(found, { kind: "show", res: listing("~/Livrables/Djeneba") });
  const empty = await afterFailedRead(notFound, { target: "~/Livrables/Djénéba", mode: "home" }, () => Promise.reject(notFound));
  assert.deepEqual(empty, { kind: "show", res: { path: "~/Livrables/Djénéba", parentPath: null, entries: [], truncated: false } });
  const plain = await afterFailedRead(notFound, { target: "~/Livrables/Awa", mode: "home" }, never);
  assert.equal(plain.kind, "show");
});

test("tout autre échec est une erreur, et Réessayer refait la lecture dans le mode qui a échoué", async () => {
  const home = { target: "~/Livrables/Djénéba", mode: "home" } as const;
  assert.deepEqual(await afterFailedRead(down, home, never), { kind: "error", message: "L’instance est arrêtée.", retry: home });
  assert.deepEqual(await afterFailedRead(notFound, home, () => Promise.reject(down)), { kind: "error", message: "L’instance est arrêtée.", retry: home });
  const plainOpen = { target: "~/Livrables/Factures", mode: false } as const;
  assert.deepEqual(await afterFailedRead(down, plainOpen, never), { kind: "error", message: "L’instance est arrêtée.", retry: plainOpen });
  assert.deepEqual(await afterFailedRead(notFound, plainOpen, never), { kind: "error", message: "Introuvable", retry: plainOpen });
});

test("mode racine : un dossier illisible ouvre la racine ; la racine elle-même en erreur", async () => {
  assert.deepEqual(await afterFailedRead(down, { target: "~/Livrables/X", mode: true }, never), { kind: "root" });
  assert.deepEqual(await afterFailedRead(down, { mode: true }, never), { kind: "error", message: "L’instance est arrêtée.", retry: { mode: true } });
});

test("une panne passagère (réveil de l'ordinateur, passerelle lente, réseau) se réessaie seule ; un refus, non", () => {
  const err = (status: number | null, message = "x") => Object.assign(new Error(message), status === null ? {} : { status });
  for (const s of [502, 503, 504, 429, 408, null]) assert.ok(isTransient(err(s)), String(s));
  for (const s of [400, 403, 404, 413]) assert.ok(!isTransient(err(s)), String(s));
  assert.deepEqual(WAKE_DELAYS_MS.length, 3);
  assert.equal(loadErrorMessage(err(503, "Le service est momentanément indisponible. Réessayez dans un instant.")), "Le dossier ne répond pas pour l’instant.");
  assert.equal(loadErrorMessage(err(403, "Accès refusé.")), "Accès refusé.");
});

test("a reading that never answers fails as a passing failure, then the message, never an endless wait", async () => {
  const never = new Promise<string>(() => {});
  await assert.rejects(withTimeout(never, 20), (e: unknown) => isTransient(e) && loadErrorMessage(e) === "Le dossier ne répond pas pour l’instant.");
  assert.equal(await withTimeout(Promise.resolve("ok"), 20), "ok");
});
