// Messages sent while an expert answers are steered into its turn; those it cannot take go out together
// as ONE next turn, in order, their files merged (each keeps its own bubble and chips). No imports, for
// `node --test`.

export const FOLLOW_UP_HEADER = "Compléments envoyés pendant ta réponse :";

export interface QueuedInput {
  text: string;
  files: string[];
}

export function batchQueued(items: QueuedInput[]): QueuedInput {
  const texts = items.map((i) => i.text.trim()).filter(Boolean);
  const text = items.length > 1 && texts.length > 0 ? [FOLLOW_UP_HEADER, ...texts].join("\n\n") : (texts[0] ?? "");
  return { text, files: [...new Set(items.flatMap((i) => i.files))] };
}

// A steer Hermes did not read comes back as `pending_steer`: the unread messages joined by "\n", always
// the latest ones. Returns how many trailing messages it covers, 0 when it matches none of them.
export function unreadSteerCount(texts: string[], pending: string): number {
  const want = pending.trim();
  for (let n = 1; n <= texts.length; n++) {
    if (texts.slice(-n).map((t) => t.trim()).join("\n") === want) return n;
  }
  return 0;
}

const STEER_OPEN = "[OUT-OF-BAND USER MESSAGE";
const STEER_CLOSE = "[/OUT-OF-BAND USER MESSAGE]";

/** A message the user added to a reply in progress, as Hermes stores it. */
export const isSteer = (content: string): boolean => content.trim().startsWith(STEER_OPEN);

// A steer read mid-turn is stored by Hermes inside its marker: show only what the user wrote.
export function steerText(content: string): string {
  const c = content.trim();
  if (!c.startsWith(STEER_OPEN) || !c.endsWith(STEER_CLOSE)) return content;
  const start = c.indexOf("\n");
  return start < 0 ? content : c.slice(start + 1, -STEER_CLOSE.length).trim();
}

/** `item` placed just before the bubble `beforeId` (a reply in progress), else at the end. */
export function insertBefore<T extends { id: string }>(list: readonly T[], beforeId: string, item: T): T[] {
  const i = list.findIndex((m) => m.id === beforeId);
  return i < 0 ? [...list, item] : [...list.slice(0, i), item, ...list.slice(i)];
}

/** A reply in progress, as far as the split needs it. */
export interface ReplyPart {
  id: string;
  content: string;
  status?: unknown;
  compacting?: boolean;
  said?: string[];
  tools?: { status: string }[];
  approvals?: { state: string }[];
}

/** Whether a reply in progress already shows something: text, a step or a tool. */
export function hasWritten(m: ReplyPart): boolean {
  return Boolean(m.content.trim() || m.said?.length || m.tools?.length);
}

/** A message added during a reply that has written something (Leslie B, 08/12): what is written stays, the
 *  message follows, and the reply goes on below it. Running tools and open cards move to the new part. */
export function splitReply<T extends ReplyPart>(m: T, nextId: string): { frozen: T; next: T } {
  const running = (t: { status: string }) => t.status === "running";
  const open = (a: { state: string }) => a.state === "pending" || a.state === "sending";
  const frozen = { ...m, status: undefined, compacting: false, tools: m.tools?.filter((t) => !running(t)), approvals: m.approvals?.filter((a) => !open(a)) };
  const moved = m.approvals?.filter(open);
  const next = { ...m, id: nextId, content: "", said: undefined, tools: m.tools?.filter(running) ?? [], approvals: moved?.length ? moved : undefined };
  return { frozen, next };
}

/** The list once a reply is split: `oldId` becomes `frozen`, followed by the message and the new part. */
export function placeSplit<T extends { id: string }>(list: readonly T[], oldId: string, frozen: T, added: T, next: T): T[] {
  const rest = list.filter((m) => m.id !== added.id && m.id !== next.id);
  const i = rest.findIndex((m) => m.id === oldId);
  return i < 0 ? [...rest, added, next] : [...rest.slice(0, i), frozen, added, next, ...rest.slice(i + 1)];
}
