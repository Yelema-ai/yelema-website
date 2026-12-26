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
export interface CoffretCard { slug: string; key: string; name: string; role: string; gift: string; intro: string; daily: string; offer: string }
export const COFFRET_CARDS: readonly CoffretCard[] = [
  { slug: "adjoua", key: "adjoua-noel", name: "Adjoua", role: "Ressources humaines", gift: "Recrutez l’employé de vos rêves", intro: "Je t’aide à recruter : la fiche de poste, l’annonce, le tri des candidatures et les questions d’entretien. En 10 jours, ton prochain recrutement est prêt à partir.", daily: "D’habitude, je recrute avec les entreprises : fiches de poste, annonces, tri des candidatures, entretiens et intégration.", offer: "Pendant 10 jours, je t’aide à préparer ton prochain recrutement : le poste, l’annonce, les profils à approcher et la grille d’entretien." },
  { slug: "kouassi", key: "kouassi-noel", name: "Kouassi", role: "Commercial", gift: "Trouvez vos 20 prochains clients", intro: "Je construis avec toi ton pitch : ce que tu vends, à qui, et pourquoi on doit t’acheter. Tu repars avec un argumentaire prêt à dire et à envoyer.", daily: "D’habitude, je travaille avec les équipes commerciales : prospection, rendez-vous, propositions et relances.", offer: "Pendant 10 jours, je t’aide à ouvrir 2027 avec de nouveaux clients : tes cibles, tes messages d’approche, ta présentation et tes vœux à 20 contacts." },
  { slug: "fatima", key: "fatima-noel", name: "Fatima", role: "Marketing", gift: "Boostez vos réseaux avec flyers et vidéos", intro: "Je prépare avec toi un mois de publications pour tes réseaux : les idées, les textes et les visuels, au rythme qui te convient.", daily: "D’habitude, je tiens le marketing des entreprises : plans de campagne, réseaux sociaux, contenus et mesure des résultats.", offer: "Pendant 10 jours, je t’aide à faire briller tes réseaux pour les fêtes : l’audit, 3 concurrents, 20 posts, des visuels et 2 vidéos de vœux." },
  { slug: "koffi", key: "koffi-noel", name: "Koffi", role: "Design de marque", gift: "Découvrez votre nouveau site internet", intro: "Je t’aide à poser ta marque et ton site : ce que tu dis, comment tu le montres, et une première version de ton site.", daily: "D’habitude, je suis l’Expert IA design des entreprises : charte, sites, visuels et supports imprimés.", offer: "Pendant 10 jours, je t’aide à donner un coup de neuf à ton image : l’audit de ton site, ton nouveau site en ligne, ta page de dirigeant et ta carte de vœux animée." },
  { slug: "djeneba", key: "djeneba-noel", name: "Djénéba", role: "Direction", gift: "Tracez votre feuille de route 2027", intro: "Je t’accompagne pour écrire ton plan 2027 : tes priorités, tes chiffres et tes étapes, dans un document clair à partager.", daily: "D’habitude, je suis l’Experte IA direction des dirigeants : je prépare leurs réunions, leurs notes de décision et le suivi de leurs priorités.", offer: "Pendant 10 jours, je t’aide à tirer le bilan de 2026 et à fixer ton cap 2027, avec ta lettre de vœux et ton discours." },
  { slug: "santa", key: "pere-noel", name: "Père Noël", role: "Pour toute la famille", gift: "Racontez un conte de Noël à vos enfants", intro: "J’invente avec toi des contes de Noël pour tes enfants, avec leurs prénoms, à lire ou à écouter le soir.", daily: "D’habitude, je prépare la grande nuit de Noël des enfants.", offer: "Pendant 10 jours, je t’aide à offrir à tes enfants leur conte de Noël, leur livret, une lecture au téléphone, un coloriage et la réponse à leur lettre." },
];
export const coffretCard = (slug: string): CoffretCard | null => COFFRET_CARDS.find((c) => c.slug === slug) ?? null;
/** La page de présentation d'une carte (`public/noel/carte/`, maquette statique), nommée par sa clé (`?carte=`). */
export const COFFRET_LANDING = `${NOEL_PATH}/carte`;
export const landingOf = (card: CoffretCard): string => `${COFFRET_LANDING}/${card.slug === "santa" ? "pere-noel" : card.slug}`;
const LANDING_KEYS = new Set(COFFRET_CARDS.map((c) => landingOf(c).slice(COFFRET_LANDING.length + 1)));
/** `/noel/carte/<clé>` : servie par le fichier statique de la maquette, l'adresse restant celle de la carte. */
/** `/noel` : le formulaire de la maquette (inscription et connexion), servi par son fichier statique. */
export const isFormPath = (pathname: string): boolean => /^\/noel\/?$/.test(pathname);
export const isLandingPath = (pathname: string): boolean => LANDING_KEYS.has(/^\/noel\/carte\/([a-z-]{2,20})\/?$/.exec(pathname)?.[1] ?? "");

