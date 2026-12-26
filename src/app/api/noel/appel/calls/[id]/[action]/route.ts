import { backoffice } from "@/lib/backoffice";
import { ipOf } from "@/lib/guest-session";
import { ApiError, handleError, noStore } from "@/lib/http";
import { signalingStep } from "@/lib/voice";
import { signalingBody } from "../../../../../voice/_shared";
import { grantOf } from "../../../_grant";

// `/api/noel/appel/calls/{id}/{offer|ice|status|end|feedback}` — the Santa call's signaling, for the browser holding its right.
async function relay(request: Request, params: Promise<{ id: string; action: string }>) {
  try {
    const { id, action } = await params;
    const step = signalingStep(id, action, request.method);
    const grant = await grantOf();
    if (!step || !grant) throw new ApiError(404, "not_found", "Cet appel est introuvable.");
    const body = request.method === "GET" ? undefined : await signalingBody(request);
    return noStore(await backoffice.noelAppelSignal(grant, id, step, body, ipOf(request)));
  } catch (e) {
    return handleError(e);
  }
}

type Ctx = { params: Promise<{ id: string; action: string }> };
export const GET = (request: Request, { params }: Ctx) => relay(request, params);
export const POST = (request: Request, { params }: Ctx) => relay(request, params);
export const PATCH = (request: Request, { params }: Ctx) => relay(request, params);
