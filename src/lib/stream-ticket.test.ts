import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { directStreamConfig, signTicket, ticketClaims, TICKET_TTL_S } from "./stream-ticket.ts";

// Signed by the gateway's own `signTicket` (yelema-platform apps/runtime-gateway/src/streamTicket.ts): same bytes, same MAC.
const GATEWAY_VECTOR = "yst1.eyJzdWIiOiJ1MSIsImlpZCI6Imluc3QwMDAwMDQiLCJwcm8iOiJrb2ZmaSIsInNpZCI6bnVsbCwiaWF0IjoxODAwMDAwMDAwLCJleHAiOjE4MDAwMDAyNDB9.x-np3CrLYKaMsIoVXG64AwAZ9vj2SxHSHrPNYigaavc";

describe("stream ticket", () => {
  it("signs exactly what the gateway verifies", () => {
    const claims = ticketClaims({ sub: "u1", iid: "inst000004", pro: "koffi", sid: null }, 1_800_000_000_000);
    assert.equal(claims.exp - claims.iat, TICKET_TTL_S);
    assert.equal(signTicket("s".repeat(40), claims), GATEWAY_VECTOR);
  });

  it("carries the tailnet device only when there is one", () => {
    assert.equal(ticketClaims({ sub: "u1", iid: "i", pro: "default", sid: "s1" }).tip, undefined);
    assert.equal(ticketClaims({ sub: "u1", iid: "i", pro: "default", sid: "s1", tip: "100.70.1.2" }).tip, "100.70.1.2");
  });

  it("direct only with an https gateway name and a long enough secret; the first secret of a rotation signs", () => {
    assert.equal(directStreamConfig({}), null);
    assert.equal(directStreamConfig({ RUNTIME_GATEWAY_BROWSER_URL: "http://gw.example", RUNTIME_STREAM_TICKET_SECRET: "s".repeat(40) }), null);
    assert.equal(directStreamConfig({ RUNTIME_GATEWAY_BROWSER_URL: "https://runtime.yelema.ai", RUNTIME_STREAM_TICKET_SECRET: "court" }), null);
    assert.deepEqual(directStreamConfig({ RUNTIME_GATEWAY_BROWSER_URL: "https://runtime.yelema.ai/", RUNTIME_STREAM_TICKET_SECRET: `${"n".repeat(40)},${"o".repeat(40)}` }), { url: "https://runtime.yelema.ai", secret: "n".repeat(40) });
  });
});