// ---- Les Experts du coffret dans l'app ----------------------------------------------------------------------

const bare = (v: string): string => v.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/** La carte d'un Expert installé, par sa clé de catalogue (`fatima-noel`) ou son profil ; `null` hors coffret. */
export function coffretCardOf(e: { catalogueKey?: string | null; profileId: string }): CoffretCard | null {
  for (const id of [e.catalogueKey, e.profileId]) {
    const hit = id && COFFRET_CARDS.find((c) => new RegExp(`(^|[^a-z])${c.key}($|[^a-z])`).test(bare(id)));
    if (hit) return hit;
  }
  return null;
}

/** La clé du même Expert hors coffret (`fatima-noel` → `fatima`), pour reprendre sa photo ; aucune pour le Père Noël. */
export const coffretBaseKey = (card: CoffretCard): string | null => (card.key !== "pere-noel" && card.key.endsWith("-noel") ? card.key.slice(0, -5) : null);

/** La clé par laquelle le back-office ouvre un appel : celle du catalogue, sinon celle de la carte du coffret. */
export const callKeyOf = (e: { catalogueKey?: string | null; profileId: string }): string | null => e.catalogueKey ?? coffretCardOf(e)?.key ?? null;

/** La voix par défaut d'un Expert du coffret : celle du même Expert hors coffret, Nicolas pour le Père Noël ; null hors coffret. */
export function coffretVoiceOf(key: string): { base: string } | { voice: string; pronoun: "il" } | null {
  const card = COFFRET_CARDS.find((c) => c.key === key);
  if (!card) return null;
  const base = coffretBaseKey(card);
  return base ? { base } : { voice: "nicolas", pronoun: "il" };
}

/**
 * Le nom montré d'un Expert du coffret : le prénom propre (« Djénéba ») à la place du nom technique que le
 * back-office lui donne (« Djeneba noel »), mais jamais à la place d'un nom que le membre a choisi.
 */
export function coffretName(shown: string, card: CoffretCard): string {
  const plain = bare(shown).replace(/[\s_-]+noel$/, "").replace(/[\s_-]+/g, " ");
  return plain === bare(card.name) || plain === "pere" || plain === "" ? card.name : shown;
}

/** Le métier montré : celui de l'app, sauf le Père Noël, conteur (Leslie, 14/12). */
export const coffretTitle = (card: CoffretCard, title: string | null): string | null =>
  card.key === "pere-noel" ? "Conteur de Noël" : title && !/coffret|no[eë]l/i.test(title) ? title : card.role;

/** L'accueil d'une conversation vide (l'Expert répond au premier message) ; `firstName` (l'inscrit) passe avant `greetName`. */
export function welcomeOf(card: Pick<MemberCard, "expert" | "greetName">, firstName: string | null = null): string | null {
  const known = COFFRET_CARDS.find((c) => c.key === card.expert.key);
  if (!known) return null;
  const name = firstName || card.greetName;
  return `Joyeux Noël${name ? ` ${name}` : ""} ! Je suis ${known.key === "pere-noel" ? "le Père Noël" : known.name}.\n\n${known.intro}\n\nPar quoi veux-tu commencer ?`;
}

