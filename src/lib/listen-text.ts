// « Écouter » : ce qui est lu d'une réponse, et en quels morceaux. Pur, sans import : testé avec `node --test`.

const words = (t: string): number => t.split(/\s+/).filter(Boolean).length;
const HEADING = /^#{1,6}\s+/;
const BODY_MIN = 120; // un conte, une lettre : au moins ça de mots pour lire le corps seul

/**
 * Ce que « Écouter » lit (Leslie, 21/12 : « ça lit l'instruction, le mot d'introduction et le conte ») : quand la
 * réponse porte un long texte (un conte, une lettre) entouré d'une intro et de consignes, seulement ce texte.
 * Une section sous un titre qui fait l'essentiel de la réponse, sinon le corps sans l'intro courte qui annonce
 * (« Voici ton conte : ») ni les questions et consignes de la fin. Une réponse ordinaire est lue entière.
 */
export function listenText(reply: string): string {
  const text = reply.trim();
  const total = words(text);
  if (total < BODY_MIN) return text;
  const lines = text.split("\n");
  // 1. Les sections sous un titre : la plus longue, si elle fait plus de la moitié de la réponse.
  const sections: { title: string; body: string[] }[] = [];
  for (const line of lines) {
    if (HEADING.test(line.trim())) sections.push({ title: line.trim().replace(HEADING, ""), body: [] });
    else if (sections.length) sections[sections.length - 1].body.push(line);
  }
  const longest = sections
    .map((s) => ({ title: s.title, body: trimInstructions(s.body.join("\n").trim()) }))
    .sort((a, b) => words(b.body) - words(a.body))[0];
  if (longest && words(longest.body) >= BODY_MIN && words(longest.body) > total * 0.5) return `${longest.title}.\n\n${longest.body}`.trim();
  // 2. Sans titre : le corps, sans l'annonce du début ni les consignes de la fin.
  const body = trimInstructions(text);
  return words(body) >= BODY_MIN ? body : text;
}

const ANNOUNCE = /:\s*$|^(?:voici|voilà|je t['’]ai|j['’]ai (?:écrit|préparé|imaginé))/i;
const OUTRO = /\?\s*$|^(?:[-*•]|\d+[.)])\s|^(?:tu peux|veux-tu|souhaites-tu|dis-moi|n['’]hésite|si tu veux|📄|📎|👉|⏭️|✍️|💡|⚠️|🎯|🔎)/i;

/** Retire l'annonce courte du début et les questions, listes et consignes de la fin, paragraphe par paragraphe. */
function trimInstructions(text: string): string {
  const paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  while (paras.length > 1 && words(paras[0]) <= 30 && ANNOUNCE.test(paras[0])) paras.shift();
  while (paras.length > 1 && words(paras[paras.length - 1]) <= 40 && OUTRO.test(paras[paras.length - 1])) paras.pop();
  return paras.join("\n\n");
}

/**
 * Les morceaux lus l'un après l'autre : le premier court (une ou deux phrases), pour que le son parte vite pendant que
 * la suite se prépare ; les suivants par paragraphes, jusqu'à `max` caractères.
 */
export function listenChunks(text: string, first = 220, max = 1200): string[] {
  const t = text.trim();
  if (!t) return [];
  if (t.length <= first) return [t];
  const sentences = t.match(/[^.!?…\n]+(?:[.!?…]+|\n+|$)/g)?.map((s) => s) ?? [t];
  let head = "";
  let i = 0;
  while (i < sentences.length && (head + sentences[i]).length <= first) head += sentences[i++];
  if (!head) {
    // Une première phrase trop longue : coupée au dernier espace avant la borne.
    const cut = t.lastIndexOf(" ", first);
    head = t.slice(0, cut > 40 ? cut : first);
  }
  const rest = t.slice(head.length).trim();
  const out = [head.trim()];
  let cur = "";
  for (const part of rest.split(/(\n\s*\n)/)) {
    if ((cur + part).length > max && cur.trim()) {
      out.push(cur.trim());
      cur = "";
    }
    if (part.length > max) {
      for (const s of part.match(/[^.!?…]+[.!?…]*\s*/g) ?? [part]) {
        if ((cur + s).length > max && cur.trim()) {
          out.push(cur.trim());
          cur = "";
        }
        cur += s;
      }
    } else cur += part;
  }
  if (cur.trim()) out.push(cur.trim());
  return out.filter(Boolean);
}
