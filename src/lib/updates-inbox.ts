// The Updates page (Leslie, 21/12): one menu entry, two tabs. « Updates » lists what the team brought up on its own,
// « À traiter » what waits on the member, both as one line per subject. This file sorts À traiter into its groups and
// keeps what the member has already seen, so « Tout marquer comme lu » clears the count. No `@/` imports: tested.

import type { Inbox, InboxItem } from "./a-traiter.ts";
import type { PendingApproval } from "./pending-approvals.ts";

export type InboxEntry = { type: "approval"; p: PendingApproval } | { type: "item"; i: InboxItem };
export type SectionId = "bloque" | "promesses" | "questions" | "info";

export const SECTION_LABEL: Record<SectionId, string> = { bloque: "Bloqué", promesses: "Tes promesses", questions: "Questions", info: "Pour information" };

export const entryKey = (e: InboxEntry): string => (e.type === "approval" ? `accord:${e.p.requestId}` : `item:${e.i.agentId}/${e.i.id}`);

/**
 * Where an item of the instance goes: what blocks first, then the member's promises, questions, the rest. The
 * Veilleur's proposals are Updates (Leslie, 21/12): nothing waits on the member there, so null. A routine that failed
 * (engine V5, source « routine ») or whose send was held (engine L61, id « routine-bloquee:… ») is blocking too.
 */
export function sectionOf(i: Pick<InboxItem, "kind" | "source"> & { id?: string }): SectionId | null {
  if (i.source === "veilleur") return null;
  if (i.kind === "valider" || i.source === "tache" || i.source === "routine" || i.id?.startsWith("routine-bloquee:")) return "bloque";
  if (i.kind === "demander") return "questions";
  if (i.source === "greffier") return "promesses";
  return "info";
}

/** À traiter in its groups, in order, empty ones left out; the agreements asked live are blocking. */
export function inboxSections(inbox: Inbox): { id: SectionId; entries: InboxEntry[] }[] {
  const by: Record<SectionId, InboxEntry[]> = { bloque: inbox.approvals.map((p) => ({ type: "approval", p })), promesses: [], questions: [], info: [] };
  for (const g of inbox.groups)
    for (const i of g.items) {
      const id = sectionOf(i);
      if (id) by[id].push({ type: "item", i });
    }
  return (["bloque", "promesses", "questions", "info"] as const).map((id) => ({ id, entries: by[id] })).filter((s) => s.entries.length);
}

/** How many of these keys the member has not opened or marked as read. */
export const unseenCount = (keys: readonly string[], seen: ReadonlySet<string>): number => keys.filter((k) => !seen.has(k)).length;

/** The seen keys still worth keeping: those of the list, so the set never grows past it. */
export const keepSeen = (seen: Iterable<string>, keys: readonly string[]): string[] => {
  const live = new Set(keys);
  return [...seen].filter((k) => live.has(k));
};

/** The chip of a line whose Expert already made something: « 1 document prêt », « 3 documents prêts ». */
export const readyText = (docs: number): string | null => (docs <= 0 ? null : docs === 1 ? "1 document prêt" : `${docs} documents prêts`);