/** La carte d'accueil d'une conversation vide (Leslie, 21/12) : un seul accueil, festif, le métier habituel de l'Expert,
 *  son cadeau des 10 jours et un bouton qui lance la conversation. `firstName` (l'inscrit) passe avant `greetName`. */
export interface WelcomeCard { hello: string; who: string; daily: string; offer: string; start: string }
const FEMININE = new Set(["adjoua-noel", "fatima-noel", "djeneba-noel"]);
export function welcomeCardOf(card: Pick<MemberCard, "expert" | "greetName">, firstName: string | null = null): WelcomeCard | null {
  const known = COFFRET_CARDS.find((c) => c.key === card.expert.key);
  if (!known) return null;
  const name = firstName || card.greetName;
  const santa = known.key === "pere-noel";
  const who = santa ? "Je suis le Père Noël." : `Je suis ${known.name}, ton ${FEMININE.has(known.key) ? "Experte" : "Expert"} ${known.role} chez Yelema.`;
  return { hello: `Joyeux Noël${name ? ` ${name}` : ""} ! 🎄`, who, daily: known.daily, offer: known.offer, start: `Commencer avec ${santa ? "le Père Noël" : known.name}` };
}

/** Ce que « Commencer » envoie : un message d'ouverture, jamais affiché (`isOpeningMessage`), qui dit à l'Expert que la
 *  carte l'a déjà présenté, pour qu'il réponde par ses choix sans se représenter. */
export function startMessage(firstName: string | null = null): string {
  return `${OPENING_PREFIX}. ${firstName ? `${firstName} vient d’ouvrir ta carte. ` : ""}Ta carte d’accueil est déjà affichée : ta présentation, ton métier habituel et ton cadeau des 10 jours. Ne te présente pas à nouveau. Dis bonjour en une ligne, puis propose tout de suite par quoi commencer, en choix courts.`
}

/** Sous-domaine de l'espace du coffret : ses adresses courtes mènent aux pages `/noel/…`. */
export const COFFRET_SUBDOMAIN = "christmas-with-yelema";

/** Adresse courte imprimée ou envoyée (`/fatima`, `/c/<code>`, `/confirmer/<lien>`) → page du coffret ; `null` sinon.
 *  La racine n'y mène que sans session : `/noel` renvoie une personne connectée vers `/` (sinon boucle). */
export function coffretRedirect(host: string | null, pathname: string, signedIn = false, subdomain = COFFRET_SUBDOMAIN): string | null {
  if (!host?.startsWith(`${subdomain}.`)) return null;
  if (pathname === "/") return signedIn ? null : NOEL_PATH;
  const card = coffretCard(/^\/([a-z]{2,20})\/?$/.exec(pathname)?.[1] ?? "");
  if (card) return signedIn ? "/" : landingOf(card);
  const m = /^\/(c|confirmer)\/([A-Za-z0-9_-]{1,64})\/?$/.exec(pathname);
  return m ? `${NOEL_PATH}/${m[1]}/${m[2]}` : null;
}

