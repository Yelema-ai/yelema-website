import { backoffice } from "@/lib/backoffice";
import { boundedText } from "@/lib/bounded-body";
import { activatedView, canonicalCode, cardView, checkSignup } from "@/lib/coffret";
import { cardFailure, guardCard } from "@/lib/coffret-server";
import { ipOf, noStore } from "@/lib/guest-session";
import { apiError, json } from "@/lib/http";
import { readSession } from "@/lib/session";

const MAX_BODY = 8_192;

const parsedJson = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
};

// `POST /noel/c/<code>/activate` — l'inscription, une seule fois. Un navigateur déjà connecté à cet espace (2e carte
// du coffret) passe sa session : le back-office n'envoie alors pas d'e-mail.
export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const refused = guardCard(request, code, "activate");
  if (refused) return refused;
  const token = canonicalCode(code) as string;
  try {
    const raw = await boundedText(request, MAX_BODY);
    if (raw === null) return apiError("Ce formulaire est trop long.", 413, "too_large");
    const ip = ipOf(request);
    const card = cardView(await backoffice.noelCard(token, ip));
    const checked = checkSignup(parsedJson(raw), card.askChildren);
    if (!checked.ok) return noStore(json({ error: { code: "invalid_field", field: checked.field, message: checked.message } }, 422));
    const member = (await readSession())?.accessToken ?? null;
    return noStore(json(activatedView(await backoffice.noelActivate(token, checked.value, ip, member))));
  } catch (e) {
    return cardFailure(e);
  }
}
