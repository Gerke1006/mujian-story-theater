import { themes, faceOptions, dressForGender } from "../shared/catalog.mjs";
import { editableText } from "./import-text.mjs";
import { avatar, cleanText, requireThat } from "./engine.mjs";
import { generatedPortrait } from "./wardrobe.mjs";

function note(value) {
  const text = String(value ?? "").trim();
  requireThat(text.length <= 60000, "设定文字过长");
  return text;
}

export function sheets(input) {
  requireThat(Array.isArray(input.roles) && Array.isArray(input.props), "人物与物品须为列表");
  const roles = input.roles.map(r => ({
    id: cleanText(r.id, 100), name: cleanText(r.name, 80), description: note(r.description),
    look: avatar(r.look), present: r.present === true,
  }));
  const ids = new Set(roles.map(r => r.id));
  requireThat(ids.size === roles.length && new Set(roles.map(r => r.name)).size === roles.length, "角色姓名或编号重复");
  requireThat(roles.every(r => !["玩家", "场景", "旁白"].includes(r.name) && !["玩家", "场景"].includes(r.id)), "角色名称或编号使用了系统保留词");
  requireThat(roles.filter(r => r.present).length <= 4, "开场最多可安排四位角色");
  const props = input.props.map(i => {
    requireThat(Number.isSafeInteger(i.qty) && i.qty > 0, "物品数量必须是正整数");
    requireThat(ids.has(i.holder) || ["玩家", "场景"].includes(i.holder), "请选择有效的物品持有人");
    requireThat(Array.isArray(i.roleIds) && i.roleIds.every(id => ids.has(id)), "物品关联的角色不存在");
    return { name: cleanText(i.name, 100), qty: i.qty, holder: i.holder, roleIds: [...new Set(i.roleIds)],
      properties: note(i.properties), use: note(i.use), worldLink: note(i.worldLink), characterLink: note(i.characterLink) };
  });
  requireThat(new Set(props.map(i => JSON.stringify([i.name, i.holder]))).size === props.length, "同一持有人的同名物品请合并数量");
  return { roles, props };
}

// Model output refers to people by name. The editor keeps links by ID while names change.
function importedLook(person, description, theme, index) {
  const look = generatedPortrait({ ...person.look, gender: person.look?.gender ?? person.gender ?? person.性别 }, description, theme, index);
  const options = { ...faceOptions, skin: ["瓷白", "暖杏", "小麦", "深棕"] };
  for (const [key, names] of Object.entries(options)) {
    const explicit = names.filter(name => name && description.includes(name));
    const value = look[key];
    if (explicit.length === 1) look[key] = names.indexOf(explicit[0]);
    else if (value && names.includes(value)) look[key] = names.indexOf(value);
    else if (typeof value === "string" && /^\d+$/.test(value)) look[key] = Number(value);
  }
  return dressForGender(avatar(look), look.gender);
}

