// When the back office moves a member's instance (a switch to another machine), the open page must say so, never
// « Expert introuvable » in red: `migrating` while it runs (a banner), `instance_moved` once the page holds the old
// instance (it reloads onto the new one).

export const MIGRATING_TEXT = "Votre espace est en cours de migration. Il revient dans quelques minutes.";
export const MOVED_TEXT = "Votre espace a changé de serveur : la page va se recharger.";
export const MIGRATING_EVENT = "yelema:migrating";
/** How long one `migrating` answer keeps the banner up; each new one extends it. */
export const MIGRATING_HOLD_MS = 90_000;
const RELOAD_KEY = "yelema:moved-reload";
const RELOAD_GAP_MS = 30_000;

/** The same expert address on the member's current instance (after a switch), segments and query kept. */
export function movedExpertPath(agentId: string, segments: string[] | undefined, query: Record<string, string | string[] | undefined>): string {
  const tail = (segments ?? []).map(encodeURIComponent).join("/");
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) for (const one of Array.isArray(v) ? v : v === undefined ? [] : [v]) q.append(k, one);
  const qs = q.toString();
  return `/experts/${encodeURIComponent(agentId)}${tail ? `/${tail}` : ""}${qs ? `?${qs}` : ""}`;
}

/** A reload at most every 30 s, so a page that keeps the old id (cache, back button) never loops. */
export function mayReload(last: number | null, now: number): boolean {
  return last === null || !Number.isFinite(last) || now - last >= RELOAD_GAP_MS;
}

function reloadOnce(): void {
  let last: number | null = null;
  try {
    last = Number(window.sessionStorage.getItem(RELOAD_KEY)) || null;
  } catch {}
  const now = Date.now();
  if (!mayReload(last, now)) return;
  try {
    window.sessionStorage.setItem(RELOAD_KEY, String(now));
  } catch {}
  // The page route sends the old instance id to the member's current one (`/experts/[agentId]`).
  window.location.reload();
}

/** Called with the code of every refused API call. */
export function noteInstanceMove(code: string | null): void {
  if (typeof window === "undefined") return;
  if (code === "migrating") window.dispatchEvent(new CustomEvent(MIGRATING_EVENT));
  if (code === "instance_moved") reloadOnce();
}
