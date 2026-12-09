import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:http";
import { once } from "node:events";
import { bg, builtins, defaultAvatar, outfits, portraitParts, sceneName, themes } from "../shared/catalog.mjs";
import { makeApp } from "../server/main.mjs";
import {
  applyTurn,
  avatar,
  builtinStart,
  context,
  publicRun,
} from "../server/engine.mjs";
import { advance, chat } from "../server/director.mjs";
import { modelSheets, openingBackdrop } from "../server/setting.mjs";
import { openStore } from "../server/store.mjs";

const rail = builtins[0];
test("旧体型在模板、故事与命名读档中兼容，保留原来的五官组合", t => {
  const dir = mkdtempSync(join(tmpdir(), "gezhi-appearance-"));
  const store = openStore(dir);
  t.after(() => { store.db.close(); rmSync(dir, { recursive: true, force: true }); });
  const spec = structuredClone(rail);
  spec.roles[0].look = { ...defaultAvatar, gender: "中性", eyes: 2, mouth: 1 };
  store.template(spec);
  const old = builtinStart(spec, null);
  old.player = { ...spec.roles[0].look };
  old.characters[0].look = { ...spec.roles[0].look };
  store.create(old);
  store.save(old, "旧版快照");
  const expected = { ...spec.roles[0].look, gender: "男" };
  assert.deepEqual(store.templates()[0].roles[0].look, expected);
  assert.deepEqual(store.current(old.id).characters[0].look, expected);
  const [slot] = store.saves(old.id);
  assert.deepEqual(store.restore(old.id, slot.id, old.version).player, expected);
});
function proposal(i) {
  return {
    scene: i === 17 ? 2 : 0,
    stage: ["程渡"],
    lines: [{ speaker: "程渡", text: "我记得我们的约定。", expression: "坚定" }],
    choices: ["观察站台", "询问程渡"],
    moves: [],
    newItems: [],
    newCharacters: [],
    discoveries: [],
    notes: ["第" + i + "轮的约定"],
    recap: "第" + i + "轮与程渡交谈。",
  };
}
test("演出指示随对白入档，忽略未出场人物和未知差分", () => {
  const old = builtinStart(rail, null);
  const turn = applyTurn(old, { ...proposal(1), lines: [
    { speaker: "旁白", text: "程渡停下脚步。", acting: [
      { name: "程渡", pose: "后撤" },
      { name: "程渡", expression: "紧张" },
      { name: "玩家", pose: "招手" },
      { name: "陌生人", expression: "害羞" },
    ] },
    { speaker: "程渡", text: "你听到什么了吗？", expression: "困惑", pose: "摊手" },
    { speaker: "程渡", text: "等等。", expression: "旧表情", pose: "未知动作" },
  ] }, "听广播");
  assert.deepEqual(publicRun(turn).history.at(-1).lines, [
    { speaker: "旁白", text: "程渡停下脚步。", acting: [{ name: "程渡", pose: "后撤", expression: "紧张" }] },
    { speaker: "程渡", text: "你听到什么了吗？", expression: "困惑", pose: "摊手" },
    { speaker: "程渡", text: "等等。", expression: "平静" },
  ]);
});
async function listen(server) {
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  return "http://127.0.0.1:" + server.address().port;
}
test("20 轮通过兼容端点，验证独立模板、道具、秘密、重连和读档", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "mujian-test-"));
  let generated = 0, preparations = 0,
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
        supplement: "叙述使用第一人称，每幕只公开一项新线索。",
        cast: [{ name: "程渡", description: "制服", look: defaultAvatar, present: true }],
        stock: [{ name: "名册", owner: "程渡", qty: 1, use: "登记", properties: "蓝布装订",
          worldLink: "末班后方可签名", characterLink: "前任值班员的临别赠礼", relatedCharacters: ["程渡"] }],
        conflicts: ["钥匙同时属于两人"],
        original: "ignored",
      };
    else if (task.includes("对照原文校对")) answer = { conflicts: [] };
    else if (task.includes("开局清单")) {
      preparations++;
      answer = {
        cast: [{ name: "程渡", description: "制服", look: defaultAvatar }],
        items: [],
      };
    }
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
    chat(config, task, data, asJson, fail ? 15 : 5000), {examples:true},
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
  assert.equal(parsed.supplement, "叙述使用第一人称，每幕只公开一项新线索。");
  assert.equal(parsed.conflicts.length, 1);
  assert.equal(parsed.roles[0].name, "程渡");
  assert.equal(parsed.props[0].holder, parsed.roles[0].id);
  assert.deepEqual(parsed.props[0].roleIds, [parsed.roles[0].id]);
  parsed.roles[0].name = "阿渡";
  parsed.roles[0].look = { ...defaultAvatar, brow: 2, eyes: 1, nose: 2, mouth: 1 };
  parsed.roles.push({ ...parsed.roles[0], id: "second", name: "未遇见的人", present: false });
  parsed.opening = "你推开便利店的玻璃门。";
  const draft = await call("templates", { ...parsed, conflicts: [] });
  const diy = await call("runs", { template: draft.id, player: { ...defaultAvatar, eyes: 2 } });
  assert.equal(diy.player.eyes, 2);
  assert.equal(diy.player.outfit, 4);
  assert.equal(diy.theme, "city");
  assert.equal(diy.scene, 1);
  assert.deepEqual(diy.history[0].stage, ["阿渡"]);
  assert.equal(diy.characters.length, 1);
  assert.deepEqual(diy.characters[0].look, parsed.roles[0].look);
  assert.deepEqual(diy.items, []);
  const authored = context(store.current(diy.id), "查看名册");
  assert.equal(authored.setting.supplement, parsed.supplement);
  assert.equal(authored.stock[0].owner, "阿渡");
  assert.deepEqual(authored.setting.initialItems[0].relatedCharacters, ["阿渡"]);
  assert.equal(authored.setting.initialItems[0].worldLink, "末班后方可签名");
  assert.equal(authored.setting.initialItems[0].characterLink, "前任值班员的临别赠礼");
  assert.equal(authored.stock[0].properties, "蓝布装订");
  assert.equal(preparations, 0, "已有角色卡的剧本应直接使用玩家捏好的立绘开局");
  const oldTemplate = await call("templates", { ...rail, roles: undefined, props: undefined });
  const legacy = await call("structure", oldTemplate);
  assert.equal(legacy.roles[0].name, "程渡");
  assert.equal(preparations, 1);
  await call("templates", { ...draft, roles: [] }, false);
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
    if (i !== 17) assert.equal(r.history.at(-1).lines[0].expression, "坚定");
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
  assert.deepEqual(r.history[0].lines, before.history[0].lines);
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

