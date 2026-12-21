// Lecteur des sessions : lit le state.db de chaque profil en lecture seule et renvoie
// - rows / totals : consommation par créneau (heure UTC sur `HOURLY_DAYS` jours, jour UTC avant),
//   profil, canal, modèle et routine, et au total ; répartition par modèle depuis session_model_usage ;
//   coût en dollars tel que Hermes l'a enregistré, selon son cost_status (réel, estimé, inclus, non chiffré) ;
// - top : par jour UTC et profil, les `TOP_PER_DAY` sessions de plus fort coût, puis de plus de tokens, ce jour-là ;
// - tools, skills, composio : nombre d'appels par créneau (comme rows), profil, canal, modèle et routine
//   de la session, et nom de l'outil, de la compétence ou de l'action Composio.
// Les sessions et la durée d'une session sont comptées au créneau de son début. Les autres chiffres sont
// répartis entre les heures où l'assistant a répondu, au prorata de ses messages ; une session sans
// message de l'assistant les a tous au créneau de son début.
// Un profil illisible n'est pas compté et figure dans `unreadable`.
// Chaque profil est rendu avec l'empreinte de son state.db (jour UTC, date et taille du fichier et de son
// journal) ; un profil dont l'empreinte est celle de `known` n'est pas relu : `same`, sans chiffres.

import { hermesReader, type InstanceReader } from "../hermes-layout.ts";
import { METRIC_KEYS } from "./usage.ts";

/** Profondeur en jours des chiffres par créneau et par jour. */
export const KEEP_DAYS = 92;
/** Nombre de jours UTC, aujourd'hui compris, détaillés heure par heure. */
export const HOURLY_DAYS = 2;
/** Nombre de sessions gardées par jour et par profil dans `top`. */
export const TOP_PER_DAY = 10;

