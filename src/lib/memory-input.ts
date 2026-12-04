// What a member hands the company memory, made plain before it is sent (Leslie, 02/12): several sites at once
// (pasted list, CSV or Excel file), the same link or document never twice, and the back office's raw errors
// (« Honcho POST /messages → HTTP 402 … », « Headers Overflow Error ») said in French.
import type { MemoryItem } from "./memory";

/** An address as typed (« unifood.ci », « www.unifood.ci/ ») made a full link. */
export const siteUrl = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`);

/** One key per site: no scheme, no « www. », no trailing slash, case of the host ignored, query and anchor dropped. */
export function siteKey(url: string): string {
  try {
    const u = new URL(siteUrl(url.trim()));
    const path = u.pathname.replace(/\/+$/, "");
    return `${u.hostname.toLowerCase().replace(/^www\./, "")}${path}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

// A link or a bare domain (« unifood.ci », « https://a.b/c »); a mail address or a word is not one.
const LINK = /^(?:https?:\/\/)?(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(?::\d+)?(?:[/?#][^\s]*)?$/i;

/** The sites found in a pasted text or a file's text: one per line, or separated by commas, semicolons, spaces. */
export function parseSites(text: string): string[] {
  const out = new Map<string, string>();
  for (const raw of text.split(/[\s,;|"'<>()[\]]+/)) {
    const t = raw.replace(/[.,;:!?]+$/, "");
    if (!t || t.includes("@") || !LINK.test(t)) continue;
    let url: string;
    try {
      url = new URL(siteUrl(t)).toString().replace(/\/$/, "");
    } catch {
      continue;
    }
    const key = siteKey(url);
    if (!out.has(key)) out.set(key, url);
  }
  return [...out.values()];
}

/** The text of a list file: CSV or plain text as is, Excel (.xlsx) from its cells and links. */
export async function fileText(file: File): Promise<string> {
  if (!/\.xlsx$/i.test(file.name) && !file.type.includes("spreadsheetml")) return file.text();
  const { default: JSZip } = await import("jszip");
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parts = Object.keys(zip.files).filter((n) => /^xl\/(sharedStrings\.xml|worksheets\/(_rels\/)?sheet\d+\.xml(\.rels)?)$/.test(n));
  const texts = await Promise.all(parts.map((n) => zip.file(n)!.async("string")));
  // Cells (<t>, inline <is>) and hyperlinks (Target="…") are enough: the rest of the XML is dropped.
  return texts
    .join(" ")
    .replace(/Target="([^"]+)"/g, " $1 ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&");
}

/** A list file the window takes: Excel, CSV or plain text. */
export const isListFile = (file: File) => /\.(xlsx|csv|txt)$/i.test(file.name);

/** The item already in memory with this link, if any. */
export function sameSite(items: MemoryItem[], url: string): MemoryItem | undefined {
  const key = siteKey(url);
  return items.find((i) => i.kind === "website" && i.url && siteKey(i.url) === key);
}

const plainName = (n: string) => n.normalize("NFC").trim().toLowerCase();

/** The document already in memory under this file name (or title), if any. */
export function sameDocument(items: MemoryItem[], fileName: string): MemoryItem | undefined {
  const key = plainName(fileName);
  return items.find((i) => i.kind === "document" && [i.fileName, i.title].some((n) => n && plainName(n) === key));
}

// The back office hands over what the last try said, often an English line from a service. Said in French, with
// what happens next; an unknown text that is already French stays as is.
const ERRORS: [RegExp, string][] = [
  [/\b402\b|insufficient credits?|payment required|quota|credit/i, "Le service qui range la mémoire des Experts est à court de crédit : l’envoi reprendra quand il sera rechargé."],
  [/headers? overflow|header.*too large|\b431\b/i, "Ce site répond d’une façon que nous ne savons pas lire. Ajoutez plutôt une page précise du site, ou déposez son contenu en document."],
  [/\b40[13]\b|forbidden|unauthori[sz]ed|access denied|captcha|cloudflare/i, "Ce site refuse d’être lu par un robot. Déposez son contenu en document."],
  [/\b404\b|not found/i, "Cette page n’existe plus. Vérifiez l’adresse."],
  [/enotfound|getaddrinfo|dns|could not resolve|name not resolved/i, "Cette adresse ne mène à aucun site. Vérifiez l’orthographe."],
  [/timed? ?out|timeout|etimedout|econnreset|econnrefused|socket hang up|fetch failed|unreachable|injoignable/i, "Ce site ne répond pas pour l’instant. Il sera relu au prochain passage de la semaine."],
  [/too large|payload|\b413\b|file size/i, "Ce document est trop lourd pour être lu en une fois. Coupez-le en plusieurs fichiers."],
  [/unsupported|mime|content[- ]type|cannot parse|parse error/i, "Ce format n’est pas lisible par les Experts. Déposez-le en PDF ou en texte."],
  [/\b5\d\d\b|internal server error|bad gateway|service unavailable/i, "Le service qui range la mémoire ne répond pas pour l’instant. Réessayez plus tard."],
];

const ENGLISH = /\b(the|error|failed|request|response|could not|unable|http|invalid|status)\b|→|POST|GET/i;

export function memoryErrorText(raw: string | null | undefined): string | null {
  const t = (raw ?? "").trim();
  if (!t) return null;
  for (const [motif, texte] of ERRORS) if (motif.test(t)) return texte;
  return ENGLISH.test(t) ? "L’envoi n’a pas abouti. Supprimez-le puis ajoutez-le de nouveau ; si cela se répète, prévenez-nous." : t;
}