test("长对白使用保存的摘要，保留最近对白、世界约束与存档原文", () => {
  const r = builtinStart(rail, null);
  const template = r.history[0];
  r.history = Array.from({ length: 5 }, (_, i) => ({
    ...template,
    lines: [{ speaker: "程渡", text: String(i).repeat(2400) }],
    recap: "第" + i + "轮的摘要",
  }));
  const ctx = context(r, "继续询问");
  assert.equal(ctx.recent[0].recap, r.history[0].recap);
  assert.deepEqual(ctx.recent.at(-1).lines, r.history.at(-1).lines);
  assert.equal(ctx.setting.rules, r.spec.rules);
  assert.equal(ctx.setting.secrets, r.spec.secrets);
  assert.equal(r.history[0].lines[0].text.length, 2400);
});

test("无状态变化的简短回合可保存，类型错误仍会被拒绝", () => {
  const r = builtinStart(rail, null);
  const { scene, stage, lines, choices, recap } = proposal(1);
  const reply = { scene, stage, lines, choices, recap };
  assert.deepEqual(applyTurn(r, reply, "继续").items, r.items);
  assert.throws(() => applyTurn(r, { ...reply, moves: "无" }, "继续"), /moves/);
});

test("跨题材场景保留旧版历史所在地点", () => {
  const r = builtinStart(rail, null);
  delete r.history[0].theme;
  const next = applyTurn(r, { ...proposal(1), sceneTheme: "school", scene: 2 }, "走到放学路口");
  assert.equal(next.theme, "school");
  assert.equal(next.history[0].theme, "rail");
  assert.equal(next.history[1].theme, "school");
  assert.throws(() => applyTurn(r, { ...proposal(1), sceneTheme: "missing" }, "继续"), /场景/);
});