const asText = v => editableText(v).trim();
const normalized = v => asText(v).normalize("NFKC").trim().replace(/\s+/gu," ").toLowerCase();
const reserved = new Map([["玩家","玩家"],["player","玩家"],["user","玩家"],["玩家角色","玩家"],["{{user}}","玩家"],["场景","场景"],["scene","场景"],["场景中","场景"],["无主","场景"]]);
function records(raw,kind) {
  if(raw == null) return [];
  if(Array.isArray(raw)) return raw.flatMap(v=>records(v,kind));
  if(typeof raw==="string") return raw.split(/\r?\n/).filter(s=>s.trim()).map(s=>{
    const line=s.replace(/^\s*[-*•]\s*/,"").trim(), field=kind==="role"?"description":"properties";
    const pair=line.match(/^([^：:｜|，。！？]{1,64})[：:｜|]\s*(.*)$/u);
    if(pair)return {name:pair[1],[field]:pair[2]};
    if(/[，。！？]/u.test(line))return {name:"",[field]:line};
    return {name:line};
  });
  if(typeof raw!=="object") return [];
  const keys=kind==="role"?["name","姓名","名称","role","description","appearance","look"]:["name","名称","物品名","owner","holder","qty","use","properties"];
  if(keys.some(k=>Object.hasOwn(raw,k))) return [raw];
  return Object.entries(raw).map(([k,v])=>typeof v==="object" && v!==null && !Array.isArray(v)
    ? {...v,id:v.id??k,name:v.name??v.姓名??v.名称??k} : {name:k,[kind==="role"?"description":"properties"]:v});
}
function refList(raw) {
  if(raw == null) return [];
  if(Array.isArray(raw)) return raw.flatMap(refList);
  if(typeof raw==="object") return [asText(raw.id ?? raw.roleId ?? raw.name ?? raw.姓名 ?? raw.名称 ?? raw)].filter(Boolean);
  return String(raw).split(/[,，、;；|｜\n]/u).map(s=>s.trim()).filter(Boolean);
}
function displayRef(raw) {
  if(typeof raw==="object" && raw && !Array.isArray(raw)) return asText(raw.id ?? raw.roleId ?? raw.name ?? raw.姓名 ?? raw.名称 ?? raw);
  return asText(raw);
}
function quantity(raw) {
  if(raw==null || raw==="") return 1;
  const n=normalized(raw).replace(/\s*(?:个|件|枚|把|本|部|张|串|支|瓶|份|台|块)$/u,"");
  const digits="零一二三四五六七八九";
  if(/^\d+$/.test(n)) {const v=Number(n);return Number.isSafeInteger(v)?v:0;}
  if(n==="两")return 2;
  if(n.length===1 && digits.includes(n)) return digits.indexOf(n);
  const tens=n.match(/^([一二三四五六七八九]?)十([一二三四五六七八九]?)$/u);
  return tens ? (tens[1]?digits.indexOf(tens[1]):1)*10+(tens[2]?digits.indexOf(tens[2]):0) : 0;
}
export function modelSheets(cast, items, theme) {
  const conflicts=[], byName=new Map(), byAlias=new Map();
  function add(map,key,id) {
    const text=normalized(key); if(!text)return;
    if(!map.has(text))map.set(text,new Set());
    map.get(text).add(id);
  }
  const roles=records(cast,"role").map((r,index)=>{
    const rawName=asText(r.name ?? r.姓名 ?? r.名称);
    const id=crypto.randomUUID();
    const description=[...new Set([r.role ?? r.身份,r.description ?? r.描述 ?? r.人设,r.appearance ?? r.外貌,r.personality ?? r.性格].map(asText).filter(Boolean))].join("；");
    const name=rawName.length<=80 ? rawName : "";
    if(!name || ["玩家","场景","旁白"].includes(name))conflicts.push("人物设定：请为一张人物卡填写独有的姓名，详情可对照原文。");
    add(byName,name,id); for(const oldId of [r.id,r.roleId,r.characterId])add(byAlias,oldId,id);
    for(const alias of refList([r.aliases,r.alias,r.别名,r.role,r.身份])) add(byAlias,alias,id);
    // Fully parenthesised name + occupation: accept either spelling only if unique.
    const labelled=name.normalize("NFKC").match(/^([^()]+)\(([^()]+)\)$/u);
    if(labelled)for(const part of labelled.slice(1)) add(byAlias,part,id);
    return {id,name,description:[name?"":rawName,description].filter(Boolean).join("\n"),look:importedLook(r,description,theme,index),present:r.present===true};
  });
  if([...byName.values()].some(set=>set.size>1))conflicts.push("人物设定：有同名人物，请核对姓名及关联物品。");
  let present=0;
  for(const role of roles) if(role.present && ++present>4)role.present=false;
  function resolve(value) {
    const text=normalized(value);
    if(reserved.has(text)) return reserved.get(text);
    const exact=byName.get(text) ?? byAlias.get(text);
    if(exact) return exact.size===1 ? [...exact][0] : undefined;
    const labelled=text.match(/^([^()]+)\(([^()]+)\)$/u);
    if(labelled){
      const matches=new Set(labelled.slice(1).flatMap(p=>reserved.has(p.trim()) ? [reserved.get(p.trim())] : [...(byName.get(p.trim()) ?? byAlias.get(p.trim()) ?? [])]));
      if(matches.size===1)return [...matches][0];
    }
  }
  const props=records(items,"prop").map(i=>{
    const rawName=asText(i.name ?? i.名称 ?? i.物品名), name=rawName.length<=100 ? rawName : "";
    const notes=[asText(i.characterLink ?? i.人物联系)];
    const owner=displayRef(i.owner ?? i.holder ?? i.持有人);
    const holder=resolve(owner) || "";
    if(!holder) {
      const reason=owner?"“"+owner+"”":"未注明";
      conflicts.push("物品「"+(name||"未命名")+"」的持有人"+reason+"，请在物品设定中选择。");
      if(owner)notes.push("导入时的持有人称呼："+owner);
    }
    const roleIds=new Set();
    for(const ref of refList(i.relatedCharacters ?? i.roleIds ?? i.关联人物)) {
      if(["无","暂无","无关联","none","n/a"].includes(normalized(ref))) continue;
      const id=resolve(ref);
      if(id==="玩家" || id==="场景") notes.push("关联对象："+id);
      else if(id) roleIds.add(id);
      else {notes.push("待核对的关联称呼："+ref);conflicts.push("物品「"+(name||"未命名")+"」关联的“"+ref+"”未能唯一对应人物，请核对物品设定。");}
    }
    const q=i.qty ?? i.quantity ?? i.数量, qty=quantity(q);
    if(qty<1)conflicts.push("物品「"+(name||"未命名")+"」的数量“"+asText(q)+"”需要确认。");
    if(!name)conflicts.push("物品设定：请检查未命名的物品卡。");
    return {name,holder,qty,roleIds:[...roleIds],characterLink:[...new Set(notes.filter(Boolean))].join("\n"),
      properties:[name?"":rawName,asText(i.properties ?? i.description ?? i.属性)].filter(Boolean).join("\n"),
      use:asText(i.use ?? i.用途),worldLink:asText(i.worldLink ?? i.世界联系)};
  });
  const seen=new Set();
  for(const p of props){const key=JSON.stringify([p.holder,p.name]);if(seen.has(key))conflicts.push("物品「"+p.name+"」有重复条目，请核对数量与持有人。");seen.add(key);}
  return {roles,props,conflicts:[...new Set(conflicts)]};
}

