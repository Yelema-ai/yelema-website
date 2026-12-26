import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { gatewayFetch, gatewayInstancePath, gatewayPortHeaders, runtimeGateway, withMemberSession } from "./runtime-gateway.ts";
import { asService } from "./service-call.ts";

describe("passerelle d’exécution", () => {
  it("active seulement avec l’adresse ET le jeton ; barre finale retirée", () => {
    assert.equal(runtimeGateway({}), null);
    assert.equal(runtimeGateway({ RUNTIME_GATEWAY_URL: "https://gw.test" }), null);
    assert.deepEqual(runtimeGateway({ RUNTIME_GATEWAY_URL: "https://gw.test/", RUNTIME_GATEWAY_TOKEN: " t " }), { url: "https://gw.test", token: "t" });
  });

  it("les chemins de l’instance sont les mêmes, sous /v1/instances/{id}/", () => {
    assert.equal(gatewayInstancePath("inst01", "/v1/responses"), "/v1/instances/inst01/responses");
    assert.equal(gatewayInstancePath("inst01", "/v1/files/content?path=%7E%2FLivrables"), "/v1/instances/inst01/files/content?path=%7E%2FLivrables");
    assert.throws(() => gatewayInstancePath("inst01", "/admin"));
  });

  it("la clé d’un port passe en X-Instance-Authorization", () => {
    assert.deepEqual(gatewayPortHeaders({ Authorization: "Bearer k", "Content-Type": "application/json" }), { "content-type": "application/json", "x-instance-authorization": "Bearer k" });
    assert.deepEqual(gatewayPortHeaders(undefined), {});
  });

  it("le jeton de la passerelle remplace toujours un Authorization venu de l’appelant", async (t) => {
    const seen: { url: string; auth: string | null }[] = [];
    t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
      seen.push({ url, auth: new Headers(init.headers).get("authorization") });
      return new Response("{}");
    });
    await gatewayFetch({ url: "https://gw.test", token: "tok" }, "/v1/control/templates", { headers: { Authorization: "Bearer autre" } });
    assert.deepEqual(seen, [{ url: "https://gw.test/v1/control/templates", auth: "Bearer tok" }]);
  });

  it("la session du membre part en X-Yelema-Session, sans toucher aux autres en-têtes ; sans session, rien", () => {
    const sent = withMemberSession({ method: "POST", headers: { "X-Yelema-User": "u1" } }, "jeton.de.session");
    const h = new Headers(sent.headers);
    assert.equal(sent.method, "POST");
    assert.deepEqual([h.get("x-yelema-session"), h.get("x-yelema-user")], ["jeton.de.session", "u1"]);
    const init = { headers: { A: "b" } };
    assert.equal(withMemberSession(init, null), init);
  });

  it("un service nommé présente le jeton app-service s’il est posé ; un membre garde le jeton global et sa session", async (t) => {
    const seen: (string | null)[][] = [];
    t.mock.method(globalThis, "fetch", async (_url: string, init: RequestInit) => {
      const h = new Headers(init.headers);
      seen.push([h.get("authorization"), h.get("x-yelema-session")]);
      return new Response("{}");
    });
    const gw = runtimeGateway({ RUNTIME_GATEWAY_URL: "https://gw.test", RUNTIME_GATEWAY_TOKEN: "global", RUNTIME_GATEWAY_SERVICE_TOKEN: " svc " })!;
    assert.equal(gw.serviceToken, "svc");
    await asService("meetstream-webhook", () => gatewayFetch(gw, "/v1/instances/i/files"));
    await gatewayFetch(gw, "/v1/instances/i/files", withMemberSession({}, "jeton.membre"));
    const legacy = runtimeGateway({ RUNTIME_GATEWAY_URL: "https://gw.test", RUNTIME_GATEWAY_TOKEN: "global", RUNTIME_GATEWAY_SERVICE_TOKEN: " " })!;
    assert.equal("serviceToken" in legacy, false);
    await asService("yele-mcp", () => gatewayFetch(legacy, "/v1/instances/i/exec"));
    assert.deepEqual(seen, [["Bearer svc", null], ["Bearer global", "jeton.membre"], ["Bearer global", null]]);
  });
});