// Avant l'ouverture, toute adresse du coffret montre « disponible à partir du 25 » : ni carte, ni connexion, ni app.
/** Le formulaire « 1 mois offert » de la page d'une carte : ouvert avant comme après le 25. */
export const RESERVATION_PATH = "/api/noel/reservation";
/** L'appel du Père Noël partagé : sa page et ses relais (`/api/noel/appel/calls…`), servis sur le seul hôte du coffret. */
export const SANTA_CALL_PATH = "/noel/appel";
export const isSantaCallPath = (pathname: string): boolean => /^\/(api\/)?noel\/appel(\/|$)/.test(pathname);
/** Ouverts avant le 25 : la réservation et l'appel du Père Noël. */
export const opensEarly = (pathname: string): boolean => pathname === RESERVATION_PATH || isSantaCallPath(pathname);
/** La racine du coffret, sans session : la page « 1 mois offert » (QR de la carte cadeau), fichier statique. */
export const OFFER_PAGE = "/noel/offert/index.html";
export const isOfferRoot = (host: string | null, pathname: string, subdomain = COFFRET_SUBDOMAIN): boolean => pathname === "/" && !!host?.startsWith(`${subdomain}.`);
/** Coffret fermé (Experts retirés le 26/12) : sur son hôte, tout mène à la page « 1 mois offert » ; `null` ailleurs. */
export function coffretClosed(host: string | null, pathname: string, subdomain = COFFRET_SUBDOMAIN): "offer" | "pass" | "home" | null {
  if (!host?.startsWith(`${subdomain}.`)) return null;
  if (pathname === "/") return "offer";
  return pathname === RESERVATION_PATH || pathname.startsWith("/noel/offert/") ? "pass" : "home";
}
export const COFFRET_OPENS_AT = Date.parse("2026-12-25T00:00:00Z");
export const coffretWaitingNow = (now = Date.now()): boolean => now < COFFRET_OPENS_AT;

/** Pendant l'attente : la page de l'Expert (`/fatima`, `/noel/carte/fatima`) et le QR (`/c/…`, renvoyé vers elle) restent ; le reste y mène. */
export function coffretWaiting(host: string | null, pathname: string, now = Date.now(), subdomain = COFFRET_SUBDOMAIN): "page" | "api" | null {
  if (!host?.startsWith(`${subdomain}.`) || !coffretWaitingNow(now) || opensEarly(pathname)) return null;
  if (/\.(css|js|svg|png|jpe?g|webp|ico|mp4|woff2?)$/.test(pathname) || isLandingPath(pathname)) return null;
  if (coffretCard(/^\/([a-z]{2,20})\/?$/.exec(pathname)?.[1] ?? "") || /^\/(noel\/)?c\/[A-Za-z0-9_-]{1,64}\/?$/.test(pathname)) return null;
  return pathname.startsWith("/api/") ? "api" : "page";
}

/** La page de présentation de l'Expert d'une carte, par sa clé (`koffi-noel`) ; celle de Fatima à défaut. */
export const landingOfKey = (key: string | null | undefined): string => landingOf(COFFRET_CARDS.find((c) => c.key === key) ?? COFFRET_CARDS[2]);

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

export const LIMITS = { name: 60, company: 120, jobTitle: 80, phone: 30 } as const;
const EMAIL = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;
// Lettres, espaces, apostrophes et traits d'union : pas de balise ni de lien dans un nom.
const NAME = /^[\p{L}\p{M}][\p{L}\p{M}' .’-]*$/u;
const PHONE = /^\+?[\d\s().-]+$/;
const clean = (v: unknown): string => (typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "");
type Check<T> = { ok: true; value: T } | { ok: false; field: string; message: string };
const fail = (field: string, message: string): { ok: false; field: string; message: string } => ({ ok: false, field, message });
const nameOk = (v: string) => Boolean(v) && v.length <= LIMITS.name && NAME.test(v);
const companyOk = (v: string) => Boolean(v) && v.length <= LIMITS.company && !/[<>]/.test(v);

// ---- L'inscription d'une personne au scan, le retour par nom + entreprise ----------------------------

export interface Registration { firstName: string; lastName: string; email: string; company: string; jobTitle?: string; phone?: string; consent: true }

export function checkRegistration(raw: unknown): Check<Registration> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Raw;
  const [firstName, lastName, company, jobTitle, phone] = [r.firstName, r.lastName, r.company, r.jobTitle, r.phone].map(clean);
  const email = clean(r.email).toLowerCase();
  if (!nameOk(firstName)) return fail("firstName", "Écris ton prénom (60 caractères au plus).");
  if (!nameOk(lastName)) return fail("lastName", "Écris ton nom (60 caractères au plus).");
  if (email.length > 254 || !EMAIL.test(email)) return fail("email", "Écris une adresse e-mail valide.");
  if (!companyOk(company)) return fail("company", "Écris le nom de ton entreprise (120 caractères au plus).");
  if (jobTitle.length > LIMITS.jobTitle || /[<>]/.test(jobTitle)) return fail("jobTitle", "Ton poste : 80 caractères au plus, sans < ni >.");
  if (phone && (phone.length > LIMITS.phone || !PHONE.test(phone) || phone.replace(/\D/g, "").length < 6)) return fail("phone", "Écris un numéro de téléphone valide, ou laisse le champ vide.");
  if (r.consent !== true) return fail("consent", "Coche la case pour recevoir ton lien par e-mail.");
  return { ok: true, value: { firstName, lastName, email, company, ...(jobTitle ? { jobTitle } : {}), ...(phone ? { phone } : {}), consent: true } };
}

