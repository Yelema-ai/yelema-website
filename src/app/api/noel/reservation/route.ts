import { backoffice } from "@/lib/backoffice";
import { ipOf, tooManyAcross } from "@/lib/guest-session";
import { handleError, noStore, readJson } from "@/lib/http";

const FIELDS = ["nom", "canal", "contact", "expert", "carte"] as const;

// `POST /api/noel/reservation` — « 1 mois offert » de la page d'une carte, enregistré par le back-office (prospect).
export async function POST(request: Request) {
  try {
    const ip = ipOf(request);
    const limited = await tooManyAcross("code", ip);
    if (limited) return limited;
    const body = await readJson<Record<string, unknown>>(request);
    const kept = Object.fromEntries(FIELDS.map((k) => [k, typeof body[k] === "string" ? (body[k] as string).slice(0, 200) : undefined]));
    return noStore(await backoffice.noelReservation(kept, ip));
  } catch (e) {
    return handleError(e);
  }
}