test("导入角色根据公开外貌原词和模型返回的选项名称匹配五官", () => {
  const { roles } = modelSheets([
    { name: "程渡", description: "细长眼，站务制服。", look: { eyes: 0, brow: "浓眉", mouth: "2" } },
    { name: "舟白", description: "圆杏眼", look: { eyes: 1 } },
  ], []);
  assert.equal(roles[0].look.eyes, 1);
  assert.equal(roles[0].look.brow, 2);
  assert.equal(roles[0].look.mouth, 2);
  assert.equal(roles[1].look.eyes, 2);
});
test("两套衣橱的编号互不重叠，导入和新角色只能使用对应衣橱，旧造型可照常读取", async () => {
  const { wardrobeFor, dressForGender, builtins } = await import("../shared/catalog.mjs");
  for (const key of ["hair","outfit"]) {
    const m = wardrobeFor("男")[key], f = wardrobeFor("女")[key];
    assert.ok(m.length && f.length && !m.some(id=>f.includes(id)));
  }
  for (const s of builtins) {
    const look=s.roles[0].look, options=wardrobeFor(look.gender);
    assert.ok(options.hair.includes(look.hair) && options.outfit.includes(look.outfit));
  }
  const changed=dressForGender({...defaultAvatar, color:"#bcbcbc", eyes:2},"女性");
  assert.ok(wardrobeFor("女").hair.includes(changed.hair) && wardrobeFor("女").outfit.includes(changed.outfit));
  assert.deepEqual([changed.color,changed.eyes],["#bcbcbc",2]);
  const { roles }=modelSheets([{name:"阿宛",description:"旧版站务制服",look:{...defaultAvatar,gender:"女"}}],[]);
  assert.deepEqual(roles[0].look,dressForGender(defaultAvatar,"女"));
  const turn=applyTurn(builtinStart(rail,null),{...proposal(1),newCharacters:[{name:"苏未",description:"旅行者",look:{...defaultAvatar,gender:"女"}}]},"询问");
  assert.equal(turn.characters.at(-1).look.outfit,changed.outfit);
});

test("新发型与服装可用，退役编号可读，校园场景越界被拒绝", () => {
  assert.equal(avatar({ hair: 6 }).hair, defaultAvatar.hair);
  assert.equal(avatar({ hair: 7, gender:"女性" }).hair, 8);
  assert.equal(avatar({ hair: 7, gender:"男" }).hair, defaultAvatar.hair);
  for (const id of [8,9,10,11]) assert.equal(avatar({hair:id}).hair,id);
  assert.equal(avatar({ outfit: 18 }).outfit, 18);
  assert.equal(outfits[12], "");
  assert.equal(portraitParts(avatar({ gender:"女", outfit:12 })).outfit, 14);
  assert.equal(avatar({ outfit: outfits.length }).outfit, defaultAvatar.outfit);
  const school = builtinStart(builtins[1], null);
  const outside = id => themes.find(t => t.id === id).scenes.length;
  assert.throws(() => applyTurn(school, { ...proposal(1), scene: outside("school") }, "继续"), /场景编号无效/);
  assert.throws(() => applyTurn(builtinStart(rail, null), { ...proposal(1), scene: outside("rail") }, "继续"), /场景编号无效/);
  assert.throws(() => applyTurn(builtinStart(rail, null), { ...proposal(1), sceneTheme: "school", scene: outside("school") }, "继续"), /场景编号无效/);
  assert.equal(openingBackdrop({ theme: "school", opening: "去放学路口找人。", world: "", title: "" }).scene, 2);
});

