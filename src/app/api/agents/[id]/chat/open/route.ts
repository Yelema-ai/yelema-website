import { agent37, memberAccessToken } from "@/lib/agent37";
import { requireAgentAccess } from "@/lib/auth";
import { ApiError, handleError, noStore, readJson } from "@/lib/http";
import { profileQuery, resolveProfile } from "@/lib/profiles";
import { authViaBackoffice } from "@/lib/runtime-config";
import { directStreamConfig, signTicket, ticketClaims } from "@/lib/stream-ticket";
import { requestTailnetClient } from "@/lib/tailnet-client";

type Ctx = { params: Promise<{ id: string }> };

const SESSION_ID = /^[A-Za-z0-9_-]{1,128}$/;
const WAKE_TIMEOUT_MS = 3_000;

interface OpenBody {
  profile?: string | null;
  session_id?: string | null;
  wake?: boolean;
}

// A conversation opens (or is about to send): wake its expert when asked, and hand the browser a short ticket to open
// the turn's stream on the runtime gateway itself. `direct: null`: the stream keeps going through this app.
export async function POST(request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { row, userId } = await requireAgentAccess(id);
    const body = await readJson<OpenBody>(request);
    const profile = await resolveProfile(row, body.profile, "known");
    const sid = body.session_id ?? null;
    if (sid !== null && (typeof sid !== "string" || !SESSION_ID.test(sid))) throw new ApiError(400, "invalid_request", "Conversation invalide.");
    if (body.wake === true) {
      // Best effort: a cold expert only answers more slowly, never wrongly.
      await Promise.race([agent37.wakeExpert(id, profileQuery(profile)).catch(() => undefined), new Promise((r) => setTimeout(r, WAKE_TIMEOUT_MS))]);
    }
    const cfg = directStreamConfig(process.env);
    // Through the back office, `requireAgentAccess` gives the instance's owner: the gateway knows the signed-in account.
    const sub = authViaBackoffice() ? await import("@/lib/session").then((m) => m.currentUserId()) : userId;
    const session = cfg && sub ? await memberAccessToken() : null;
    if (!cfg || !sub || !session) return noStore({ direct: null });
    // Sensitive client: the device the back office just admitted (layer 6) is the only one the ticket opens for.
    const tip = (await requestTailnetClient())["X-Tailnet-Client"];
    const claims = ticketClaims({ sub, iid: id, pro: profile, sid, ...(tip ? { tip } : {}) });
    return noStore({ direct: { url: cfg.url, ticket: signTicket(cfg.secret, claims), session, expiresAt: claims.exp * 1000 } });
  } catch (e) {
    return handleError(e);
  }
}