const SCRIPT = String.raw`
import sqlite3, time, re, heapq
from urllib.parse import quote
METRICS = P["metrics"]
KEEP_FROM = time.time() - P["keepDays"] * 86400
HOURLY_FROM = (int(time.time() // 86400) - (P["hourlyDays"] - 1)) * 86400
TOP_PER_DAY = P["topPerDay"]
ROUTINE_SESSION = re.compile(L["routineSession"])
SKILL_VIEW, COMPOSIO_EXECUTE = L["skillViewTool"], L["composioExecuteTool"]
COSTS = ["estimated_cost_usd", "actual_cost_usd", "cost_status"]
SESSION = ["id", "started_at", "ended_at", "source", "model", "message_count", "tool_call_count",
           "api_call_count", "input_tokens", "output_tokens", "cache_read_tokens", "cache_write_tokens",
           "reasoning_tokens"] + COSTS
PER_MODEL = ["session_id", "model", "api_call_count", "input_tokens", "output_tokens", "cache_read_tokens",
             "cache_write_tokens", "reasoning_tokens", "first_seen"] + COSTS
# Comptés au créneau du début de la session.
AT_START = ("sessions", "durationMs")
# Répartis en proportion, sans arrondi.
FRACTIONAL = ("costUsd", "estimatedCostUsd")
NO_SESSION = ("", "", "")

def num(v):
    try:
        return float(v or 0)
    except (TypeError, ValueError):
        return 0.0

def slot_of(t):
    return time.strftime("%Y-%m-%dT%H" if t >= HOURLY_FROM else "%Y-%m-%d", time.gmtime(t))

def select(c, table, wanted, where="", args=()):
    # Une colonne absente est lue comme NULL.
    cols = {r[1] for r in c.execute("PRAGMA table_info(%s)" % table)}
    if not cols:
        return []
    q = "SELECT %s FROM %s %s" % (", ".join(n if n in cols else "NULL" for n in wanted), table, where)
    return [dict(zip(wanted, r)) for r in c.execute(q, args)]

def cost(r, tokens):
    # actual : actual_cost_usd, ou estimated_cost_usd compté comme estimé s'il manque ; estimated : estimated_cost_usd ;
    # included : tokens inclus dans un abonnement ; unknown ou absent : tokens non chiffrés.
    # Sans cost_status (Hermes antérieur), un estimated_cost_usd positif est compté comme estimé.
    status = str(r["cost_status"] or "").strip().lower()
    out = {"costUsd": 0.0, "estimatedCostUsd": 0.0, "includedTokens": 0.0, "unpricedTokens": 0.0}
    if status == "included":
        out["includedTokens"] = tokens
    elif status == "actual" and r["actual_cost_usd"] is not None:
        out["costUsd"] = num(r["actual_cost_usd"])
    elif status in ("actual", "estimated") or (not status and num(r["estimated_cost_usd"]) > 0):
        out["costUsd"] = out["estimatedCostUsd"] = num(r["estimated_cost_usd"])
    else:
        out["unpricedTokens"] = tokens
    return out

def spend(r):
    out = {
        "apiCalls": num(r["api_call_count"]),
        "inputTokens": num(r["input_tokens"]),
        "outputTokens": num(r["output_tokens"]),
        "cacheReadTokens": num(r["cache_read_tokens"]),
        "cacheWriteTokens": num(r["cache_write_tokens"]),
        "reasoningTokens": num(r["reasoning_tokens"]),
    }
    tokens = out["inputTokens"] + out["outputTokens"] + out["cacheReadTokens"] + out["cacheWriteTokens"]
    out.update(cost(r, tokens))
    return out

def shares(row, hours):
    # Parts de row par heure, au prorata des poids ; les chiffres entiers restent entiers et leur somme est row.
    total = sum(n for _, n in hours)
    out, prev, done = [], dict.fromkeys(row, 0), 0
    for at, n in sorted(hours):
        done += n
        cur = {k: v * done / total if k in FRACTIONAL else round(v * done / total) for k, v in row.items()}
        out.append((at, {k: cur[k] - prev[k] for k in row}))
        prev = cur
    return out

def split(row, started, hours):
    # (créneau, chiffres) : AT_START au début de la session, le reste réparti sur hours.
    whole = {k: row[k] for k in AT_START if k in row}
    rest = {k: v for k, v in row.items() if k not in AT_START}
    out = [(started, whole)] if whole else []
    return out + shares(rest, hours or [(started, 1)])

def per_model(s, parts):
    # Répartit la session par modèle selon session_model_usage ; l'excédent du total de la session
    # est attribué au modèle de la session.
    own, main_model = spend(s), s["model"] or ""
    out = {}
    for p in parts:
        acc = out.setdefault(p["model"] or main_model, dict.fromkeys(own, 0))
        for k, v in spend(p).items():
            acc[k] += v
    main = out.setdefault(main_model, dict.fromkeys(own, 0))
    for k, v in own.items():
        rest = v - sum(o[k] for o in out.values())
        if rest > 1e-9:
            main[k] += rest
    return out

class Profile:
    """Chiffres d'un profil, fusionnés une fois le profil entièrement lu."""

    def __init__(self, name):
        self.name = name
        self.rows, self.totals = {}, {}
        self.tools, self.skills, self.composio = {}, {}, {}
        self.dims = {}
        self.days = {}

    def add(self, acc, key, m):
        cur = acc.setdefault(key, dict.fromkeys(METRICS, 0))
        for k in METRICS:
            cur[k] += m.get(k, 0)

    def count(self, acc, slot, sid, name):
        key = (slot, self.name) + self.dims.get(sid, NO_SESSION) + (name,)
        acc[key] = acc.get(key, 0) + 1

    def spent(self, pieces, dims, row):
        self.add(self.totals, (self.name,) + dims, row)
        for at, piece in pieces:
            if at >= KEEP_FROM:
                self.add(self.rows, (slot_of(at), self.name) + dims, piece)

    def ranked(self, sid, pieces):
        # Part de la session dans chaque jour UTC, candidate au classement de ce jour.
        for at, piece in pieces:
            if at >= KEEP_FROM:
                day = self.days.setdefault(time.strftime("%Y-%m-%d", time.gmtime(at)), {})
                self.add(day, sid, piece)

    def hours(self, c):
        # Messages de l'assistant par session et par heure UTC, pour les sessions encore ouvertes ou
        # commencées ou terminées dans la fenêtre gardée.
        cols = {r[1] for r in c.execute("PRAGMA table_info(messages)")}
        if not {"session_id", "role", "timestamp"} <= cols:
            return {}
        q = ("SELECT m.session_id, CAST(m.timestamp / 3600 AS INTEGER), COUNT(*) FROM messages m "
             "JOIN sessions s ON s.id = m.session_id WHERE m.role = 'assistant' AND m.timestamp > 0")
        args = ()
        if {"started_at", "ended_at"} <= {r[1] for r in c.execute("PRAGMA table_info(sessions)")}:
            q += " AND (s.ended_at IS NULL OR s.ended_at >= ? OR s.started_at >= ?)"
            args = (KEEP_FROM, KEEP_FROM)
        out = {}
        for sid, h, n in c.execute(q + " GROUP BY 1, 2", args):
            out.setdefault(sid, []).append((h * 3600, n))
        return out

    def read_sessions(self, c):
        parts = {}
        for p in select(c, "session_model_usage", PER_MODEL):
            parts.setdefault(p["session_id"], []).append(p)
        sessions = select(c, "sessions", SESSION)
        hours = self.hours(c) if sessions else {}
        # Appels d'une session absente de la table sessions : comptés sans canal ni routine, à leur date.
        known = {s["id"] for s in sessions}
        for sid, ps in parts.items():
            if sid not in known:
                for p in ps:
                    row = spend(p)
                    self.spent([(num(p["first_seen"]), row)], ("", p["model"] or "", ""), row)
        for s in sessions:
            sid = s["id"]
            started, ended = num(s["started_at"]), num(s["ended_at"])
            source, model = s["source"] or "", s["model"] or ""
            match = ROUTINE_SESSION.match(sid or "") if source == L["routineSource"] else None
            routine = match.group(1) if match else ""
            self.dims[sid] = (source, model, routine)
            own = {
                "sessions": 1,
                "messages": num(s["message_count"]),
                "toolCalls": num(s["tool_call_count"]),
                "durationMs": (ended - started) * 1000 if ended > started > 0 else 0,
            }
            at = hours.get(sid)
            for m, figures in per_model(s, parts.get(sid, [])).items():
                row = dict(figures, **(own if m == model else {}))
                self.spent(split(row, started, at), (source, m, routine), row)
            self.ranked(sid, split(dict(spend(s), **own), started, at))

    def top(self):
        tokens = lambda m: m["inputTokens"] + m["outputTokens"] + m["cacheReadTokens"] + m["cacheWriteTokens"]
        out = []
        for day, by_session in self.days.items():
            best = heapq.nlargest(TOP_PER_DAY, by_session.items(), key=lambda e: (e[1]["costUsd"], tokens(e[1])))
            for sid, m in best:
                if tokens(m) > 0 or m["costUsd"] > 0:
                    out.append([day, self.name] + list(self.dims.get(sid, NO_SESSION)) + [sid] + [m[k] for k in METRICS])
        return out

    def read_calls(self, c):
        for m in select(c, "messages", ["session_id", "tool_name", "timestamp"], "WHERE tool_name IS NOT NULL AND tool_name != '' AND timestamp >= ?", (KEEP_FROM,)):
            self.count(self.tools, slot_of(num(m["timestamp"])), m["session_id"], m["tool_name"])
        where = "WHERE timestamp >= ? AND (instr(tool_calls, ?) > 0 OR instr(tool_calls, ?) > 0)"
        for m in select(c, "messages", ["session_id", "tool_calls", "timestamp"], where, (KEEP_FROM, SKILL_VIEW, COMPOSIO_EXECUTE)):
            slot = slot_of(num(m["timestamp"]))
            try:
                calls = _json.loads(m["tool_calls"] or "[]")
            except ValueError:
                continue
            for call in calls if isinstance(calls, list) else []:
                fn = call.get("function") if isinstance(call, dict) else None
                if not isinstance(fn, dict):
                    continue
                name, args = fn.get("name") or "", fn.get("arguments")
                try:
                    args = _json.loads(args) if isinstance(args, str) else args
                except ValueError:
                    continue
                if not isinstance(args, dict):
                    continue
                if name == SKILL_VIEW and isinstance(args.get("name"), str):
                    self.count(self.skills, slot, m["session_id"], args["name"])
                elif name.endswith(COMPOSIO_EXECUTE):
                    for t in args.get("tools") or []:
                        if isinstance(t, dict) and isinstance(t.get("tool_slug"), str):
                            self.count(self.composio, slot, m["session_id"], t["tool_slug"])

KNOWN = P.get("known") or {}

def stamp_of(db):
    # Les créneaux (heure ou jour) dépendent du jour UTC : il fait partie de l'empreinte.
    parts = [str(int(time.time() // 86400))]
    for f in (db, db + "-wal"):
        try:
            st = _os.stat(f)
            parts.append("%d:%d" % (st.st_mtime_ns, st.st_size))
        except OSError:
            parts.append("-")
    return "/".join(parts)

figures = lambda acc: [list(k) + [acc[k][m] for m in METRICS] for k in acc]
counts = lambda acc: [list(k) + [n] for k, n in acc.items()]
profiles, unreadable = [], []

for name, home in hermes_homes():
    db = _os.path.join(home, L["hermes"]["stateDb"])
    if not _os.path.exists(db):
        continue
    stamp = stamp_of(db)
    if KNOWN.get(name) == stamp:
        profiles.append({"name": name, "stamp": stamp, "same": True})
        continue
    p = Profile(name)
    try:
        c = sqlite3.connect("file:%s?mode=ro" % quote(db), uri=True, timeout=5)
        try:
            p.read_sessions(c)
            p.read_calls(c)
        finally:
            c.close()
    except Exception:
        unreadable.append(name)
        continue
    profiles.append({
        "name": name,
        "stamp": stamp,
        "rows": figures(p.rows),
        "totals": figures(p.totals),
        "top": p.top(),
        "tools": counts(p.tools),
        "skills": counts(p.skills),
        "composio": counts(p.composio),
    })

emit({"profiles": profiles, "unreadable": unreadable})
`;

/** `known` : profil → empreinte de la lecture que l'appelant a gardée. */
export const sessionUsageReader = (known: Record<string, string> = {}): InstanceReader =>
  hermesReader(SCRIPT, { metrics: METRIC_KEYS, keepDays: KEEP_DAYS, hourlyDays: HOURLY_DAYS, topPerDay: TOP_PER_DAY, known });
