import { isProposal, type ProposalRow } from "./proposals.ts";
import type { ChatMarks, ChatProject } from "./chat-marks.ts";

// « Updates » (Leslie, 09/12, option C): what an Expert brings up on its own lands in one fixed conversation at the
// head of its rail, as cards, instead of a new conversation per proposal. Taking one up (Creuser, Oui) makes it a
// conversation of the list, filed in the project it names; Updates keeps a link to it. No `@/` imports: tested.

/** The rail's address for Updates: ?session=updates. Hermes ids never take this form. */
export const UPDATES_SESSION = "updates";
export const isUpdates = (id: string | null | undefined) => id === UPDATES_SESSION;

const MAX_KEPT = 500;
const fold = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** A proposal not taken up yet: a card of Updates, not a row of the list. */
export function inUpdates(s: ProposalRow, key: string, marks: ChatMarks): boolean {
  return isProposal(s) && !(marks.dug ?? []).includes(key);
}

/** Taken up: out of Updates into the list, in the project it names unless it already sits in one. */
export function dig(marks: ChatMarks, key: string, projectId?: string | null): ChatMarks {
  const next: ChatMarks = {
    ...marks,
    dug: [key, ...(marks.dug ?? []).filter((k) => k !== key)].slice(0, MAX_KEPT),
    later: (marks.later ?? []).filter((k) => k !== key),
  };
  if (projectId && !marks.inProject?.[key]) next.inProject = { ...(marks.inProject ?? {}), [key]: projectId };
  return next;
}

/** « Plus tard » puts a card aside, at the bottom of Updates; « Reprendre » brings it back. */
export function setLater(marks: ChatMarks, key: string, on: boolean): ChatMarks {
  const rest = (marks.later ?? []).filter((k) => k !== key);
  return { ...marks, later: on ? [key, ...rest].slice(0, MAX_KEPT) : rest };
}

/** The project a proposal names (its title first, then its text), the longest name winning; null when none. */
export function projectNamed(title: string, text: string, projects: readonly ChatProject[]): ChatProject | null {
  const words = (t: string) => ` ${fold(t).replace(/[^\p{L}\p{N}]+/gu, " ")} `;
  const hay = [words(title), words(text)];
  const sorted = [...projects].sort((a, b) => b.name.length - a.name.length);
  for (const h of hay) {
    const hit = sorted.find((p) => {
      const n = words(p.name).trim();
      return n.length >= 3 && h.includes(` ${n} `);
    });
    if (hit) return hit;
  }
  return null;
}

const GREETING = /^(?:bonjour|bonsoir|salut|hello|coucou)(?:\s+[^\s.!?,]+){0,2}\s*[.!,]\s*/i;

/** What a card says: the first lines that say something, cards, tags and tables out, at most `max` characters. */
export function updateSummary(text: string, max = 260): string {
  const body = text
    .replace(/```[\s\S]*?(```|$)/g, "\n")
    .replace(/<(yelema-[\w-]+)[^>]*>[\s\S]*?<\/\1>/g, "\n")
    .replace(/<[^>]+>/g, "");
  let out = "";
  for (const raw of body.split("\n")) {
    if (/^\s*\|/.test(raw) || /^\s*[-=_*]{3,}\s*$/.test(raw) || /^\s*#/.test(raw)) continue;
    const line = raw
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*_`>~]+/g, "")
      .replace(/^\s*(?:[-•]|\d+[.)])\s+/, "")
      .replace(/\s+/g, " ")
      .trim()
      .replace(out ? /^$/ : GREETING, "")
      .trim();
    if (line.replace(/[^\p{L}\p{N}]/gu, "").length < 3) continue;
    out = out ? `${out} ${line}` : line;
    if (out.length >= max) break;
  }
  if (out.length <= max) return out;
  const cut = out.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2)).trimEnd()}…`;
}

/** The day heading a card sits under: Aujourd’hui, Hier, else the weekday and date. */
export function dayLabel(at: number, now = Date.now()): string {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (at >= start.getTime()) return "Aujourd’hui";
  if (at >= start.getTime() - 86_400_000) return "Hier";
  const d = new Date(at).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return d.charAt(0).toUpperCase() + d.slice(1);
}
