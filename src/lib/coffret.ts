// Le coffret de Noël (une carte = un Expert pour 10 jours) : formes, validation, étapes de la page et message
// technique d'ouverture. Pur, sans import : testé avec `node --test`.

export const NOEL_PATH = "/noel";

// ---- Les codes et les cartes imprimées ------------------------------------------------------------------

/** Les signes d'un code (sans 0/O, 1/I/L), comme le back-office les tire. */
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

/** Code tapé ou lu → forme canonique `7KQ2M9XD` ; tolère casse, espaces, tirets et un préfixe `FATIMA ·`. */
export function canonicalCode(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 60) return null;
  const tail = raw.toUpperCase().replace(/^[^·:]*[·:]/, "").replace(/[\s-]/g, "");
  return tail.length === 8 && [...tail].every((c) => CODE_ALPHABET.includes(c)) ? tail : null;
}
export const displayCode = (canonical: string): string => `${canonical.slice(0, 4)}-${canonical.slice(4)}`;

/** Les 6 cartes imprimées : leur adresse (`/<slug>`), l'Expert et sa présentation. Textes à relire (Leslie). */
export interface CoffretCard { slug: string; key: string; name: string; role: string; gift: string; intro: string }
export const COFFRET_CARDS: readonly CoffretCard[] = [
  { slug: "adjoua", key: "adjoua-noel", name: "Adjoua", role: "Ressources humaines", gift: "Votre recrutement", intro: "Je t’aide à recruter : la fiche de poste, l’annonce, le tri des candidatures et les questions d’entretien. En 10 jours, ton prochain recrutement est prêt à partir." },
  { slug: "kouassi", key: "kouassi-noel", name: "Kouassi", role: "Commercial", gift: "Votre pitch commercial", intro: "Je construis avec toi ton pitch : ce que tu vends, à qui, et pourquoi on doit t’acheter. Tu repars avec un argumentaire prêt à dire et à envoyer." },
  { slug: "fatima", key: "fatima-noel", name: "Fatima", role: "Marketing", gift: "Un mois de réseaux", intro: "Je prépare avec toi un mois de publications pour tes réseaux : les idées, les textes et les visuels, au rythme qui te convient." },
  { slug: "koffi", key: "koffi-noel", name: "Koffi", role: "Design de marque", gift: "Votre site internet", intro: "Je t’aide à poser ta marque et ton site : ce que tu dis, comment tu le montres, et une première version de ton site." },
  { slug: "djeneba", key: "djeneba-noel", name: "Djénéba", role: "Direction", gift: "Votre plan 2027", intro: "Je t’accompagne pour écrire ton plan 2027 : tes priorités, tes chiffres et tes étapes, dans un document clair à partager." },
  { slug: "santa", key: "pere-noel", name: "Père Noël", role: "Pour toute la famille", gift: "Les contes de Noël", intro: "J’invente avec toi des contes de Noël pour tes enfants, avec leurs prénoms, à lire ou à écouter le soir." },
];
export const coffretCard = (slug: string): CoffretCard | null => COFFRET_CARDS.find((c) => c.slug === slug) ?? null;

/** L'accueil affiché tout de suite à l'ouverture d'une conversation vide (l'Expert répond au premier message). */
export function welcomeOf(card: Pick<MemberCard, "expert" | "greetName">): string | null {
  const known = COFFRET_CARDS.find((c) => c.key === card.expert.key);
  if (!known) return null;
  return `Joyeux Noël${card.greetName ? ` ${card.greetName}` : ""} ! Je suis ${known.key === "pere-noel" ? "le Père Noël" : known.name}.\n\n${known.intro}\n\nPar quoi veux-tu commencer ?`;
}

/** Sous-domaine de l'espace du coffret : ses adresses courtes mènent aux pages `/noel/…`. */
export const COFFRET_SUBDOMAIN = "christmas-with-yelema";

/** Adresse courte imprimée ou envoyée (`/fatima`, `/c/<code>`, `/confirmer/<lien>`) → page du coffret ; `null` sinon. */
export function coffretRedirect(host: string | null, pathname: string, subdomain = COFFRET_SUBDOMAIN): string | null {
  if (!host?.startsWith(`${subdomain}.`)) return null;
  if (pathname === "/") return NOEL_PATH;
  const short = /^\/([a-z]{2,20})\/?$/.exec(pathname)?.[1];
  if (short && coffretCard(short)) return `${NOEL_PATH}/${short}`;
  const m = /^\/(c|confirmer)\/([A-Za-z0-9_-]{1,64})\/?$/.exec(pathname);
  return m ? `${NOEL_PATH}/${m[1]}/${m[2]}` : null;
}

export type CardState = "new" | "provisioning" | "active" | "closed" | "void";
const STATES: readonly CardState[] = ["new", "provisioning", "active", "closed", "void"];
export type SignIn = "direct" | "email" | null;

