// Conversations the platform opens with an Expert for its own preparation, not for the member: the day-zero
// check (« Préparation du jour zéro : applique… », skill jour-zero). Its result is the readiness chip and
// banner; as a conversation it is noise in the rail (Leslie, 30/10: « routines inutiles »). No imports: tested.

const SYSTEM_START = /^\s*pr[ée]paration du jour z[ée]ro\b/i;

export function isSystemSession({ title, preview }: { title?: string | null; preview?: string | null }): boolean {
  return SYSTEM_START.test(title ?? "") || SYSTEM_START.test(preview ?? "");
}

// A part of a job the Expert hands to a helper of its own (« Relire une planche de 20 pages… [Image attached at: …] »,
// « Visual QA… », « output contract validator »): Hermes opens it as a conversation of the same Expert, named by
// the whole brief. It is the Expert's inner work, never the member's (Leslie, 01/12: Koffi, then Djénéba). Such a
// run has a dated id (« 20261201_214457_0a5b59 », not the web's 32 hex) and a brief for a title: on several lines,
// or long. A conversation from Telegram has a dated id too, but a short title.
const DATED_ID = /^\d{8}_\d{6}_[0-9a-f]{6}$/;
const BRIEF_MIN = 120;

export function isDelegatedRun({ id, title, preview }: { id: string; title?: string | null; preview?: string | null }): boolean {
  if (!DATED_ID.test(id)) return false;
  const label = (title || preview || "").trim();
  return label.includes("\n") || /\[image attached at:/i.test(label) || label.length >= BRIEF_MIN;
}