export type Returning = { lastName: string; company: string } | { email: string };

/** « Se connecter » : l'e-mail de l'inscription, ou le nom et l'entreprise. */
export function checkReturning(raw: unknown): Check<Returning> {
  const r = (raw && typeof raw === "object" ? raw : {}) as Raw;
  if (r.email !== undefined) {
    const email = clean(r.email).toLowerCase();
    return email.length <= 254 && /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]{2,}$/.test(email) ? { ok: true, value: { email } } : fail("email", "Vérifie ton adresse e-mail.");
  }
  const lastName = clean(r.lastName);
  const company = clean(r.company);
  if (!nameOk(lastName)) return fail("lastName", "Écris ton nom (60 caractères au plus).");
  if (!companyOk(company)) return fail("company", "Écris le nom de ton entreprise (120 caractères au plus).");
  return { ok: true, value: { lastName, company } };
}

/** Le jeton du lien personnel envoyé par e-mail (32 octets en base64url). */
export const LINK_TOKEN = /^[A-Za-z0-9_-]{43}$/;

/** Pourquoi un lien n'a pas ouvert la session : `/noel?lien=<raison>` dit une phrase fixe, jamais un texte reçu. */
const LINK_REFUSALS = {
  unknown: "Lien inconnu : entre avec ton nom et celui de ton entreprise.",
  not_open: "Ton coffret n’est pas encore ouvert : reviens à la date indiquée dans ton e-mail.",
  not_ready: "Tes Experts se préparent encore : rouvre ton lien dans quelques minutes.",
  closed: "Les 10 jours avec tes Experts sont terminés.",
  limited: "Trop d’essais. Réessaie dans quelques minutes.",
  unavailable: "Le service est momentanément indisponible : rouvre ton lien dans un instant.",
} as const;
export type LinkRefusal = keyof typeof LINK_REFUSALS;

export function linkRefusal(status: number): LinkRefusal {
  if (status === 404 || status === 422) return "unknown";
  if (status === 425) return "not_open";
  if (status === 409) return "not_ready";
  if (status === 410) return "closed";
  return status === 429 ? "limited" : "unavailable";
}
export const linkRefusalMessage = (raw: unknown): string | null => (typeof raw === "string" && Object.prototype.hasOwnProperty.call(LINK_REFUSALS, raw) ? LINK_REFUSALS[raw as LinkRefusal] : null);

// ---- Le prénom de l'accueil ---------------------------------------------------------------------------

/** Posé par les routes d'entrée (prénom rendu par le back-office), lu par l'accueil ; pas httpOnly. */
export const FIRST_NAME_COOKIE = "yelema_noel_prenom";
export const FIRST_NAME_MAX_AGE_S = 10 * 24 * 3600;
export const encodeFirstName = (v: unknown): string | null => (typeof v === "string" && v.trim() ? encodeURIComponent(v.trim().slice(0, LIMITS.name)) : null);
export function decodeFirstName(raw: string | null | undefined): string | null {
  try {
    return raw ? decodeURIComponent(raw).trim().slice(0, LIMITS.name) || null : null;
  } catch {
    return null;
  }
}

