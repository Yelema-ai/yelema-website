import { cookies } from "next/headers";

// The browser's right on ITS Santa call, from the back office: kept here, httpOnly, never readable by the page.
export const GRANT_COOKIE = "noel_appel";
const GRANT_RE = /^[\w.-]{20,300}$/;

export async function keepGrant(grant: unknown): Promise<void> {
  if (typeof grant !== "string" || !GRANT_RE.test(grant)) return;
  (await cookies()).set(GRANT_COOKIE, grant, { httpOnly: true, secure: true, sameSite: "strict", path: "/api/noel/appel", maxAge: 45 * 60 });
}

export async function grantOf(): Promise<string | null> {
  const v = (await cookies()).get(GRANT_COOKIE)?.value ?? "";
  return GRANT_RE.test(v) ? v : null;
}
