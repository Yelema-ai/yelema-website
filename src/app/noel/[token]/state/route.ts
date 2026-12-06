import { backoffice } from "@/lib/backoffice";
import { cardView } from "@/lib/coffret";
import { cardFailure, guardCard } from "@/lib/coffret-server";
import { ipOf, noStore } from "@/lib/guest-session";
import { json } from "@/lib/http";

// `GET /noel/<token>/state` — où en est la carte (l'attente la relit toutes les 2 s).
export async function GET(request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const refused = guardCard(request, token, "read");
  if (refused) return refused;
  try {
    return noStore(json(cardView(await backoffice.noelCard(token, ipOf(request)))));
  } catch (e) {
    return cardFailure(e);
  }
}
