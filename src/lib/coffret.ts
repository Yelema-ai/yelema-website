// Le coffret de Noël (une carte = un Expert pour 10 jours) : formes, validation, étapes de la page et message
// technique d'ouverture. Pur, sans import : testé avec `node --test`.

export const NOEL_PATH = "/noel";
/** Le jeton de la carte (QR) : 43 caractères base64url. */
export const NOEL_TOKEN = /^[A-Za-z0-9_-]{43}$/;

export type CardState = "new" | "provisioning" | "active" | "closed" | "void";
const STATES: readonly CardState[] = ["new", "provisioning", "active", "closed", "void"];
export type SignIn = "direct" | "email" | null;

export interface CardExpert { key: string; name: string; role: string; gift: string }
export interface CardView { state: CardState; code: string | null; expert: CardExpert; askChildren: boolean; ready: boolean; daysLeft: number | null; closesAt: string | null }
export type ActivatedView = CardView & { signIn: SignIn };
/** Une carte du membre connecté (`GET /app/noel/cards`) ; `profile` est la copie Hermes avec laquelle parler. */
export interface MemberCard { code: string; profile: string; state: CardState; expert: CardExpert; readyAt: string | null; closesAt: string | null; daysLeft: number | null }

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
    return [{ code: text(r.code, 64), profile, state: state(r.state), expert: expertOf(r.expert), readyAt: text(r.readyAt, 40) || null, closesAt: text(r.closesAt, 40) || null, daysLeft: count(r.daysLeft) }];
  });
}

// ---- L'inscription -------------------------------------------------------------------------------

export interface Child { name: string; age: number }
export interface Signup { firstName: string; lastName: string; email: string; company: string; jobTitle: string; whatsapp?: string; children?: Child[]; consent: true }
export type Checked = { ok: true; value: Signup } | { ok: false; field: string; message: string };

export const LIMITS = { name: 60, company: 120, job: 80, children: 3 } as const;
const EMAIL = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;
const WHATSAPP = /^\+?[0-9 ]{8,20}$/;
// Lettres, espaces, apostrophes et traits d'union : pas de balise ni de lien dans un nom.
const NAME = /^[\p{L}\p{M}][\p{L}\p{M}' .’-]*$/u;

const fail = (field: string, message: string): Checked => ({ ok: false, field, message });

/** Le formulaire tel que le back-office l'accepte (mêmes bornes) ; `askChildren` : la carte du Père Noël. */
export function checkSignup(raw: unknown, askChildren: boolean): Checked {
  const r = (raw && typeof raw === "object" ? raw : {}) as Raw;
  const s = (v: unknown) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
  const firstName = s(r.firstName);
  const lastName = s(r.lastName);
  const email = s(r.email).toLowerCase();
  const company = s(r.company);
  const jobTitle = s(r.jobTitle);
  const whatsapp = s(r.whatsapp);
  if (!firstName || firstName.length > LIMITS.name || !NAME.test(firstName)) return fail("firstName", "Écris ton prénom (60 caractères au plus).");
  if (!lastName || lastName.length > LIMITS.name || !NAME.test(lastName)) return fail("lastName", "Écris ton nom (60 caractères au plus).");
  if (email.length > 254 || !EMAIL.test(email)) return fail("email", "Écris une adresse e-mail valide.");
  if (company.length > LIMITS.company || (!askChildren && !company)) return fail("company", "Écris le nom de ton entreprise (120 caractères au plus).");
  if (jobTitle.length > LIMITS.job || (!askChildren && !jobTitle)) return fail("jobTitle", "Écris ton poste (80 caractères au plus).");
  if (whatsapp && !WHATSAPP.test(whatsapp)) return fail("whatsapp", "Ton numéro WhatsApp : des chiffres, avec l’indicatif (ex. +225 07 00 00 00 00).");
  const children: Child[] = [];
  if (askChildren && Array.isArray(r.children)) {
    for (const c of r.children.slice(0, LIMITS.children + 1)) {
      const name = s((c as Raw | null)?.name);
      const age = Number((c as Raw | null)?.age);
      if (!name && !(c as Raw | null)?.age) continue;
      if (!name || name.length > LIMITS.name || !NAME.test(name)) return fail("children", "Écris le prénom de chaque enfant.");
      if (!Number.isInteger(age) || age < 1 || age > 14) return fail("children", "L’âge d’un enfant va de 1 à 14 ans.");
      children.push({ name, age });
    }
    if (children.length > LIMITS.children) return fail("children", "Trois enfants au plus.");
  }
  if (r.consent !== true) return fail("consent", "Coche la case pour accepter que ton Expert reçoive ces informations.");
  return {
    ok: true,
    value: { firstName, lastName, email, company, jobTitle, ...(whatsapp ? { whatsapp } : {}), ...(askChildren && children.length ? { children } : {}), consent: true },
  };
}

// ---- Les étapes de la page --------------------------------------------------------------------------

export type Step = "landing" | "waiting" | "chat" | "login" | "closed" | "void";

/** Où mène la carte : `hasSession`, ce navigateur a déjà une session de cet espace. */
export function stepOf(view: Pick<CardView, "state" | "ready">, hasSession: boolean): Step {
  switch (view.state) {
    case "new":
      return "landing";
    case "provisioning":
      return "waiting";
    case "active":
      return !view.ready ? "waiting" : hasSession ? "chat" : "login";
    case "closed":
      return "closed";
    default:
      return "void";
  }
}

/** L'attente : une lecture toutes les 2 s, abandonnée après 3 min. */
export const POLL_MS = 2_000;
export const POLL_DEADLINE_MS = 3 * 60_000;

/** Une fois l'espace prêt, sans session : la demander au serveur, ou attendre le lien reçu par e-mail. */
export function afterReady(signIn: SignIn, hasSession: boolean): "go" | "session" | "email" {
  if (hasSession) return "go";
  return signIn === "email" ? "email" : "session";
}

/** La réponse de `/session` : la session ouverte, encore attendre, le lien de l'e-mail, ou se connecter. */
export function sessionOutcome(status: number, code: string | null): "go" | "wait" | "email" | "login" {
  if (status >= 200 && status < 300) return "go";
  if (status === 409 && code === "not_ready") return "wait";
  if (status === 409 && code === "sign_in_by_email") return "email";
  return "login";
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

/** L'attente avant le nouvel essai n° `attempt` (1…) de l'ouverture ; null : on s'arrête et on propose de réessayer. */
export const OPENING_WAITS_MS = [3_000, 6_000, 12_000, 24_000] as const;
export function openingWait(attempt: number, retryAfterS: number | null): number | null {
  const base = OPENING_WAITS_MS[attempt - 1];
  if (base === undefined) return null;
  return retryAfterS ? Math.max(base, retryAfterS * 1000) : base;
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
