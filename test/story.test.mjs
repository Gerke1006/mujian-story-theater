import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { builtins, defaultAvatar } from "../shared/catalog.mjs";
import { makeApp } from "../server/main.mjs";
import {
  applyTurn,
  builtinStart,
  context,
  publicRun,
} from "../server/engine.mjs";
import { advance, chat } from "../server/director.mjs";

const rail = builtins[0];
function proposal(i) {
  return {
    scene: i === 17 ? 2 : 0,
    stage: ["程渡"],
    lines: [{ speaker: "程渡", text: "我记得我们的约定。" }],
    choices: ["观察站台", "询问程渡"],
    moves: [],
    newItems: [],
    newCharacters: [],
    discoveries: [],
    notes: ["第" + i + "轮的约定"],
    recap: "第" + i + "轮与程渡交谈。",
  };
}
async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return "http://127.0.0.1:" + server.address().port;
}
test("20 轮通过兼容端点，验证独立模板、道具、秘密、重连和读档", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "mujian-test-"));
  let generated = 0,
    fail = false,
    lastContext;
  const remote = createServer(async (req, res) => {
    let raw = "";
    for await (const part of req) raw += part;
    const { messages } = JSON.parse(raw),
      task = messages[0].content,
      data = JSON.parse(messages[1].content);
    let answer;
    if (fail) {
      await new Promise((resolve) => setTimeout(resolve, 65));
      res.writeHead(503);
      res.end();
      return;
    }
    if (task.includes("整理中文"))
      answer = {
        ...rail,
        title: "自制站台",
        characters: [{ name: "程渡", appearance: "制服" }],
        conflicts: ["钥匙同时属于两人"],
        original: "ignored",
      };
    else if (task.includes("对照原文校对")) answer = { conflicts: [] };
    else if (task.includes("开局清单"))
      answer = {
        cast: [{ name: "程渡", description: "制服", look: defaultAvatar }],
        items: [],
      };
    else if (task.includes("审稿人")) answer = { ok: true, reason: "" };
    else {
      lastContext = data;
      generated++;
      answer = proposal(generated);
      if (generated === 1)
        answer.moves = [{ name: "黄铜钥匙", from: "玩家", to: "程渡", qty: 1 }];
      if (generated === 17) {
        answer.discoveries = [
          { name: "程渡", relationship: "信任", facts: ["上一任值班员"] },
        ];
        answer.lines = [
          { speaker: "旁白", text: "你打开交班簿，认出了程渡的签名。" },
        ];
      }
    }
    res.setHeader("content-type", "application/json");
    res.end(
      JSON.stringify({
        choices: [{ message: { content: JSON.stringify(answer) } }],
      }),
    );
  });
  const upstream = await listen(remote);
  const { server, store } = makeApp(dir, (config, task, data, asJson) =>
    chat(config, task, data, asJson, fail ? 15 : 5000),
  );
  const base = await listen(server);
  t.after(async () => {
    await Promise.all(
      [server, remote].map((s) => new Promise((r) => s.close(r))),
    );
    store.db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  async function call(path, body, ok = true) {
    const r = await fetch(
      base + "/api/" + path,
      body === undefined
        ? {}
        : {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify(body),
          },
    );
    const data = await r.json();
    assert.equal(r.ok, ok, JSON.stringify(data));
    return data;
  }
  await call("config", {
    base: upstream + "/v1",
    model: "test",
    key: "test-only",
  });
  assert.equal((await call("library")).config.key, undefined);
  const parsed = await call("parse", { original: "我的原文与不可公开的伏笔" });
  assert.equal(parsed.original, "我的原文与不可公开的伏笔");
  assert.equal(parsed.conflicts.length, 1);
  assert.match(parsed.characters, /姓名 · 程渡/);
  const draft = await call("templates", { ...parsed, conflicts: [] });
  const diy = await call("runs", { template: draft.id, player: defaultAvatar });
  assert.equal(diy.player.outfit, 4);
  await call("templates", { ...draft, rules: "修改后的设定" });
  assert.notEqual(store.current(diy.id).spec.rules, "修改后的设定");
  let r = await call("runs", { template: "rail" });
  const route = "runs/" + r.id;
  assert.equal(r.player, null);
  assert.equal(r.spec, undefined);
  assert.equal(r.history[0].recap, undefined);
  const [save] = await call(route + "/saves", {
    name: "交钥匙前",
    version: r.version,
  });
  const before = structuredClone(r);
  for (let i = 1; i <= 20; i++) {
    r = await call(route + "/turn", {
      input: "第" + i + "轮行动",
      version: r.version,
    });
    assert.equal(r.turn, i);
    assert.equal(r.items.length, 0);
    if (i < 17) assert.equal(r.characters[0].facts.length, 0);
  }
  assert.equal(r.characters[0].facts[0], "上一任值班员");
  assert.ok(lastContext.chapters.length >= 3);
  assert.ok(lastContext.recent.length <= 5);
  assert.ok(lastContext.stock.some((x) => x.owner === "程渡"));
  assert.equal((await call(route)).history.length, 21);
  fail = true;
  await call(route + "/turn", { input: "重试保留", version: r.version }, false);
  assert.deepEqual(await call(route), r);
  fail = false;
  r = await call(route + "/turn", { input: "重试保留", version: r.version });
  assert.equal(r.turn, 21);
  assert.equal(r.history.filter((h) => h.input === "重试保留").length, 1);
  const oldVersion = r.version;
  r = await call(route + "/restore", { save: save.id, version: r.version });
  assert.equal(r.turn, 0);
  assert.ok(r.version > oldVersion);
  assert.deepEqual(r.items, before.items);
  assert.deepEqual(r.characters, before.characters);
  await call(
    route + "/turn",
    { input: "旧标签页提交", version: oldVersion },
    false,
  );
  const again = await call(route + "/turn", {
    input: "从存档重新开始",
    version: r.version,
  });
  assert.equal(again.turn, 1);
  assert.equal(lastContext.stock[0].owner, "玩家");
  assert.equal(lastContext.chapters.length, 0);
  assert.equal(lastContext.memories.length, 0);
});
test("非法物品流转、未出场发言、重复生成和世界规则审核", async () => {
  const r = builtinStart(rail, null);
  const p = proposal(1);
  assert.throws(
    () =>
      applyTurn(
        r,
        {
          ...p,
          moves: [{ name: "黄铜钥匙", from: "程渡", to: "玩家", qty: 2 }],
        },
        "拿钥匙",
      ),
    /物品/,
  );
  assert.throws(
    () =>
      applyTurn(
        r,
        { ...p, lines: [{ speaker: "陌生人", text: "说话" }] },
        "询问",
      ),
    /说话人/,
  );
  let checks = 0,
    writes = 0;
  const fixed = await advance({}, r, "强开车门", async (_, task, data) => {
    if (task.includes("审稿人"))
      return { ok: ++checks === 2, reason: "车门已锁" };
    writes++;
    if (writes === 2) assert.match(data.repair, /车门已锁/);
    return {
      ...p,
      lines: [
        {
          speaker: "旁白",
          text: writes === 1 ? "你拉开车门。" : "锁舌纹丝不动。",
        },
      ],
    };
  });
  assert.equal(fixed.turn, 1);
  assert.equal(writes, 2);
  assert.equal(r.turn, 0);
  assert.equal(fixed.history.at(-1).lines[0].text, "锁舌纹丝不动。");
  await assert.rejects(
    () =>
      advance({}, r, "再试", async (_, task) =>
        task.includes("审稿人") ? { ok: false, reason: "规则冲突" } : p,
      ),
    /本轮未保存/,
  );
  assert.equal(publicRun(r).notes, undefined);
  assert.equal(context(r, "钥匙").stock[0].owner, "玩家");
});
