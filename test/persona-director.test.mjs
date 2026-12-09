import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {once} from "node:events";
import {makeApp} from "../server/main.mjs";
import {context} from "../server/engine.mjs";
import {defaultAvatar, portraitWardrobeFor} from "../shared/catalog.mjs";
import {storyWardrobe} from "../server/wardrobe.mjs";

async function fixture(t,model) {
  const dir=mkdtempSync(join(tmpdir(),"gezhi-persona-"));
  const {server,store}=makeApp(dir,model,{examples:true});
  server.listen(0,"127.0.0.1");await once(server,"listening");
  t.after(async()=>{await new Promise(r=>server.close(r));store.db.close();rmSync(dir,{recursive:true,force:true});});
  return {store,api:async(path,data,status=200)=>{
    const res=await fetch("http://127.0.0.1:"+server.address().port+"/api/"+path,data===undefined?{}:
      {method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(data)});
    const value=await res.json();assert.equal(res.status,status,JSON.stringify(value));return value;
  }};
}
test("多份自设可复用，隐藏只影响立绘，修改或删除方案不改本局及命名存档",async t=>{
  const {api,store}=await fixture(t,()=>{throw Error("开内置剧本不需要模型");});
  const first=await api("personas",{name:"小满",description:"送信人",look:{...defaultAvatar,gender:"女",hair:5,outfit:0}});
  await api("personas",{name:"阿迟",look:defaultAvatar});
  assert.equal((await api("library")).personas.length,2);
  const hidden=await api("runs",{template:"rail",personaId:first.id,hidePersona:true});
  const shown=await api("runs",{template:"rail",personaId:first.id});
  const none=await api("runs",{template:"rail"});
  assert.equal(hidden.player,null);assert.equal(shown.player.hair,5);
  assert.equal(none.persona,undefined);assert.equal(none.player,null);
  await api("personas/default",{id:first.id});
  assert.equal((await api("library")).defaultPersonaId,first.id);
  assert.equal((await api("runs",{template:"rail"})).persona.name,"小满");
  assert.equal((await api("runs",{template:"rail",personaId:null})).persona,undefined);
  assert.deepEqual(context(store.current(hidden.id),"敲门").playerPersona,{name:"小满",description:"送信人"});
  const [save]=await api("runs/"+hidden.id+"/saves",{name:"开场",version:0});
  await api("personas",{...first,name:"新名字"});await api("personas/delete",{id:first.id});
  assert.equal((await api("library")).personas.length,1);
  assert.equal((await api("library")).defaultPersonaId,null);
  const restored=await api("runs/"+hidden.id+"/restore",{version:0,save:save.id});
  assert.equal(restored.persona.name,"小满");assert.equal(restored.player,null);
  assert.equal((await api("runs/"+shown.id)).player.gender,"女");
});
test("不同的一句灵感得到不同的可玩开场，遗漏时自动补写，显式开场保留",async t=>{
  const {api}=await fixture(t,async(_,task,{original,issues})=>{
    if(task.includes("对照原文校对"))return {conflicts:[]};
    if(original.includes("车站") && !issues)return {world:"一座车站"};
    const rail=original.includes("车站");
    return {title:rail?"候车":"夜航",opening:rail?"空车送来一个包裹。":"灯塔收到一封水下电报。",
      openingChoices:rail?["查看包裹","听广播"]:["读电报","登上灯塔"]};
  });
  for(const [i,original] of ["车站只有寄给明天的包裹","雾中的灯塔收到电报","【公开开场】星光落在桌边。"].entries()){
    const spec=await api("parse",{original});
    assert.equal(spec.original,original);assert.deepEqual(spec.conflicts,[]);
    const saved=await api("drafts",{...spec,id:crypto.randomUUID()});assert.equal(saved.draft,false);
    const run=await api("runs",{template:saved.id});
    assert.equal(run.history[0].lines[0].text,["空车送来一个包裹。","灯塔收到一封水下电报。","星光落在桌边。"][i]);
    assert.deepEqual(run.history[0].choices,i===0?["查看包裹","听广播"]:["读电报","登上灯塔"]);
  }
});
test("DIY 自动编排保留手捏造型、角色编号和道具归属，导演安排开场角色",async t=>{
  const {api,store}=await fixture(t,async(_,task,{authored})=>{
    if(task.includes("对照原文校对"))return {conflicts:[]};
    assert.equal(authored.world,"只有月夜通航。");
    return {title:"月渡",opening:"阿满收起系索。",world:"错误的建议",cast:[{id:"keeper",name:"阿满",present:true}],stock:[]};
  });
  const look={...defaultAvatar,gender:"女",hair:5,outfit:0};
  const spec=await api("compose",{id:"diy",roles:[{id:"keeper",name:"阿满",look,present:false,description:"渡船人"}],
    props:[{name:"橹",holder:"keeper",roleIds:["keeper"],qty:1}],conflicts:[],world:"只有月夜通航。"});
  assert.equal(spec.world,"只有月夜通航。");assert.equal(spec.roles[0].id,"keeper");assert.deepEqual(spec.roles[0].look,look);
  assert.deepEqual(spec.props[0].roleIds,["keeper"]);assert.equal(spec.props[0].holder,"keeper");assert.deepEqual(spec.conflicts,[]);
  await api("drafts",{...spec,id:"diy"});const run=await api("runs",{template:"diy"});
  assert.deepEqual(run.history[0].stage,["阿满"]);assert.equal(store.current(run.id).items[0].owner,"阿满");
  const saved=await api("drafts",{...spec,id:"diy-draft",opening:""});
  assert.equal(saved.draft,true);
  const generated=await api("runs",{template:saved.id});
  assert.equal(generated.history[0].lines[0].text,"阿满收起系索。");
  const library=await api("library");
  assert.equal(library.runs.find(story=>story.id===generated.id).templateId,saved.id);
  assert.equal(library.templates.find(template=>template.id===saved.id).opening,"");
});
test("只有一款造型也能由 AI 生成姓名与剧情，旧角色卡不会重复",async t=>{
  const look={...defaultAvatar,gender:"女",hair:2,outfit:2};
  const {api}=await fixture(t,async(_,task)=>task.includes("对照原文校对")?{conflicts:[]}:
    {title:"雨衣上的邮戳",opening:"寒枝在口袋里摸到一枚失效的邮戳。",cast:[{name:"寒枝",present:true}]});
  const spec=await api("compose",{id:"coat",roles:[{id:"coat-npc",name:"",look,description:""}],props:[],conflicts:[]});
  assert.equal(spec.roles.length,1);assert.equal(spec.roles[0].id,"coat-npc");assert.equal(spec.roles[0].name,"寒枝");
  assert.deepEqual(spec.roles[0].look,look);assert.deepEqual(spec.conflicts,[]);
});

