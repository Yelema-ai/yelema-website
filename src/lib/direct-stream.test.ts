import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { createDirectStream } from "./direct-stream.ts";

const NOW = 1_800_000_000_000;
const GW = "https://runtime.yelema.ai";
type Call = { url: string; method: string; auth: string | null; session: string | null; body: unknown };

function fake(answer: (url: string) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const h = new Headers(init?.headers);
    calls.push({ url, method: init?.method ?? "GET", auth: h.get("authorization"), session: h.get("x-yelema-session"), body: typeof init?.body === "string" ? JSON.parse(init.body) : null });
    return answer(url);
  }) as typeof fetch;
  return { calls, fetchImpl };
}
const ticket = (direct: unknown = { url: GW, ticket: "yst1.a.b", session: "jwt", expiresAt: NOW + 240_000 }) => Response.json({ direct });
const sse = () => new Response("event: response.created\ndata: {}\n\n", { headers: { "content-type": "text/event-stream" } });
const signal = new AbortController().signal;

describe("direct stream", () => {
  it("opens the turn on the gateway with the ticket and the member's session", async () => {
    const f = fake((url) => (url.endsWith("/chat/open") ? ticket() : sse()));
    const d = createDirectStream(f.fetchImpl, () => NOW);
    const res = await d.turn("inst1", "koffi", "s1", JSON.stringify({ input: "x", client_message_id: "m-1" }), signal);
    assert.equal(res.status, 200);
    assert.deepEqual(f.calls.map((c) => c.url), ["/api/agents/inst1/chat/open", `${GW}/v1/instances/inst1/responses`]);
    assert.deepEqual(f.calls[0].body, { profile: "koffi", session_id: "s1", wake: false });
    assert.equal(f.calls[1].auth, "Bearer yst1.a.b");
    assert.equal(f.calls[1].session, "jwt");
  });

  it("no ticket (gateway not exposed): this app's route, as before", async () => {
    const f = fake((url) => (url.endsWith("/chat/open") ? ticket(null) : sse()));
    const d = createDirectStream(f.fetchImpl, () => NOW);
    await d.reattach("inst1", null, "s1", "resp_1", signal);
    assert.equal(f.calls[1].url, "/api/agents/inst1/chat/responses/resp_1/stream");
    assert.equal(f.calls[1].auth, null);
  });

  it("gateway unreachable (proxy, CORS): the same request on this app's route, and this tab keeps it a while", async () => {
    const f = fake((url) => {
      if (url.endsWith("/chat/open")) return ticket();
      if (url.startsWith(GW)) throw new TypeError("Failed to fetch");
      return sse();
    });
    const d = createDirectStream(f.fetchImpl, () => NOW);
    const body = JSON.stringify({ input: "x", client_message_id: "m-1" });
    await d.turn("inst1", null, "s1", body, signal);
    assert.deepEqual(f.calls.slice(1).map((c) => c.url), [`${GW}/v1/instances/inst1/responses`, "/api/agents/inst1/chat/responses"]);
    assert.deepEqual(f.calls[2].body, f.calls[1].body);
    await d.turn("inst1", null, "s1", body, signal);
    assert.equal(f.calls.at(-1)?.url, "/api/agents/inst1/chat/responses");
    assert.equal(f.calls.filter((c) => c.url.startsWith(GW)).length, 1);
  });

  it("ticket or session refused (401/403): this app's route, then a fresh ticket", async () => {
    let refused = true;
    const f = fake((url) => {
      if (url.endsWith("/chat/open")) return ticket();
      if (url.startsWith(GW) && refused) return ((refused = false), Response.json({ error: { code: "session_invalid" } }, { status: 401 }));
      return sse();
    });
    const d = createDirectStream(f.fetchImpl, () => NOW);
    await d.turn("inst1", null, null, "{}", signal);
    await d.turn("inst1", null, null, "{}", signal);
    assert.deepEqual(f.calls.map((c) => c.url), ["/api/agents/inst1/chat/open", `${GW}/v1/instances/inst1/responses`, "/api/agents/inst1/chat/responses", "/api/agents/inst1/chat/open", `${GW}/v1/instances/inst1/responses`]);
  });

  it("a 409 of the gateway is the caller's to read, never retried elsewhere", async () => {
    const f = fake((url) => (url.endsWith("/chat/open") ? ticket() : Response.json({ error: { code: "session_busy", response_id: "r1" } }, { status: 409 })));
    const d = createDirectStream(f.fetchImpl, () => NOW);
    const res = await d.turn("inst1", null, "s1", "{}", signal);
    assert.equal(res.status, 409);
    assert.equal(f.calls.length, 2);
  });

  it("wakes the expert once per window; one ticket serves the conversation", async () => {
    const f = fake(() => ticket());
    const d = createDirectStream(f.fetchImpl, () => NOW);
    await d.ticket("inst1", "koffi", "s1", true);
    await d.ticket("inst1", "koffi", "s1", true);
    await d.ticket("inst1", "koffi", "s1");
    await d.ticket("inst1", "koffi", "s2", true);
    assert.deepEqual(f.calls.map((c) => (c.body as { session_id: string; wake: boolean })), [{ profile: "koffi", session_id: "s1", wake: true }, { profile: "koffi", session_id: "s2", wake: false }]);
  });
});
