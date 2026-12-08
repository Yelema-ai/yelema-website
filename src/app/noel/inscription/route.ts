import { backoffice } from "@/lib/backoffice";
import { boundedText } from "@/lib/bounded-body";
import { checkRegistration } from "@/lib/coffret";
import { cardFailure, guardSignIn, jsonObject } from "@/lib/coffret-server";
import { ipOf, noStore } from "@/lib/guest-session";
import { json } from "@/lib/http";

// `POST /noel/inscription` — le portail : l'entreprise s'inscrit, un lien de confirmation part par e-mail.
export async function POST(request: Request) {
  const refused = guardSignIn(request);
  if (refused) return refused;
  try {
    const checked = checkRegistration(jsonObject(await boundedText(request, 2_048)));
    if (!checked.ok) return noStore(json({ error: { code: "invalid_field", field: checked.field, message: checked.message } }, 422));
    return noStore(json(await backoffice.noelRegister(checked.value, ipOf(request))));
  } catch (e) {
    return cardFailure(e);
  }
}