test("校园素材贯通 Prompt、玩家自设、跨场景回合与命名读档",async t=>{
  const {api}=await fixture(t,async(_,task,data)=>{
    if(task.includes("对照原文校对"))return {conflicts:[]};
    if(task.includes("审稿人"))return {ok:true};
    if(data.intent){
      assert.equal(data.sceneOptions.school[2],"放学路口");
      const gate=data.intent==="去放学路口";
      return {sceneTheme:"school",scene:gate?2:0,stage:["小禾"],
        lines:[{speaker:"小禾",text:gate?"路口的灯亮了。":"教室里亮着灯。"}],
        choices:["去放学路口","回教室"],recap:gate?"到路口":"回教室"};
    }
    return {title:"放学前后",opening:"你在教室里等小禾。",theme:"school",
      cast:[{name:"小禾",description:"齐颌短发，穿着灰莓牛角扣外套",look:{gender:"女"},present:true}]};
  });
  const spec=await api("parse",{original:"在教室等留着齐颌短发、穿着灰莓牛角扣外套的小禾，一起去放学路口。"});
  assert.deepEqual([spec.initialScene,spec.roles[0].look.hair,spec.roles[0].look.outfit],[0,16,16]);
  const saved=await api("drafts",{...spec,id:crypto.randomUUID()});
  const look={...defaultAvatar,gender:"女",hair:16,outfit:18,color:"#b9b7bd",skin:3};
  const persona=await api("personas",{name:"值日班长",look});
  let run=await api("runs",{template:saved.id,personaId:persona.id});
  const path="runs/"+run.id;
  run=await api(path+"/turn",{input:"去放学路口",version:run.version});
  assert.equal(run.scene,2);
  const [slot]=await api(path+"/saves",{name:"路口",version:run.version});
  run=await api(path+"/turn",{input:"回教室",version:run.version});
  assert.equal(run.scene,0);
  run=await api(path+"/restore",{save:slot.id,version:run.version});
  assert.deepEqual([run.theme,run.scene,run.turn,run.characters[0].look.hair,run.characters[0].look.outfit],["school",2,1,16,16]);
  assert.deepEqual(run.player,look);
});

