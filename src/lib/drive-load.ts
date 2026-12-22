// What the file browser shows when a folder cannot be read. No React, no `@/` import: tested.

import { withoutAccents } from "./drive-paths.ts";
import type { FileListResponse } from "./types.ts";

/** A folder that cannot be read: an error (false), the drive's root (true), or, for an Expert's own folder, its
 * accent-free spelling then an empty folder ("home"), never the whole drive. */
export type LoadMode = boolean | "home";

export interface LoadRequest {
  target?: string;
  mode: LoadMode;
}

export type FolderReading =
  | { kind: "show"; res: FileListResponse }
  | { kind: "root" }
  /** `retry` is the reading that failed, as it was asked (same folder, same mode). */
  | { kind: "error"; message: string; retry: LoadRequest };

const statusOf = (e: unknown): number | null =>
  typeof e === "object" && e !== null && "status" in e && typeof e.status === "number" ? e.status : null;

/** The drive answered that the folder does not exist: the only failure that reads as an empty folder. */
export const isMissingFolder = (e: unknown): boolean => statusOf(e) === 404;

// Leslie, 21/12 (Livrables de Kouassi) : « Le service est momentanément indisponible » restait affiché. L'ordinateur
// de l'Expert qui se réveille, ou un passage lent, répond 502, 503 ou 504 (ou pas du tout) : l'app réessaie seule.
/** A failure that may pass by itself (the instance waking, a slow gateway, the network). */
export const isTransient = (e: unknown): boolean => {
  const s = statusOf(e);
  return s === null || s === 0 || s === 408 || s === 429 || s === 502 || s === 503 || s === 504;
};

/** How long to wait before each new reading after a passing failure; then the error and « Réessayer ». */
export const WAKE_DELAYS_MS: readonly number[] = [2_000, 5_000, 10_000];

// Leslie, 22/12 (carte Kouassi terminée, « Voir mes livrables ») : « Ouverture du dossier… » tournait sans fin, la
// lecture ne recevait jamais de réponse. Une lecture sans réponse compte comme une passerelle lente (504) : réessayée,
// puis l'erreur et « Réessayer », jamais une attente sans fin.
export const LIST_TIMEOUT_MS = 15_000;

/** `p`, or a 504-like failure after `ms` without an answer. */
export function withTimeout<T>(p: Promise<T>, ms: number = LIST_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error("Le dossier ne répond pas pour l’instant."), { status: 504 })), ms);
  });
  return Promise.race([p, late]).finally(() => clearTimeout(timer));
}

const UNAVAILABLE = /momentanément indisponible|n’a pas pu|Failed to fetch|NetworkError/i;
export const loadErrorMessage = (e: unknown): string => {
  const m = e instanceof Error ? e.message : "";
  if (!m) return "Ce dossier n’a pas pu être ouvert.";
  return isTransient(e) && UNAVAILABLE.test(m) ? "Le dossier ne répond pas pour l’instant." : m;
};

/** What follows a failed reading of `req.target` (`e`); `fetchList` reads the folder's other spelling. */
export async function afterFailedRead(
  e: unknown,
  req: LoadRequest,
  fetchList: (path: string) => Promise<FileListResponse>,
): Promise<FolderReading> {
  const { target, mode } = req;
  if (mode === "home" && target && isMissingFolder(e)) {
    const plain = withoutAccents(target);
    if (plain !== target) {
      try {
        return { kind: "show", res: await fetchList(plain) };
      } catch (err) {
        if (!isMissingFolder(err)) return { kind: "error", message: loadErrorMessage(err), retry: req };
      }
    }
    return { kind: "show", res: { path: target, parentPath: null, entries: [], truncated: false } };
  }
  if (mode === true && target) return { kind: "root" };
  return { kind: "error", message: loadErrorMessage(e), retry: req };
}
