// An Expert the company renamed (Djénéba → Alma) must never show its catalogue name again (Leslie, 11/12 : « dès
// qu'un nom est changé, ça ne doit plus apparaître »). What the instance wrote before the rename keeps it: routine
// names, conversation titles (« Votre journée (Djénéba) »), notifications. They show under the new name. No imports: tested.

export interface Rename {
  /** The names it had: the catalogue's first name and its drive folder (« Djénéba », « Djeneba »). */
  old: readonly string[];
  now: string;
}

const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "");
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Who was renamed, from the Experts' list: the old names that differ from the one shown now. */
export function renamesOf(experts: readonly { displayName: string; defaultName?: string | null; driveFolder?: string | null }[]): Rename[] {
  const out: Rename[] = [];
  for (const e of experts) {
    const now = e.displayName?.trim();
    if (!now) continue;
    const old = [...new Set([e.defaultName, e.driveFolder].filter((n): n is string => !!n?.trim()).flatMap((n) => [n.trim(), plain(n.trim())]))].filter(
      (n) => plain(n).toLowerCase() !== plain(now).toLowerCase()
    );
    if (old.length) out.push({ old, now });
  }
  return out;
}

/** The text with each old name, as a whole word, replaced by the new one. */
export function withNewNames(text: string, renames: readonly Rename[]): string {
  let t = text;
  for (const r of renames) {
    const names = r.old.map(escape).join("|");
    const vowel = /^[aeiouyhàâéèêëîïôöùûü]/i.test(plain(r.now));
    // « de Djénéba » → « d’Alma », « d’Ibrahim » → « de Victor » : the French elision follows the new name.
    t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])([Dd])(?:e |['’])(${names})(?![\\p{L}\\p{N}])`, "gu"), (_m, d: string) => (vowel ? `${d}’${r.now}` : `${d}e ${r.now}`));
    t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])(?:${names})(?![\\p{L}\\p{N}])`, "gu"), r.now);
  }
  return t;
}

// The list the app shows, set by the Experts' provider: every title shown goes through `renamed`.
let current: Rename[] = [];
export function setRenames(next: Rename[]): void {
  current = next;
}
export function renamed(text: string): string;
export function renamed(text: string | null | undefined): string | null | undefined;
export function renamed(text: string | null | undefined): string | null | undefined {
  return text && current.length ? withNewNames(text, current) : text;
}