test("古风江湖第 4 场景江边茶棚可用，越界场景被拒绝", () => {
  const river = builtinStart(builtins[3], null);
  const outside = id => themes.find(t => t.id === id).scenes.length;
  const stall = applyTurn(river, { ...proposal(1), stage: ["沈汀"], lines: [{ speaker: "沈汀", text: "茶棚的灯还亮着，等船的人还没走。", expression: "平静" }], scene: 3 }, "去江边茶棚");
  assert.equal(stall.scene, 3);
  assert.equal(stall.theme, "river");
  assert.equal(sceneName(stall.theme, stall.scene), "江边茶棚");
  assert.equal(bg(stall.theme, stall.scene), "/art/river-3.webp");
  assert.throws(() => applyTurn(river, { ...proposal(1), scene: outside("river") }, "继续"), /场景编号无效/);
  assert.equal(openingBackdrop({ theme: "river", opening: "去江边茶棚等人。", world: "", title: "" }).scene, 3);
});

test("西式奇幻第 4 场景记忆典当行可用，越界场景被拒绝", t => {
  const fantasy = builtinStart(builtins[4], null);
  const outside = id => themes.find(t => t.id === id).scenes.length;
  const shop = applyTurn(fantasy, { ...proposal(1), stage: ["伊芙"], lines: [{ speaker: "伊芙", text: "这瓶记忆还没人来赎，先放在柜台上吧。", expression: "平静" }], scene: 3 }, "去记忆典当行");
  assert.equal(shop.scene, 3);
  assert.equal(shop.theme, "fantasy");
  assert.equal(sceneName(shop.theme, shop.scene), "记忆典当行");
  assert.equal(bg(shop.theme, shop.scene), "/art/fantasy-3.webp");
  assert.throws(() => applyTurn(fantasy, { ...proposal(1), scene: outside("fantasy") }, "继续"), /场景编号无效/);
  assert.equal(openingBackdrop({ theme: "fantasy", opening: "去记忆典当行赎回一段记忆。", world: "", title: "" }).scene, 3);
  const dir = mkdtempSync(join(tmpdir(), "gezhi-fantasy-3-"));
  const store = openStore(dir);
  t.after(() => { store.db.close(); rmSync(dir, { recursive: true, force: true }); });
  store.create(shop);
  store.save(shop, "典当行初见");
  const restored = store.restore(shop.id, store.saves(shop.id)[0].id, shop.version);
  assert.equal(restored.scene, 3);
  assert.equal(sceneName(restored.theme, restored.scene), "记忆典当行");
  assert.equal(bg(restored.theme, restored.scene), "/art/fantasy-3.webp");
  assert.equal(context(restored, "观察记忆典当行").sceneName, "记忆典当行");
});

test("Muse 的狼尾短发和卡其长风衣可从 Prompt 导入并用于男款立绘", () => {
  const { roles } = modelSheets([
    { name: "秋砚", description: "狼尾短发，穿卡其长风衣", look: { gender: "男" } },
  ], []);
  const look = avatar(roles[0].look);
  assert.deepEqual([look.hair, look.outfit], [18, 19]);
  assert.deepEqual(portraitParts(look), look);
});