export interface CardExpert { key: string; name: string; role: string; gift: string }
export interface CardView { state: CardState; code: string | null; expert: CardExpert; askChildren: boolean; ready: boolean; daysLeft: number | null; closesAt: string | null }
export type ActivatedView = CardView & { signIn: SignIn };
/** Une carte du membre connecté (`GET /app/noel/cards`) ; `profile` est la copie Hermes avec laquelle parler. */
export interface MemberCard { code: string; profile: string; state: CardState; expert: CardExpert; readyAt: string | null; closesAt: string | null; daysLeft: number | null; greetName: string | null }

type Raw = Record<string, unknown>;
const text = (v: unknown, max = 200): string => (typeof v === "string" ? v.trim().slice(0, max) : "");
const count = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.floor(v)) : null);
const state = (v: unknown): CardState => (STATES.includes(v as CardState) ? (v as CardState) : "void");
const PROFILE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;

function expertOf(v: unknown): CardExpert {
  const e = (v && typeof v === "object" ? v : {}) as Raw;
  return { key: text(e.key, 64), name: text(e.name, 60) || "ton Expert", role: text(e.role, 80), gift: text(e.gift, 120) };
}

/** La réponse du back-office réduite à ce que la page affiche ; un champ absent ou faux prend sa valeur neutre. */
export function cardView(raw: unknown): CardView {
  const r = (raw && typeof raw === "object" ? raw : {}) as Raw;
  return { state: state(r.state), code: text(r.code, 64) || null, expert: expertOf(r.expert), askChildren: r.askChildren === true, ready: r.ready === true, daysLeft: count(r.daysLeft), closesAt: text(r.closesAt, 40) || null };
}

export function activatedView(raw: unknown): ActivatedView {
  const s = (raw as Raw | null)?.signIn;
  return { ...cardView(raw), signIn: s === "direct" || s === "email" ? s : null };
}

export function memberCards(raw: unknown): MemberCard[] {
  const data = (raw as Raw | null)?.data;
  if (!Array.isArray(data)) return [];
  return data.flatMap((d): MemberCard[] => {
    const r = (d && typeof d === "object" ? d : {}) as Raw;
    const profile = text(r.profile, 128);
    if (!PROFILE.test(profile)) return [];
    return [{ code: text(r.code, 64), profile, state: state(r.state), expert: expertOf(r.expert), readyAt: text(r.readyAt, 40) || null, closesAt: text(r.closesAt, 40) || null, daysLeft: count(r.daysLeft), greetName: text(r.greetName, 60) || null }];
  });
}

export const LIMITS = { name: 60, company: 120 } as const;
const EMAIL = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;
// Lettres, espaces, apostrophes et traits d'union : pas de balise ni de lien dans un nom.
const NAME = /^[\p{L}\p{M}][\p{L}\p{M}' .’-]*$/u;

// ---- L'inscription d'une entreprise ------------------------------------------------------------------

export interface Registration { firstName: string; lastName: string; email: string; company: string; consent: true }

export function checkRegistration(raw: unknown): { ok: true; value: Registration } | { ok: false; field: string; message: string } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Raw;
  const s = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
  const firstName = s(r.firstName);
  const lastName = s(r.lastName);
  const email = s(r.email).toLowerCase();
  const company = s(r.company);
  if (!firstName || firstName.length > LIMITS.name || !NAME.test(firstName)) return { ok: false, field: "firstName", message: "Écris ton prénom (60 caractères au plus)." };
  if (!lastName || lastName.length > LIMITS.name || !NAME.test(lastName)) return { ok: false, field: "lastName", message: "Écris ton nom (60 caractères au plus)." };
  if (email.length > 254 || !EMAIL.test(email)) return { ok: false, field: "email", message: "Écris une adresse e-mail valide." };
  if (!company || company.length > LIMITS.company || /[<>]/.test(company)) return { ok: false, field: "company", message: "Écris le nom de ton entreprise (120 caractères au plus)." };
  if (r.consent !== true) return { ok: false, field: "consent", message: "Coche la case pour recevoir tes codes par e-mail." };
  return { ok: true, value: { firstName, lastName, email, company, consent: true } };
}

/** Les 6 codes rendus par la confirmation. */
export interface IssuedCode { slug: string; name: string; role: string; gift: string; code: string }
export interface Welcome { company: string; firstName: string; codes: IssuedCode[] }

export function welcomeView(raw: unknown): Welcome {
  const r = (raw && typeof raw === "object" ? raw : {}) as Raw;
  const codes = Array.isArray(r.codes) ? r.codes : [];
  return {
    company: text(r.company, 120),
    firstName: text(r.firstName, 60),
    codes: codes.flatMap((c): IssuedCode[] => {
      const x = (c && typeof c === "object" ? c : {}) as Raw;
      const code = canonicalCode(x.code);
      return code ? [{ slug: text(x.slug, 20), name: text(x.name, 60), role: text(x.role, 80), gift: text(x.gift, 120), code: displayCode(code) }] : [];
    }),
  };
}

// ---- Les étapes de la page --------------------------------------------------------------------------

export type Step = "landing" | "waiting" | "chat" | "closed" | "void";

