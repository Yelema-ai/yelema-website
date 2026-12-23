import { backoffice } from "@/lib/backoffice";
import { ipOf } from "@/lib/guest-session";
import { handleError, noStore } from "@/lib/http";
import { keepGrant } from "../_grant";

// `POST /api/noel/appel/calls` — the SDK's "connect" for the shared Santa (no account): the back office picks the kiosk.
export async function POST(request: Request) {
  try {
    const { grant, ...opened } = await backoffice.noelAppel(ipOf(request));
    await keepGrant(grant);
    return noStore(opened);
  } catch (e) {
    return handleError(e);
  }
}
