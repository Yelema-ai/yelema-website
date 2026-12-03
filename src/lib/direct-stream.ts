// A turn's stream opened on the runtime gateway itself, so no Vercel function cuts it at 800 s: a short ticket from
// /chat/open, then the gateway. Refused, or unreachable (company proxy, CORS): this app's own routes, as before.
// No imports, for `node --test`; `fetchImpl` and `now` are injected there.

export type Ticket = { url: string; ticket: string; session: string; expiresAt: number };
type Fetch = typeof fetch;

/** A ticket is asked again this long before it expires: one in hand always outlives the request it opens. */
const MARGIN_MS = 30_000;
/** After a direct open that could not get through, this tab keeps the old path a while. */
const BROKEN_MS = 10 * 60_000;
/** The expert is woken once per tab in this window; the gateway also ignores a recently served one. */
const WAKE_EVERY_MS = 5 * 60_000;
const OPEN_TIMEOUT_MS = 8_000;
/** The ticket or the session no longer holds: the old path, and a fresh ticket next time. */
const REFUSED = new Set([401, 403]);

export function createDirectStream(fetchImpl: Fetch = (...a) => fetch(...a), now: () => number = Date.now) {
  const tickets = new Map<string, { p: Promise<Ticket | null>; until: number }>();
  const woken = new Map<string, number>();
  let brokenUntil = 0;
  const keyOf = (agentId: string, profile: string | null, sid: string | null) => `${agentId}|${profile ?? ""}|${sid ?? ""}`;

  async function ask(agentId: string, profile: string | null, sid: string | null, wake: boolean): Promise<Ticket | null> {
    const res = await fetchImpl(`/api/agents/${encodeURIComponent(agentId)}/chat/open`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile, session_id: sid, wake }),
      signal: AbortSignal.timeout(OPEN_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const direct = ((await res.json()) as { direct?: Ticket | null }).direct ?? null;
    return direct && /^https:\/\//.test(direct.url) && direct.expiresAt > now() ? direct : null;
  }

  /** The conversation's ticket, kept until shortly before it expires; `wake`: also wake its expert (once per window). */
  function ticket(agentId: string, profile: string | null, sid: string | null, wake = false): Promise<Ticket | null> {
    const key = keyOf(agentId, profile, sid);
    const wakeKey = `${agentId}|${profile ?? ""}`;
    const wakeNow = wake && now() - (woken.get(wakeKey) ?? -Infinity) > WAKE_EVERY_MS;
    if (wakeNow) woken.set(wakeKey, now());
    const kept = tickets.get(key);
    if (kept && kept.until > now() && !wakeNow) return kept.p;
    const entry = { p: ask(agentId, profile, sid, wakeNow).catch(() => null), until: Infinity };
    tickets.set(key, entry);
    void entry.p.then((t) => {
      // No ticket: asked again next time. A ticket: kept until shortly before it expires.
      entry.until = t ? t.expiresAt - MARGIN_MS : 0;
      if (tickets.size > 200) tickets.delete(tickets.keys().next().value as string);
    });
    return entry.p;
  }

  /** On the gateway when a ticket is in hand, else (or refused, or unreachable) on `fallback`, the same request. */
  async function open(agentId: string, profile: string | null, sid: string | null, gatewayPath: string, fallback: string, init: RequestInit): Promise<Response> {
    const t = now() < brokenUntil ? null : await ticket(agentId, profile, sid);
    if (t) {
      try {
        const headers = new Headers(init.headers);
        headers.set("Authorization", `Bearer ${t.ticket}`);
        headers.set("X-Yelema-Session", t.session);
        const res = await fetchImpl(`${t.url}/v1/instances/${encodeURIComponent(agentId)}${gatewayPath}`, { ...init, headers });
        if (!REFUSED.has(res.status)) return res;
        tickets.delete(keyOf(agentId, profile, sid));
        await res.body?.cancel().catch(() => undefined);
      } catch (e) {
        if ((e as Error).name === "AbortError") throw e;
        // Never got through (or its answer was blocked): the same message key makes the gateway join, never start twice.
        brokenUntil = now() + BROKEN_MS;
      }
    }
    return fetchImpl(fallback, init);
  }

  return {
    ticket,
    /** POST of a turn; `body` carries its `client_message_id`, so a fallback after a cut joins the same turn. */
    turn: (agentId: string, profile: string | null, sid: string | null, body: string, signal: AbortSignal) =>
      open(agentId, profile, sid, "/responses", `/api/agents/${encodeURIComponent(agentId)}/chat/responses`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "text/event-stream" }, body, signal }),
    reattach: (agentId: string, profile: string | null, sid: string, responseId: string, signal: AbortSignal) =>
      open(agentId, profile, sid, `/responses/${encodeURIComponent(responseId)}/stream`, `/api/agents/${encodeURIComponent(agentId)}/chat/responses/${encodeURIComponent(responseId)}/stream`, { headers: { Accept: "text/event-stream" }, signal }),
  };
}

export const directStream = createDirectStream();
