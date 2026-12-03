import { createHmac } from "node:crypto";

// The short ticket that lets the browser open a turn's stream on the runtime gateway itself, with no
// Vercel function in between (yelema-platform apps/runtime-gateway/src/streamTicket.ts verifies it).
// It binds member + instance + expert + session for a few minutes and carries no secret. Pure, for `node --test`.

export const TICKET_TTL_S = 240;

export type TicketClaims = { sub: string; iid: string; pro: string; sid: string | null; iat: number; exp: number; tip?: string };
export type DirectStream = { url: string; secret: string };

/** RUNTIME_GATEWAY_BROWSER_URL (the gateway's public https name) and RUNTIME_STREAM_TICKET_SECRET together, or the old path. */
export function directStreamConfig(env: Record<string, string | undefined>): DirectStream | null {
  const url = env.RUNTIME_GATEWAY_BROWSER_URL?.trim().replace(/\/+$/, "") ?? "";
  // The gateway may accept several during a rotation: the app signs with the first.
  const secret = env.RUNTIME_STREAM_TICKET_SECRET?.split(",")[0]?.trim() ?? "";
  if (!/^https:\/\/[a-z0-9.-]+(:\d{1,5})?$/i.test(url) || secret.length < 32) return null;
  return { url, secret };
}

/** Claims in the order the gateway signs them: the same bytes, the same signature. */
export function ticketClaims(c: { sub: string; iid: string; pro: string; sid: string | null; tip?: string }, nowMs = Date.now()): TicketClaims {
  const iat = Math.floor(nowMs / 1000);
  return { sub: c.sub, iid: c.iid, pro: c.pro, sid: c.sid, iat, exp: iat + TICKET_TTL_S, ...(c.tip ? { tip: c.tip } : {}) };
}

export function signTicket(secret: string, claims: TicketClaims): string {
  const body = `yst1.${Buffer.from(JSON.stringify(claims)).toString("base64url")}`;
  return `${body}.${createHmac("sha256", secret).update(body).digest("base64url")}`;
}
