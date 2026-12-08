import { isOpeningMessage } from "./coffret.ts";

// A conversation's name in the list, in French. Hermes names a conversation opened by a command in
// English (« Run tableau command #4 »): the member reads what it was for (Leslie, 29/10).
const COMMANDS: Record<string, string> = {
  tableau: "Tableau de bord",
  // The three commands the empty conversation runs behind plain words (Leslie, 31/10).
  onboarding: "Bien démarrer",
  memoire: "Sa mémoire",
  configuration: "Ses outils",
};

// « Run tableau command #4 », and since 03/11 « /tableau #3 » (Leslie's screenshot).
const COMMAND_TITLE = /^(?:Run \/?([\w-]+) command|\/([\w-]+))(?: #\d+)?$/i;
const COMMAND_PREVIEW = /^\/([\w-]+)\s*$/;

// La conversation qu'ouvre un coffret de Noël : son premier message est technique, jamais montré.
const OPENING_TITLE = "Bienvenue";

export function sessionTitle(title: string | null | undefined, preview: string | null | undefined): string | null {
  const opening = (v: string) => isOpeningMessage({ role: "user", content: v });
  const t = title?.trim() || "";
  const p = preview?.trim() || "";
  if (opening(t) || (!t && opening(p))) return OPENING_TITLE;
  const named = COMMAND_TITLE.exec(t);
  // Opened by a bare command and named by Hermes after it, in English (« Onboarding setup », « Memoire command help »,
  // Leslie 07/12 : « évitons l'anglais ») : the command's French name. A title without the command's word (a rename) stays.
  const sent = COMMAND_PREVIEW.exec(p)?.[1];
  const auto = sent && (!t || t.toLowerCase().includes(sent.toLowerCase())) ? sent : undefined;
  const command = (named?.[1] ?? named?.[2]) ?? auto;
  if (command) return COMMANDS[command.toLowerCase()] ?? `Commande ${command.toLowerCase()}`;
  return t || p || null;
}

/**
 * A message that is a bare command the app sent for the member (« /onboarding »), in the words of its
 * button; any other text as is. The member never reads a command (Leslie, 31/10).
 */
export function commandText(content: string, pronoun: "il" | "elle" | null = null): string {
  const name = COMMAND_PREVIEW.exec(content.trim())?.[1]?.toLowerCase();
  if (!name || !(name in COMMANDS)) return content;
  if (name === "memoire") return pronoun === "il" ? "Ce qu’il sait" : pronoun === "elle" ? "Ce qu’elle sait" : "Sa mémoire";
  return COMMANDS[name];
}