test("六种题材为生成角色匹配已发布的造型，转场保留已有立绘及玩家选择", async t=>{
  const genres = [
    ["rail", "女", 29, 28], ["school", "男", 30, 29], ["city", "女", 31, 30],
    ["river", "男", 32, 31], ["fantasy", "女", 33, 32], ["future", "男", 34, 33],
  ];
  const {api} = await fixture(t, async (_, task, data) => {
    if (task.includes("对照原文校对")) return {conflicts:[]};
    if (task.includes("审稿人")) return {ok:true};
    if (data.original === "异乡来客") return {
      theme:"rail",title:"异乡来客",opening:"你推开公会的门。",cast:[
        {name:"克莱",role:"炼金术士",appearance:"月桂半束发",look:{gender:"女"},present:true},
        {name:"陆遥",appearance:"斜切板寸，身穿铁锈巡检护具",look:{gender:"男",hair:12,outfit:13},present:true},
      ],
    };
    if (data.original) {
      const profile = genres.find(([key]) => key === data.original);
      const [theme, gender] = profile;
      return { theme, title: "初见", opening: "有人向你走来。", cast: [{ name:"本地人", look:{gender}, present:true }] };
    }
    const [sceneTheme, gender] = genres.find(([key]) => key === data.intent);
    return { sceneTheme, scene:0, stage:["本地人","新同行"], recap:"遇到同行者",
      newCharacters:[{name:"新同行",description:"这条路上一位同行者。",look:{gender}}],
      lines:[{speaker:"新同行",text:"还要走很久。"}],choices:["往前走","驻足交谈"] };
  });
  const player = {...defaultAvatar,gender:"女",hair:28,outfit:27};
  for (const [index,[theme,gender,hair,outfit]] of genres.entries()) {
    for (const body of ["男","女"]) {
      const matching = storyWardrobe(theme, body);
      for (const part of ["hair","outfit"]) {
        assert.ok(matching[part].length > 1);
        assert.ok(matching[part].every(id=>portraitWardrobeFor(body)[part].includes(id)));
      }
    }
    const draft = await api("parse", {original:theme});
    assert.equal(draft.theme, theme);
    assert.deepEqual([draft.roles[0].look.hair, draft.roles[0].look.outfit], [hair, outfit]);
    const saved = await api("drafts", {...draft, id:"themed-"+theme});
    const start = await api("runs", {template:saved.id, player});
    assert.equal(start.theme, theme);
    const [destination, destinationGender] = genres[(index+1)%genres.length];
    const next = await api(`runs/${start.id}/turn`, {input:destination, version:start.version});
    const expected = storyWardrobe(destination,destinationGender);
    assert.equal(next.theme, destination);
    assert.deepEqual(next.characters[0].look,start.characters[0].look);
    assert.deepEqual(next.player,player);
    assert.deepEqual([next.characters[1].look.hair,next.characters[1].look.outfit], [expected.hair[1],expected.outfit[1]]);
  }
  const mixed = await api("parse", {original:"异乡来客"});
  assert.equal(mixed.theme,"fantasy");
  assert.deepEqual(mixed.roles.map(({look})=>[look.hair,look.outfit]),[[33,32],[34,33]]);
});

test("反常选择需确认，确认只授权指定输入且不能绕过状态校验",async t=>{
  let impossible=false;
  const {api}=await fixture(t,async(_,task)=>{
    if(task.includes("审稿人"))return {ok:true};
    if(!task.includes("玩家明确确认"))return {ooc:true};
    return {scene:0,stage:["程渡"],lines:[{speaker:"旁白",text:"你忽然唱起了歌，程渡愣在原地。"}],
      choices:["继续唱歌","看看站台"],recap:"程渡听见歌声。",
      moves:impossible?[{name:"不存在的物品",from:"玩家",to:"程渡",qty:1}]:[]};
  });
  const run=await api("runs",{template:"rail"});
  const path="runs/"+run.id;
  const action={input:"突然在站台上唱歌",version:run.version};
  const request=await api(path+"/turn",action,409);
  assert.ok(request.confirmation);
  assert.equal((await api(path)).turn,0);
  const confirmed={...action,confirmation:request.confirmation};
  await api(path+"/turn",{...confirmed,input:"另一条输入"},400);
  impossible=true;
  await api(path+"/turn",confirmed,400);
  assert.equal((await api(path)).turn,0);
  impossible=false;
  const next=await api(path+"/turn",confirmed);
  assert.equal(next.turn,1);
  assert.equal(next.history.at(-1).input,action.input);
  await api(path+"/turn",confirmed,400);
});