/** Le compte partagé d'une entreprise du coffret (`acces-e<id>@…`, nommé « Accès E001 ») : pas un prénom à saluer. */
export const isCompanyAccess = (email: string | null | undefined): boolean => /^acces-e\d+@/i.test(email ?? "");

/** Le nom du « Bonjour » : le prénom, sinon le début de l'adresse — rien pour le compte d'une entreprise du coffret. */
export const helloName = (firstName: string | null, email: string): string => firstName || (isCompanyAccess(email) ? "" : email.split("@")[0]);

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

/** Les écrans qui montrent d'autres personnes ou l'entreprise, et Analytics (Leslie, 14/12), fermés en mode coffret. */
const COFFRET_HIDDEN = /^\/(equipe|echanges|parametres\/(membres|organigramme|entreprise|instances|analytics))(\/|$)/;
/** Les Intégrations (MCP, connecteurs) se règlent par les admins de l'espace du coffret ; un invité ne les voit pas. */
const COFFRET_ADMIN_ONLY = /^\/integrations(\/|$)/;
export const coffretHidden = (pathname: string, admin = false): boolean => COFFRET_HIDDEN.test(pathname) || (!admin && COFFRET_ADMIN_ONLY.test(pathname));

/** La carte du membre qui porte ce code ; sans code, la première de cet Expert. Jamais une carte annulée. */
export function cardOfCode(cards: readonly MemberCard[], code: string | null, expertKey: string): MemberCard | null {
  const live = cards.filter((c) => c.state !== "void");
  return (code ? live.find((c) => c.code === code) : live.find((c) => c.expert.key === expertKey)) ?? null;
}

/** La carte de cette copie de profil, s'il y en a une. */
export const cardOfProfile = (cards: readonly MemberCard[] | null, profile: string | null): MemberCard | null =>
  (profile && cards?.find((c) => c.profile === profile)) || null;

/** La carte vers laquelle mène une connexion par email : une ouverte d'abord, sinon une finie, sa conversation aussi
 * (Leslie, 22/12 : les 10 jours finis ne ferment pas le chat). */
export function homeCard(cards: readonly MemberCard[]): { card: MemberCard; tab: "chat" | "files" } | null {
  const open = cards.find((c) => c.state === "active");
  if (open) return { card: open, tab: "chat" };
  const done = cards.find((c) => c.state === "closed");
  return done ? { card: done, tab: "chat" } : null;
}

// ---- Le compte à rebours du ruban (Leslie, 21/12, option A) ---------------------------------------------------------

const DAY_MS = 86_400_000;

/** Les jours qui restent au coffret : la dernière échéance des cartes ouvertes, comme le back-office les compte
 * (arrondi au jour supérieur). null quand aucune carte ouverte n'a d'échéance. */
export function coffretDaysLeft(cards: readonly Pick<MemberCard, "state" | "closesAt" | "daysLeft">[], now = Date.now()): number | null {
  let best: number | null = null;
  for (const c of cards) {
    if (c.state !== "active") continue;
    const end = c.closesAt ? Date.parse(c.closesAt) : NaN;
    const days = Number.isFinite(end) ? Math.max(0, Math.ceil((end - now) / DAY_MS)) : c.daysLeft;
    if (days !== null && (best === null || days > best)) best = days;
  }
  return best;
}

/** Ce que dit le ruban : en entier menu ouvert, en court menu replié. Sans échéance connue : les 10 jours du cadeau. */
export function ribbonCountdown(days: number | null, ended = false): { long: string; short: string } {
  if (days === null) return ended ? { long: "10 jours terminés", short: "Fini" } : { long: "10 jours", short: "10 j" };
  if (days <= 1) return { long: "Dernier jour", short: "J-1" };
  return { long: `Plus que ${days} jours`, short: `J-${days}` };
}