/** Où mène la carte : `hasSession`, ce navigateur a déjà une session de cet espace. */
export function stepOf(view: Pick<CardView, "state" | "ready">, hasSession: boolean): Step {
  switch (view.state) {
    case "new":
      return "landing";
    case "provisioning":
      return "waiting";
    case "active":
      // Sans session, la page la demande à la carte (rescanner connecte pendant les 10 jours).
      return view.ready && hasSession ? "chat" : "waiting";
    case "closed":
      return "closed";
    default:
      return "void";
  }
}

/** L'attente : une lecture toutes les 2 s, abandonnée après 3 min. */
export const POLL_MS = 2_000;
export const POLL_DEADLINE_MS = 3 * 60_000;

/** La réponse de `/session` : la session ouverte, encore attendre, l'accès terminé, ou un échec à réessayer. */
export function sessionOutcome(status: number, code: string | null): "go" | "wait" | "ended" | "retry" {
  if (status >= 200 && status < 300) return "go";
  if (status === 409 && code === "not_ready") return "wait";
  if (status === 410) return "ended";
  return "retry";
}

/** Les refus de l'activation que la personne peut réessayer (service plein, indisponible, occupé). */
export const retryable = (status: number, code: string | null): boolean => status === 503 || status === 429 || (status === 409 && code === "busy") || status >= 500;

// ---- Le message technique d'ouverture ---------------------------------------------------------------

/** Ce que l'app envoie pour que l'Expert écrive le premier : jamais affiché, ni en direct ni à la relecture. */
export const OPENING_PREFIX = "Ouverture du coffret de Noël";

export const isOpeningMessage = (m: { role: string; content?: string | null }): boolean =>
  m.role === "user" && (m.content ?? "").trimStart().startsWith(OPENING_PREFIX);

const errorCode = (body: unknown): unknown => ((body as Raw | null)?.error as Raw | undefined)?.code ?? (body as Raw | null)?.code;

type Bubble = { role: string; content?: string | null; tools?: readonly unknown[]; thinking?: string | null; approvals?: readonly unknown[] };
/** Le fil montré : sans message d'ouverture, ni la bulle vide qui l'attend encore (ou qu'un essai raté a laissée). */
export function coffretVisible<T extends Bubble>(thread: readonly T[]): T[] {
  return thread.filter((m, i) => {
    if (isOpeningMessage(m)) return false;
    const blank = m.role === "assistant" && !m.content && !m.tools?.length && !m.thinking && !m.approvals?.length;
    return !(blank && i > 0 && isOpeningMessage(thread[i - 1]));
  });
}

/** Le refus de la passerelle sur une copie fermée (403 `conversation_closed`). */
export const CONVERSATION_CLOSED = "Cette conversation est fermée : tes livrables restent à toi.";
export const isConversationClosed = (status: number, body: unknown): boolean => status === 403 && errorCode(body) === "conversation_closed";

/** La copie de l'Expert démarre encore (503 `expert_starting`, avec `Retry-After`). */
export const EXPERT_STARTING = "Ton Expert se prépare, réessaie dans quelques secondes.";
export const isExpertStarting = (status: number, body: unknown): boolean => status === 503 && errorCode(body) === "expert_starting";

/** `Retry-After` en secondes (entier, 1 à 120) ; null s'il manque ou ne se lit pas. */
export function retryAfterSeconds(header: string | null | undefined): number | null {
  const n = Number((header ?? "").trim());
  return header && Number.isInteger(n) && n > 0 ? Math.min(n, 120) : null;
}

/** Mode coffret : au moins une carte qui vaut encore (une carte annulée ne compte pas). */
export const coffretMode = (cards: readonly MemberCard[]): boolean => cards.some((c) => c.state !== "void");

/** Les écrans qui montrent d'autres personnes ou l'entreprise, fermés en mode coffret. */
const COFFRET_HIDDEN = /^\/(equipe|echanges|parametres\/(membres|organigramme|entreprise|instances))(\/|$)/;
export const coffretHidden = (pathname: string): boolean => COFFRET_HIDDEN.test(pathname);

/** La carte du membre qui porte ce code ; sans code, la première de cet Expert. Jamais une carte annulée. */
export function cardOfCode(cards: readonly MemberCard[], code: string | null, expertKey: string): MemberCard | null {
  const live = cards.filter((c) => c.state !== "void");
  return (code ? live.find((c) => c.code === code) : live.find((c) => c.expert.key === expertKey)) ?? null;
}

/** La carte de cette copie de profil, s'il y en a une. */
export const cardOfProfile = (cards: readonly MemberCard[] | null, profile: string | null): MemberCard | null =>
  (profile && cards?.find((c) => c.profile === profile)) || null;

/** La carte vers laquelle mène une connexion par email : une ouverte d'abord, sinon une finie (ses livrables). */
export function homeCard(cards: readonly MemberCard[]): { card: MemberCard; tab: "chat" | "files" } | null {
  const open = cards.find((c) => c.state === "active");
  if (open) return { card: open, tab: "chat" };
  const done = cards.find((c) => c.state === "closed");
  return done ? { card: done, tab: "files" } : null;
}
