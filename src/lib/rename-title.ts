// The engine keeps conversation names unique and refuses a name already taken (409). A member who
// picks an existing name gets it with « (2) », « (3) »… as a file manager does (Leslie, 30/11).
export const TITLE_MAX = 200;

export function titleCandidates(title: string, tries = 5): string[] {
  const base = title.trim().slice(0, TITLE_MAX);
  if (!base) return [];
  const out = [base];
  for (let n = 2; n <= tries; n++) {
    const suffix = ` (${n})`;
    out.push(base.slice(0, TITLE_MAX - suffix.length) + suffix);
  }
  return out;
}
