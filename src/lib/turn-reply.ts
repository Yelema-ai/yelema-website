// What stays in the thread once a turn ends: the final answer only. The text an expert writes before each
// tool is a step (« Je cherche le devis… »), never a message; some runtimes still fold it into `output_text`.
// No imports, for `node --test`.

/** `output` without the narration written before each tool, in order; the last thing said when nothing follows. */
export function finalReply(output: string, narration: readonly string[]): string {
  let rest = output;
  for (const said of narration) {
    const at = rest.indexOf(said);
    if (at < 0 || rest.slice(0, at).trim()) break;
    rest = rest.slice(at + said.length);
  }
  return rest.trim() || narration.at(-1) || output;
}

// The text as it is written, before the instance masks the final answer (I28 + yelema-context): keys and the
// Expert's inner paths never show, even for a second. The final answer replaces it at the end.
const LIVE_HIDDEN = [
  /\b(?:sk-(?:ant-|proj-)?|sk_live_|yapps_|ghp_|github_pat_|xox[bp]-)[A-Za-z0-9_-]{12,}/g,
  /\bBearer\s+[A-Za-z0-9._-]{16,}/g,
  /(?:\/home\/node|~)\/(?!Livrables\b)\.?[\w.-]+(?:\/[\w.@-]+)*/g,
  /\/usr\/local\/lib\/hermes[\w./-]*/g,
];
export function maskLive(text: string): string {
  return LIVE_HIDDEN.reduce((t, re) => t.replace(re, "…"), text);
}
