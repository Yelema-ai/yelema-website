import assert from "node:assert/strict";
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { type Exec, runPythonReader } from "../python-reader.ts";
import { sessionUsageReader } from "./command.ts";
import { parseSessionUsageByProfile, type ProfileReading } from "./usage.ts";

const hasPython = (() => {
  try {
    execFileSync("python3", ["-c", "import sqlite3"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
})();

const db = (home: string, profile: string) => join(home, ".hermes", "profiles", profile, "state.db");
const sql = (home: string, profile: string, statements: string) =>
  execFileSync("python3", ["-c", "import sqlite3,sys;c=sqlite3.connect(sys.argv[1]);c.executescript(sys.argv[2]);c.commit()", db(home, profile), statements]);
const execIn =
  (home: string): Exec =>
  (command) =>
    new Promise((resolve) => {
      execFile("bash", ["-c", command], { env: { ...process.env, HOME: home }, maxBuffer: 16 * 1024 * 1024 }, (error, stdout, stderr) => resolve({ exit_code: error ? 1 : 0, stdout, stderr, truncated: false }));
    });

const HERMES_TABLES = `
CREATE TABLE sessions (id TEXT PRIMARY KEY, source TEXT, model TEXT, started_at REAL, ended_at REAL, message_count INT, tool_call_count INT,
  api_call_count INT, input_tokens INT, output_tokens INT, cache_read_tokens INT, cache_write_tokens INT, reasoning_tokens INT,
  estimated_cost_usd REAL, actual_cost_usd REAL, cost_status TEXT);
CREATE TABLE session_model_usage (session_id TEXT, model TEXT, task TEXT, api_call_count INT, input_tokens INT, output_tokens INT,
  cache_read_tokens INT, cache_write_tokens INT, reasoning_tokens INT, estimated_cost_usd REAL, actual_cost_usd REAL NOT NULL DEFAULT 0,
  cost_status TEXT, first_seen REAL, last_seen REAL);
CREATE TABLE messages (id INTEGER PRIMARY KEY, session_id TEXT, role TEXT, timestamp REAL, tool_name TEXT, tool_calls TEXT);`;

test("lecteur des sessions, avec python3 : coût selon cost_status, chiffres répartis sur les heures de réponse, sessions de plus fort coût", { skip: !hasPython }, async () => {
  const home = mkdtempSync(join(tmpdir(), "yelema-usage-"));
  try {
    const hour = Math.floor(Date.now() / 3_600_000) * 3600;
    const longAgo = hour - 3 * 86400;
    const slot = (t: number, hourly: boolean) => new Date(t * 1000).toISOString().slice(0, hourly ? 13 : 10);
    mkdirSync(join(home, ".hermes", "profiles", "client__awa"), { recursive: true });
    sql(
      home,
      "client__awa",
      `${HERMES_TABLES}
      INSERT INTO sessions VALUES ('long', 'telegram', 'm', ${longAgo}, NULL, 6, 3, 3, 600, 30, 0, 0, 0, 0.30, NULL, 'estimated');
      INSERT INTO sessions VALUES ('reel', 'telegram', 'm', ${hour + 1}, ${hour + 61}, 2, 0, 1, 100, 0, 0, 0, 0, 1.2, 1.5, 'actual');
      INSERT INTO sessions VALUES ('abo', 'telegram', 'm', ${hour + 2}, ${hour + 3}, 1, 0, 1, 50, 0, 0, 0, 0, 0, NULL, 'included');
      INSERT INTO sessions VALUES ('inconnu', 'telegram', 'm', ${hour + 3}, ${hour + 4}, 1, 0, 1, 70, 0, 0, 0, 0, 0, NULL, 'unknown');
      INSERT INTO sessions VALUES ('ancienne', 'telegram', 'm', ${hour - 200 * 86400}, ${hour - 200 * 86400 + 60}, 1, 0, 1, 9, 0, 0, 0, 0, 0.01, NULL, 'estimated');
      INSERT INTO messages (session_id, role, timestamp) VALUES ('long', 'user', ${longAgo + 5}), ('long', 'assistant', ${longAgo + 10}),
        ('long', 'assistant', ${hour + 10}), ('long', 'assistant', ${hour + 20});`
    );
    const reader = sessionUsageReader();
    const { usage } = await runPythonReader(execIn(home), reader.script, reader.params, (json) => parseSessionUsageByProfile(json));

    const at = (s: string) => usage.rows.filter((r) => r.slot === s);
    const sum = (rows: typeof usage.rows, k: "sessions" | "inputTokens" | "costUsd" | "estimatedCostUsd" | "includedTokens" | "unpricedTokens" | "messages") => rows.reduce((n, r) => n + r[k], 0);
    const past = at(slot(longAgo, false));
    const now = at(slot(hour, true));
    assert.equal(sum(past, "sessions"), 1);
    assert.equal(sum(past, "inputTokens"), 200);
    assert.equal(sum(past, "messages"), 2);
    assert.ok(Math.abs(sum(past, "costUsd") - 0.1) < 1e-9);
    assert.equal(sum(now, "sessions"), 3);
    assert.equal(sum(now, "inputTokens"), 400 + 100 + 50 + 70);
    assert.ok(Math.abs(sum(now, "costUsd") - (0.2 + 1.5)) < 1e-9);
    assert.ok(Math.abs(sum(now, "estimatedCostUsd") - 0.2) < 1e-9);
    assert.equal(sum(now, "includedTokens"), 50);
    assert.equal(sum(now, "unpricedTokens"), 70);
    assert.equal(usage.rows.length, usage.rows.filter((r) => r.slot === slot(longAgo, false) || r.slot === slot(hour, true)).length);

    const totals = usage.totals.reduce((n, r) => n + r.inputTokens, 0);
    assert.equal(totals, 600 + 100 + 50 + 70 + 9);

    const today = usage.top.filter((t) => t.day === slot(hour, false)).map((t) => t.sessionId);
    assert.deepEqual(today, ["reel", "long", "inconnu", "abo"]);
    assert.deepEqual(usage.top.filter((t) => t.day === slot(longAgo, false)).map((t) => [t.sessionId, t.inputTokens]), [["long", 200]]);
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});

test("lecteur des sessions, avec python3 : un state.db inchangé n'est pas relu, un state.db modifié l'est", { skip: !hasPython }, async () => {
  const home = mkdtempSync(join(tmpdir(), "yelema-usage-"));
  try {
    const now = Math.floor(Date.now() / 1000);
    for (const profile of ["koffi", "awa"]) {
      mkdirSync(join(home, ".hermes", "profiles", profile), { recursive: true });
      sql(home, profile, `CREATE TABLE sessions (id TEXT, started_at REAL, ended_at REAL, source TEXT, model TEXT, message_count INT, input_tokens INT); INSERT INTO sessions VALUES ('s1', ${now - 60}, ${now}, 'telegram', 'm', 3, 100);`);
    }
    const exec = execIn(home);
    const read = async (known: Map<string, ProfileReading>) => {
      const reader = sessionUsageReader(Object.fromEntries([...known].map(([p, r]) => [p, r.stamp])));
      let raw = "";
      const parsed = await runPythonReader(exec, reader.script, reader.params, (json) => ((raw = json), parseSessionUsageByProfile(json, known)));
      return { ...parsed, raw: JSON.parse(raw) as { profiles: { name: string; same?: boolean }[] } };
    };
    const sessionsOf = (u: { usage: { totals: { profile: string; sessions: number }[] } }) => Object.fromEntries(u.usage.totals.map((t) => [t.profile, t.sessions]));

    const first = await read(new Map());
    assert.deepEqual(sessionsOf(first), { koffi: 1, awa: 1 });
    assert.ok(first.raw.profiles.every((p) => !p.same));

    const second = await read(first.readings);
    assert.ok(second.raw.profiles.every((p) => p.same), "rien n'a changé : aucun state.db relu");
    assert.deepEqual(second.usage, first.usage);

    sql(home, "awa", `INSERT INTO sessions VALUES ('s2', ${now - 30}, ${now}, 'telegram', 'm', 1, 5);`);
    const third = await read(second.readings);
    assert.deepEqual(third.raw.profiles.map((p) => [p.name, Boolean(p.same)]).sort(), [["awa", false], ["koffi", true]]);
    assert.deepEqual(sessionsOf(third), { koffi: 1, awa: 2 });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
});