const placeWords = [
  [["站台","地铁站"],["火车","车厢","列车"],["交班","值班"]],
  [["学校","校园","上课","教室"],["社团","活动室"],["放学","路口"]],
  [["卧室","住处","公寓"],["超市","便利店"],["街道","雨巷","街头"]],
  [["客栈","酒楼"],["山门","门派","江湖"],["渡口","码头"],["茶棚","江边茶棚","喝茶的地方","茶摊"]],
  [["旅店","酒馆"],["公会","公會","魔法学院"],["森林","遗迹"]],
  [["避难所","避難所"],["控制室","驾驶舱"],["废城","废墟"],["信号塔","旧信号塔","发信号的地方","天线塔"]],
];
export function openingBackdrop(spec) {
  const candidates = themes.flatMap((t, i) => t.scenes.map((name, scene) => {
    const words = new Set([name, ...placeWords[i][scene]]);
    let score = t.id === spec.theme ? 0.5 : 0;
    for (const word of words) {
      if (spec.opening.includes(word)) score += 20;
      if (spec.world.includes(word) || spec.title.includes(word)) score += 2;
    }
    if (spec.world.includes(t.genre)) score += 3;
    return { theme: t.id, scene, score };
  }));
  return candidates.sort((a,b) => b.score - a.score)[0];
}
