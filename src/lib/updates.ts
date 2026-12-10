import { isProposal, type ProposalRow } from "./proposals.ts";
import type { ChatMarks, ChatProject } from "./chat-marks.ts";

// « Updates »: what an Expert brings up on its own lands in one fixed conversation at the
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

// A routine pass may bring up several facts, one block each between `---` lines (Leslie, 10/12 : « vois si tout ça va
// dans Updates »): each becomes its own card, named by its first bold words, else its first sentence.
export interface UpdateFact {
  title: string;
  text: string;
}

const RULE = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/m;
const BOLD = /\*\*([^*\n]{3,}?)\*\*/;

/** The facts of a proposal's text: one per block between `---` lines; a single block gives a single fact. */
export function updateFacts(text: string, maxTitle = 90): UpdateFact[] {
  const blocks = text
    .replace(/```[\s\S]*?(```|$)/g, (m) => m.replace(/^\s*-{3,}\s*$/gm, ""))
    .split(RULE)
    .map((b) => b.trim())
    .filter((b) => b.replace(/[^\p{L}\p{N}]/gu, "").length >= 3);
  if (blocks.length < 2) return [{ title: "", text: text.trim() }];
  return blocks.map((b) => {
    const bold = b.match(BOLD)?.[1]?.trim();
    // The Expert opens each fact with its family's icon (⏰ ✉️ 💡 📊 📅 ⚠️, Leslie 10/12): the title keeps it.
    const icon = b.match(/^\s*(\p{Extended_Pictographic}\uFE0F?)/u)?.[1];
    const first = updateSummary(b, maxTitle * 2).split(/(?<=[\p{Ll}\p{N}»)]{2}[.!?…])\s/u)[0] ?? "";
    let title = (bold && bold.length >= 8 ? bold : first).replace(/[\s:;,]+$/, "");
    if (title.length > maxTitle) title = `${title.slice(0, title.lastIndexOf(" ", maxTitle - 1)).trimEnd()}…`;
    if (icon && !title.startsWith(icon)) title = `${icon} ${title}`;
    return { title, text: b };
  });
}

/** A fact's card text: its summary without the title it already shows, starting on a capital. */
export function factBody(text: string, title: string, max = 260): string {
  const t = title.replace(/…$/, "").replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, "");
  // A deliverable link shows as its card under the text: its words are not repeated in the text.
  const bare = text.replace(/\s*:?\s*\[[^\]]*\]\((?:<)?(?:file:\/\/|sandbox:)?(?:\/home\/node|~)?\/?Livrables\/[^)]*\)/g, ".").replace(/\.\s*\./g, ".");
  let out = updateSummary(bare, max + title.length).replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, "");
  if (t && out.startsWith(t)) out = out.slice(t.length).replace(/^[\s,;:.!?–-]+/, "");
  out = out.charAt(0).toUpperCase() + out.slice(1);
  if (out.length <= max) return out;
  const cut = out.slice(0, max - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max / 2)).trimEnd()}…`;
}

/** A fact's own key, under its conversation's: « Plus tard » and « Oui, vas-y » act on one card, not the whole pass. */
export const factKey = (key: string, index: number) => `${key}#${index}`;

/** The day heading a card sits under: Aujourd’hui, Hier, else the weekday and date. */
export function dayLabel(at: number, now = Date.now()): string {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  if (at >= start.getTime()) return "Aujourd’hui";
  if (at >= start.getTime() - 86_400_000) return "Hier";
  const d = new Date(at).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return d.charAt(0).toUpperCase() + d.slice(1);
}
