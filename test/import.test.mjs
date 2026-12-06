import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { modelSheets, sheets } from "../server/setting.mjs";
import { parsePrompt } from "../server/director.mjs";
import { makeApp } from "../server/main.mjs";
const source="  【核心指令】以第一人称扮演店员。\r\n【世界观背景】国道上的便利店停了电。\r\n【你的人设】你叫林默，26岁，值夜班。\r\n【物品】手电｜林默｜1\r\n【隐藏设定】锁柜后有一封信。  ";
const model=(data,review={conflicts:[]})=>async(_c,task)=>task.includes("对照原文")?review:data;
test("便利店人设：姓名、别称、身份、原编号和玩家关联分别落到正确位置",()=>{
  const {roles,props,conflicts}=modelSheets([{id:"night",name:" 林默 ",role:"夜班店员",aliases:["阿默"]},{
    name:"小乔",id:"driver",role:"司机"
  }],[{name:"手机",owner:"林默（夜班店员）",qty:"１部",relatedCharacters:["夜班店员",{id:"night"},"阿默","玩家"]},
    {name:"伞",holder:{id:"driver"},relatedCharacters:"阿默、司机"},
    {name:"车钥匙",owner:"未知来客",relatedCharacters:"陌生人"}]);
  assert.deepEqual(props[0].roleIds,[roles[0].id]);assert.equal(props[0].holder,roles[0].id);
  assert.equal(props[0].qty,1);assert.match(props[0].characterLink,/玩家/);
  assert.deepEqual(props[1].roleIds,roles.map(r=>r.id));assert.equal(props[1].holder,roles[1].id);
  assert.equal(props[2].holder,"");assert.match(props[2].characterLink,/未知来客/);assert.match(props[2].characterLink,/陌生人/);
  assert.equal(roles.length,2);assert.ok(conflicts.every(c=>c.includes("车钥匙")));
  assert.throws(()=>sheets({roles,props}),/持有人/);
});
test("同名与模糊身份不乱配，未确认的数量不变成一件",()=>{
  const {roles,props,conflicts}=modelSheets([{name:"甲",role:"店员"},{name:"乙",role:"店员"}],
    [{name:"药瓶",owner:"店员",quantity:"若干",relatedCharacters:[{name:"店员"}]},{name:"钥匙",owner:"玩家",qty:"十二把",relatedCharacters:"暂无"}]);
  assert.equal(roles.length,2);assert.equal(props[0].holder,"");assert.deepEqual(props[0].roleIds,[]);
  assert.equal(props[0].qty,0);assert.ok(conflicts.some(c=>c.includes("若干")));assert.equal(props[1].qty,12);
  assert.deepEqual(props[1].roleIds,[]);
  assert.equal(modelSheets([{name:"林默"},{name:"林默"}],[{name:"手机",owner:"林默"}]).props[0].holder,"");
});
test("输入可只有一段；支持包裹的 JSON、结构化世界观、中文键和字典清单",async()=>{
  const text='模型输出如下\n```json\n'+JSON.stringify({data:{世界观:{地点:"海边",天气:"小雨"},标题:"海上的灯",开场:"窗外灯亮了。",人物:{"灯塔守卫":{别名:"守灯人"}},物品:{钥匙:{持有人:"守灯人",数量:"两把"}}}})+'\n```';
  const out=await parsePrompt({},"潮汐退去，灯塔亮了。",model(text));
  assert.match(out.world,/海边/);assert.equal(out.props[0].holder,out.roles[0].id);
  assert.equal(out.props[0].qty,2);assert.equal(out.conflicts.length,0);
  const sparse=await parsePrompt({},"写一个只允许用信件交流的世界。",model({world:"居民只用信件交流。"}));
  assert.equal(sparse.world,"居民只用信件交流。");assert.equal(sparse.opening,"");
  assert.ok(sparse.conflicts.some(c=>c.includes("公开开场")));
});
test("格式损坏仅再提取一次；校对失败时保留已提取的字段",async()=>{
  let extracts=0;
  const out=await parsePrompt({},source,async(_,task)=>{
    if(task.includes("对照原文"))throw Error("网络超时");
    if(++extracts===1)return "损坏的 JSON";
    return {title:"夜班",opening:"雨声敲窗。",cast:[{name:"林默"}]};
  });
  assert.equal(extracts,2);assert.equal(out.importMode,"model");
  assert.equal(out.roles[0].name,"林默");assert.equal(out.original,source);
  assert.ok(out.conflicts.some(c=>c.includes("未完成原文校对")));
});
test("没有模型或两次回复无法使用时保留可编辑草稿，不把指令或秘密变成开场",async()=>{
  let attempts=0;
  const out=await parsePrompt({},source,async()=>{attempts++;throw Error("模型端点返回 HTTP 429");});
  assert.equal(attempts,1);assert.equal(out.importMode,"local");assert.equal(out.original,source);
  assert.match(out.world,/便利店/);assert.match(out.supplement,/第一人称/);
  assert.match(out.secrets,/锁柜/);assert.equal(out.opening,"");assert.equal(out.roles[0].name,"林默");
  assert.equal(out.props[0].holder,out.roles[0].id);
  attempts=0;const note=await parsePrompt({},"钟楼沉进湖里。",async()=>{attempts++;return {oops:true};});
  assert.equal(attempts,2);assert.equal(note.world,"钟楼沉进湖里。");assert.equal(note.opening,"");
});
test("缺开场或持有人的导入能保存、重新打开、修正后开局；非法物品不能进入剧情",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"gezhi-import-"));
  const app=makeApp(dir,model({world:"暴雨中的便利店",cast:[{name:"林默",present:true}],stock:[{name:"手电",owner:"雨中的人",relatedCharacters:["门外的人"]}]}));
  app.server.listen(0,"127.0.0.1");await once(app.server,"listening");
  t.after(async()=>{await new Promise(r=>app.server.close(r));app.store.db.close();rmSync(dir,{recursive:true,force:true});});
  const api=async(path,b)=>{
    const r=await fetch("http://127.0.0.1:"+app.server.address().port+"/api/"+path,b?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(b)}:{});
    return [r.status,await r.json()];};
  const raw=" \n没给标题，也没指定手电究竟归谁。\n ";
  let [code,draft]=await api("parse",{original:raw});assert.equal(code,200);assert.equal(draft.original,raw);
  draft.id=crypto.randomUUID();const [,saved]=await api("drafts",draft);assert.equal(saved.draft,true);
  const [,lib]=await api("library");draft=lib.templates[0];assert.equal(draft.props[0].holder,"");assert.equal(draft.original,raw);
  draft.title="雨夜";draft.opening="停电了。";draft.conflicts=[];
  assert.equal((await api("drafts",draft))[1].draft,true);assert.equal((await api("runs",{template:draft.id}))[0],400);
  draft.props[0].holder=draft.roles[0].id;draft.props[0].roleIds=[draft.roles[0].id];
  assert.equal((await api("drafts",draft))[1].draft,false);
  const [ok,run]=await api("runs",{template:draft.id});assert.equal(ok,200);assert.deepEqual(run.items,[]);
  assert.equal(app.store.current(run.id).items[0].owner,"林默");assert.equal(app.store.current(run.id).spec.original,raw);
  assert.equal((await api("parse",{original:" \n "}))[0],400);
});
