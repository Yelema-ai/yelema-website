import { agent37, Agent37Error } from "@/lib/agent37";
import { requireAgentAccess } from "@/lib/auth";
import { handleError, json, readJson } from "@/lib/http";
import { answerReply, isFingerprint, isSendChoice, isSendId } from "@/lib/pending-sends";
import { DEFAULT_PROFILE, resolveProfile } from "@/lib/profiles";

type Ctx = { params: Promise<{ id: string; sendId: string }> };

// The member's late answer to a parked send: the instance runs it once, as shown (fingerprint), or drops it.
// Asked once: a cut or a failure answers 502 and the browser reads the list again instead of posting twice.
export async function POST(request: Request, { params }: Ctx) {
  try {
    const { id, sendId } = await params;
    const { row } = await requireAgentAccess(id);
    const body = await readJson<{ choice?: unknown; fingerprint?: unknown; profile?: unknown }>(request);
    const profile = await resolveProfile(row, body.profile, "known");
    const choice = body.choice;
    if (!isSendId(sendId) || !isSendChoice(choice)) return json({ status: "error" }, 400);
    const fingerprint = choice === "once" ? body.fingerprint : undefined;
    if (choice === "once" && !isFingerprint(fingerprint)) return json({ status: "error" }, 400);

    const upstream = await agent37
      .answerPendingSend(id, sendId, { choice, ...(isFingerprint(fingerprint) ? { fingerprint } : {}), ...(profile !== DEFAULT_PROFILE ? { profile } : {}) })
      .catch((e: unknown) => {
        if (e instanceof Agent37Error) throw e;
        console.error("[chat/pending-approvals] answer", e instanceof Error ? e.message : e);
        return null;
      });
    if (!upstream) return json({ status: "error" }, 502);
    const reply = answerReply(upstream.status, await upstream.json().catch(() => null));
    if (reply.http === 502) console.error(`[chat/pending-approvals] upstream ${upstream.status}`);
    return json(reply.body, reply.http);
  } catch (e) {
    return handleError(e);
  }
}

// The call lasts as long as the send itself.
export const maxDuration = 120;
