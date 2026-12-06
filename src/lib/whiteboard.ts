// Le tableau blanc d'un appel (Leslie et Cédric, 02/12) : pendant que le membre parle à son Expert, l'Expert tient
// un tableau (objectifs, risques, décisions, actions, calendrier…) dans `Livrables/<Expert>/.tableaux/<nom>.json`,
// et l'appel l'affiche en direct derrière le bouton « Tableau blanc ». Le fichier est écrit par l'Expert : il est
// relu ici, champ par champ, borné, et ce qui ne tient pas est laissé de côté.

export const BOARD_DIR = ".tableaux";
export const BOARD_MAX_BYTES = 256 * 1024;

export type FrameKind = "objectifs" | "risques" | "decisions" | "actions" | "calendrier" | "idees" | "questions" | "libre";

export const FRAME_LOOK: Record<FrameKind, { emoji: string; label: string; note: string; line: string }> = {
  objectifs: { emoji: "🎯", label: "Objectifs", note: "#FFF1A8", line: "#6250E4" },
  risques: { emoji: "⚠️", label: "Risques", note: "#FFD9C4", line: "#E4765A" },
  decisions: { emoji: "✅", label: "Décisions", note: "#E3DCFF", line: "#2E4EC4" },
  actions: { emoji: "📌", label: "Actions", note: "#C9F2D8", line: "#1F9D6B" },
  calendrier: { emoji: "🗓️", label: "Calendrier", note: "#D4E8FF", line: "#3B82C4" },
  idees: { emoji: "💡", label: "Idées", note: "#FFF1A8", line: "#C99A06" },
  questions: { emoji: "❓", label: "Questions", note: "#F3E8FF", line: "#8D68FA" },
  libre: { emoji: "🗒️", label: "Notes", note: "#F1F0F5", line: "#8A8798" },
};

export interface BoardNote {
  id: string;
  text: string;
  /** « Le DG », « Djénéba ». */
  by: string | null;
  /** « Juin », « 12:34 », une échéance ou une heure, tel que l'Expert l'écrit. */
  when: string | null;
  /** Ajoutée ou changée au dernier passage de l'Expert. */
  fresh: boolean;
}

export interface BoardFrame {
  id: string;
  kind: FrameKind;
  title: string;
  notes: BoardNote[];
}

export interface Board {
  title: string;
  frames: BoardFrame[];
  /** Ms, du fichier. */
  modified: number;
}

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const KINDS = new Set(Object.keys(FRAME_LOOK));

/** Le fichier de l'Expert lu ; null s'il n'a ni titre ni cadre lisible. */
export function parseBoard(raw: unknown, modified: number): Board | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const frames: BoardFrame[] = [];
  for (const [i, f] of (Array.isArray(r.cadres ?? r.frames) ? ((r.cadres ?? r.frames) as unknown[]) : []).slice(0, 12).entries()) {
    if (!f || typeof f !== "object") continue;
    const o = f as Record<string, unknown>;
    const k = text(o.type ?? o.kind, 20).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
    const kind = (KINDS.has(k) ? k : "libre") as FrameKind;
    const notes: BoardNote[] = [];
    for (const [j, n] of (Array.isArray(o.notes) ? (o.notes as unknown[]) : []).slice(0, 24).entries()) {
      const no = typeof n === "string" ? { texte: n } : n && typeof n === "object" ? (n as Record<string, unknown>) : null;
      const t = no ? text(no.texte ?? no.text, 220) : "";
      if (!t || !no) continue;
      notes.push({ id: text(no.id, 40) || `${i}-${j}`, text: t, by: text(no.par ?? no.by, 40) || null, when: text(no.quand ?? no.when, 40) || null, fresh: no.nouveau === true || no.fresh === true });
    }
    const title = text(o.titre ?? o.title, 60) || FRAME_LOOK[kind].label;
    if (notes.length || title) frames.push({ id: text(o.id, 40) || String(i), kind, title, notes });
  }
  const title = text(r.titre ?? r.title, 100);
  if (!title && !frames.length) return null;
  return { title: title || "Tableau blanc", frames, modified };
}

/** Le tableau de cet appel : le plus récent des fichiers changés depuis le décroché (à une minute près). */
export function boardOfCall<T extends { name: string; type: string; modified: number }>(entries: T[], since: number): T | null {
  const fresh = entries.filter((e) => e.type === "file" && e.name.endsWith(".json") && e.modified >= since - 60_000);
  return fresh.sort((a, b) => b.modified - a.modified)[0] ?? null;
}

/** Combien de notes en tout : le point du bouton s'allume dès la première. */
export const noteCount = (b: Board | null) => (b ? b.frames.reduce((n, f) => n + f.notes.length, 0) : 0);

/** Un nœud de la carte mentale (le format de Markmap : `content` est du HTML, toujours échappé ici). */
export interface MapNode {
  content: string;
  payload: { color: string; fresh?: boolean };
  children: MapNode[];
}

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ESC[c]);

/**
 * Le tableau en carte mentale (Leslie, 02/12, option A : Markmap) : le titre au centre, un cadre par branche, une
 * note par feuille, l'échéance et l'auteur en petit. Ce que l'Expert vient d'ajouter est surligné.
 */
export function boardTree(b: Board, rootColor: string): MapNode {
  return {
    content: `<strong>${esc(b.title)}</strong>`,
    payload: { color: rootColor },
    children: b.frames.map((f) => {
      const color = FRAME_LOOK[f.kind].line;
      return {
        content: `${FRAME_LOOK[f.kind].emoji} <strong>${esc(f.title)}</strong>`,
        payload: { color },
        children: f.notes.map((n) => {
          const meta = [n.when, n.by].filter(Boolean).map((x) => esc(x!)).join(", ");
          const text = `${n.when && f.kind === "calendrier" ? `<strong>${esc(n.when)}</strong> ` : ""}${esc(n.text)}`;
          const small = f.kind === "calendrier" ? (n.by ? esc(n.by) : "") : meta;
          const body = small ? `${text} <small>${small}</small>` : text;
          return { content: n.fresh ? `<mark>${body}</mark>` : body, payload: { color, fresh: n.fresh }, children: [] };
        }),
      };
    }),
  };
}
