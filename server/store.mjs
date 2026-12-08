import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { avatar, requireThat } from "./engine.mjs";
// Normalize appearance at load time so existing templates and named snapshots remain usable.
function readTemplate(spec) {
  for (const role of spec.roles || []) role.look = avatar(role.look);
  return spec;
}
function readPersona(p) {
  if (p) p.look = avatar(p.look);
  return p;
}
function readStory(value) {
  const run = JSON.parse(value);
  if (run.persona) readPersona(run.persona);
  if (run.player) run.player = avatar(run.player);
  for (const person of run.characters) person.look = avatar(person.look);
  readTemplate(run.spec);
  return run;
}
export function openStore(directory) {
  mkdirSync(directory, { recursive: true });
  const db = new DatabaseSync(join(directory, "theater.sqlite"));
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS config(id INTEGER PRIMARY KEY, value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS templates(id TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS personas(id TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS preferences(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY,version INTEGER NOT NULL,value TEXT NOT NULL,updated INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS saves(id TEXT PRIMARY KEY,run TEXT NOT NULL REFERENCES runs(id),name TEXT NOT NULL,turn INTEGER NOT NULL,value TEXT NOT NULL,created INTEGER NOT NULL);
 `);
  const current = (id) => {
    const row = db.prepare("SELECT value FROM runs WHERE id=?").get(id);
    requireThat(row, "找不到这局故事");
    return readStory(row.value);
  };
  const replace = (id, version, r) => {
    r.version = version + 1;
    requireThat(
      db
        .prepare(
          "UPDATE runs SET version=?,value=?,updated=? WHERE id=? AND version=?",
        )
        .run(r.version, JSON.stringify(r), Date.now(), id, version).changes ===
        1,
      "进度已更新，请重新打开这局故事",
    );
    return r;
  };
  return {
    db,
    current,
    replace,
    personas: () => db.prepare("SELECT value FROM personas ORDER BY rowid DESC").all().map(r=>readPersona(JSON.parse(r.value))),
    persona: (id) => readPersona(JSON.parse(db.prepare("SELECT value FROM personas WHERE id=?").get(id)?.value ?? "null")),
    putPersona: (p) => db.prepare("INSERT INTO personas VALUES(?,?) ON CONFLICT(id) DO UPDATE SET value=excluded.value").run(p.id,JSON.stringify(p)),
    deletePersona: (id) => db.prepare("DELETE FROM personas WHERE id=?").run(id),
    defaultPersona: () => db.prepare(
      "SELECT personas.id FROM personas JOIN preferences ON preferences.value=personas.id WHERE key='default-persona'"
    ).get()?.id ?? null,
    setDefaultPersona: (id) => db.prepare(
      "INSERT OR REPLACE INTO preferences VALUES('default-persona',?)"
    ).run(id),
    config: () =>
      JSON.parse(
        db.prepare("SELECT value FROM config WHERE id=1").get()?.value ||
          '{"base":"","model":"","key":""}',
      ),
    setConfig: (c) =>
      db
        .prepare("INSERT OR REPLACE INTO config VALUES(1,?)")
        .run(JSON.stringify(c)),
    templates: () =>
      db
        .prepare("SELECT value FROM templates ORDER BY rowid DESC")
        .all()
        .map((x) => readTemplate(JSON.parse(x.value))),
    template: (t) =>
      db
        .prepare("INSERT OR REPLACE INTO templates VALUES(?,?)")
        .run(t.id, JSON.stringify(t)),
    create: (r) =>
      db
        .prepare("INSERT INTO runs VALUES(?,?,?,?)")
        .run(r.id, r.version, JSON.stringify(r), Date.now()),
    runs: () =>
      db
        .prepare(
          "SELECT id,updated,json_extract(value,'$.spec.id') AS templateId,json_extract(value,'$.spec.theme') AS templateTheme,json_extract(value,'$.title') AS title,json_extract(value,'$.theme') AS theme,json_extract(value,'$.turn') AS turn FROM runs ORDER BY updated DESC",
        )
        .all(),
    save: (r, name) =>
      db
        .prepare("INSERT INTO saves VALUES(?,?,?,?,?,?)")
        .run(
          crypto.randomUUID(),
          r.id,
          name,
          r.turn,
          JSON.stringify(r),
          Date.now(),
        ),
    saves: (id) =>
      db
        .prepare(
          "SELECT id,name,turn,created FROM saves WHERE run=? ORDER BY created DESC",
        )
        .all(id),
    restore: (id, save, version) => {
      const row = db
        .prepare("SELECT value FROM saves WHERE id=? AND run=?")
        .get(save, id);
      requireThat(row, "未找到存档");
      return replace(id, version, readStory(row.value));
    },
  };
}
