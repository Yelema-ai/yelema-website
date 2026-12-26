import { agent37 } from "@/lib/agent37";
import { requireAgentAccess } from "@/lib/auth";
import { ApiError, handleError, json } from "@/lib/http";
import { profileQuery, resolveProfile } from "@/lib/profiles";
import { passAnswer } from "@/lib/updates";

type Ctx = { params: Promise<{ id: string }> };

// `?profile=…&ids=a,b,c`: what each routine pass brought up, the cards of Updates, in one read (Leslie, 21/12 : the
// cards stayed grey, read one after the other). A finished pass never changes (later replies are not its text): kept.
const MAX_IDS = 40;
const PARALLEL = 6;
const SESSION_ID = /^[A-Za-z0-9_.:-]{1,128}$/;
const KEPT_MAX = 4_000;
const kept = new Map<string, string>();

function keep(key: string, text: string) {
  if (kept.size >= KEPT_MAX) kept.delete(kept.keys().next().value as string);
  kept.set(key, text);
}

export async function GET(request: Request, { params }: Ctx) {
  try {
    const { id } = await params;
    const { row } = await requireAgentAccess(id);
    const url = new URL(request.url);
    const query = profileQuery(await resolveProfile(row, url.searchParams.get("profile")));
    const ids = [...new Set((url.searchParams.get("ids") ?? "").split(",").filter((s) => SESSION_ID.test(s)))];
    if (!ids.length || ids.length > MAX_IDS) throw new ApiError(400, "invalid_request", "Liste de conversations invalide.");
    const texts: Record<string, string> = {};
    const todo = ids.filter((sid) => {
      const got = kept.get(`${id}|${query}|${sid}`);
      if (got !== undefined) texts[sid] = got;
      return got === undefined;
    });
    // A few at a time: one instance answers them all.
    for (let i = 0; i < todo.length; i += PARALLEL) {
      await Promise.all(
        todo.slice(i, i + PARALLEL).map(async (sid) => {
          try {
            const { history, active_response_id } = await agent37.getSession(id, sid, query);
            const text = passAnswer(history ?? []);
            texts[sid] = text;
            if (!active_response_id) keep(`${id}|${query}|${sid}`, text);
          } catch {
            // Left out: the card asks again at the next read.
          }
        })
      );
    }
    return json({ texts });
  } catch (e) {
    return handleError(e);
  }
}