test("读回退役素材的存档时保留地点、服装编号和配色，并有可用画面", t => {
  const dir=mkdtempSync(join(tmpdir(),"gezhi-retired-braid-"));
  const store=openStore(dir);
  t.after(()=>{store.db.close();rmSync(dir,{recursive:true,force:true});});
  const look={...defaultAvatar,gender:"女",hair:7,outfit:12,color:"#617982",eyes:2,skin:3};
  const next={...look,hair:8};
  const spec=structuredClone(builtins[1]);
  spec.roles[0].look=look; store.template(spec);
  const persona={id:"old",name:"小禾",look}; store.putPersona(persona);
  const r=builtinStart(spec,null);
  Object.assign(r,{player:look,persona});r.characters[0].look=look;
  r.scene=3;
  r.history[0].scene=3;
  store.create(r);store.save(r,"换装前");
  assert.deepEqual(store.templates()[0].roles[0].look,next);
  assert.deepEqual(store.personas()[0].look,next);
  assert.deepEqual(store.persona("old").look,next);
  for(const run of [store.current(r.id),store.restore(r.id,store.saves(r.id)[0].id,r.version)]){
    for (const actual of [run.spec.roles[0].look,run.characters[0].look,run.player,run.persona.look])
      assert.deepEqual(actual,next);
    assert.equal(run.scene,3);
    assert.equal(context(run,"观察自行车棚").sceneName,"自行车棚");
    assert.equal(sceneName(run.history[0].theme,run.history[0].scene),"自行车棚");
    assert.equal(bg(run.theme,run.scene),"/art/school-2.webp");
  }
});

test("自动保存保留半成品、同一份设定连续修改及待解析 Prompt，已开局的故事不受影响",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"gezhi-autosave-"));
  const app=makeApp(dir,async()=>{ throw Error("草稿写入不需要模型"); });
  const base=await listen(app.server);
  t.after(async()=>{await new Promise(r=>app.server.close(r));app.store.db.close();rmSync(dir,{recursive:true,force:true});});
  const post=async(path,data)=>{const r=await fetch(base+"/api/"+path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)});return {ok:r.ok,...await r.json()};};
  const draft={id:crypto.randomUUID(),tags:[" 群像 ","慢热","群像"],theme:"rail",title:"",opening:"",roles:[{...rail.roles[0],look:{...defaultAvatar,hair:6,eyeColor:"#698CB4"},name:""}],props:[],conflicts:[],original:"  未完成的提示词\n",pendingImport:true};
  assert.equal((await post("drafts",draft)).draft,true);
  const recovered=app.store.templates()[0];
  assert.equal(recovered.original,draft.original);
  assert.deepEqual(recovered.tags,["群像","慢热"]);
  assert.equal(recovered.roles[0].look.hair,defaultAvatar.hair);
  assert.equal(recovered.roles[0].look.eyeColor,"#698cb4");
  assert.deepEqual((await (await fetch(base+"/api/library")).json()).examples,[]);
  assert.equal((await post("runs",{template:"rail"})).ok,false);
  assert.equal((await post("runs",{template:draft.id})).ok,false);
  Object.assign(draft,{title:"在雨里",opening:"雨落在房檐。",pendingImport:false});
  assert.match((await post("drafts",draft)).draftReason,/角色/);
  draft.roles[0].name="苏";
  draft.conflicts=["需要定稿"];assert.equal((await post("drafts",draft)).draft,true);
  draft.conflicts=[];assert.equal((await post("drafts",draft)).draft,false);
  const run=await post("runs",{template:draft.id,player:{...defaultAvatar,eyeColor:"#998866"}});assert.equal(run.ok,true);
  assert.equal(run.characters[0].look.eyeColor,"#698cb4");
  const story=app.store.current(run.id);assert.deepEqual(story.spec.tags,["群像","慢热"]);
  app.store.save(story,"节点");
  const restored=app.store.restore(run.id,app.store.saves(run.id)[0].id,story.version);
  assert.equal(restored.player.eyeColor,"#998866");assert.equal(restored.characters[0].look.eyeColor,"#698cb4");
  draft.title="新的题名";await post("drafts",draft);
  assert.equal(app.store.templates().length,1);
  assert.equal(app.store.current(run.id).title,"在雨里");
  assert.equal((await post("drafts",{...draft,id:"rail"})).ok,false);
});
