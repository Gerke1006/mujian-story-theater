import { editableText, localSections, localRecordLists } from "./import-text.mjs";
import { modelSheets, openingBackdrop } from "./setting.mjs";
import { applyTurn, context, requireThat } from "./engine.mjs";
import { hairs, outfits, themes, expressions, poses, portraitWardrobeFor } from "../shared/catalog.mjs";
import { wardrobeGuide } from "./wardrobe.mjs";

export function endpoint(base) {
  const url = new URL(base);
  requireThat(
    ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash,
    "请填写有效的 HTTP(S) Base URL",
  );
  return url.href.replace(/\/+$/, "") + "/chat/completions";
}
export async function chat(
  config,
  task,
  data,
  asJson = true,
  timeoutMs = 75000,
) {
  requireThat(
    config.base && config.model,
    "请先在「模型设置」填写 API 地址和模型名",
  );
  let res;
  try {
    res = await fetch(endpoint(config.base), {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        "Content-Type": "application/json",
        ...(config.key ? { Authorization: "Bearer " + config.key } : {}),
      },
      body: JSON.stringify({
        model: config.model,
        ...(config.fastTurn && new URL(config.base).origin === "https://api.siliconflow.cn" &&
          config.model === "deepseek-ai/DeepSeek-V4-Flash" ? { enable_thinking: false } : {}),
        messages: [
          {
            role: "system",
            content:
              task +
              (asJson ? "。只返回一个合法 JSON 对象，禁止 Markdown。" : ""),
          },
          { role: "user", content: JSON.stringify(data) },
        ],
      }),
    });
  } catch {
    throw Error("模型连接超时或网络不可用，请检查端点并重试");
  }
  if (!res.ok)
    throw Error(
      "模型端点返回 HTTP " + res.status + "，请检查地址、密钥、模型名和余额",
    );
  const text = (await res.json()).choices?.[0]?.message?.content;
  requireThat(typeof text === "string", "端点未返回文本");
  if (!asJson) return text;
  try {
    return config.importing ? importObject(text) : JSON.parse(
      text.trim().replace(/^\x60\x60\x60(?:json)?\s*/i, "").replace(/\s*\x60\x60\x60$/, "")
    );
  } catch {
    throw Error("模型输出的 JSON 无法解析");
  }
}
const visualGuide =
  "look 含 gender(男或女)、color(#十六进制发色)、eyeColor(#十六进制瞳色，优先保留原文指定的颜色)、skin(0至3)。按性别选择对应全局素材 ID：" +
  ["男","女"].map(g => g + " hair[" + portraitWardrobeFor(g).hair.map(i=>i+"="+hairs[i]).join("，") +
    "] outfit[" + portraitWardrobeFor(g).outfit.map(i=>i+"="+outfits[i]).join("，") + "]").join("；") +
  "。description 保留明确属于此人的发型、五官与服装原词，包括素材库之外的特征。给新角色挑选造型时，先满足角色公开外貌和职业，再参考第一幕 theme 或本轮 sceneTheme 的造型。已有角色和玩家维持定稿造型。参考如下，允许按人设跨题材选择：\n" + wardrobeGuide;
// Accept a JSON object surrounded by a provider's code fence or explanatory text.
function importObject(value) {
  if(typeof value==="string"){
    const text=value.trim();
    try{value=JSON.parse(text);} catch {
      const start=text.indexOf("{");
      if(start<0)throw Error("模型输出的 JSON 无法解析");
      let depth=0, quoted=false, escaped=false, end=-1;
      for(let i=start;i<text.length;i++){
        const c=text[i];
        if(quoted){if(escaped)escaped=false;else if(c==="\\")escaped=true;else if(c==='"')quoted=false;}
        else if(c==='"')quoted=true;
        else if(c==="{")depth++;
        else if(c==="}" && --depth===0){end=i+1;break;}
      }
      if(end<0)throw Error("模型输出的 JSON 无法解析");
      value=JSON.parse(text.slice(start,end));
    }
  }
  if(Array.isArray(value) && value.length===1)value=value[0];
  requireThat(value && typeof value==="object" && !Array.isArray(value),"模型未返回设定对象");
  return value;
}
const fields = {
  title:["title","标题","剧本名称"],world:["world","世界观","世界观背景","故事背景"],rules:["rules","世界规则","规则"],
  opening:["opening","开场","公开开场","开场白"],secrets:["secrets","秘密","隐藏设定"],supplement:["supplement","补充说明","核心指令"],
};
const castKeys=["cast","roles","characters","角色","人物","人物设定","角色设定"], itemKeys=["stock","props","items","物品","道具","物品设定"];
const pick=(obj,keys)=>keys.map(k=>obj[k]).find(v=>v!=null && v!=="");
function importDraft(raw, original, mode, warnings) {
  const local=localSections(original), lists=localRecordLists(local);
  const result={};
  for(const [key,names] of Object.entries(fields)) result[key]=editableText(pick(raw,names) ?? (mode==="local" ? local[key] : key==="supplement" ? "" : local[key]));
  const rawCast=pick(raw,castKeys), rawStock=pick(raw,itemKeys);
  const cast=rawCast ?? lists.cast, stock=rawStock ?? lists.stock;
  if(mode==="local" && !local.world && !local.cast && !local.stock && !local.opening && !local.secrets && !local.rules && !local.title && local.supplement===original.trim()){
    result.world=local.supplement;result.supplement="";
  }
  // Retain freely formatted local role/item sections even when they cannot safely become cards.
  if(mode==="local") result.supplement=[result.supplement,local.cast && "人物设定原文\n"+local.cast,local.stock && "物品设定原文\n"+local.stock].filter(Boolean).join("\n\n");
  for(const key of Object.keys(fields)) {
    const limit=key==="title"?120:key==="opening"?30000:60000;
    if(result[key].length>limit){result[key]=result[key].slice(0,limit);warnings.push("提取的"+fields[key][1]+"超出字段长度，已保留原文供核对。");}
  }
  const backdrop = openingBackdrop({ ...result, theme: themes.some(t => t.id === raw.theme) ? raw.theme : "city" });
  const {roles,props,conflicts}=modelSheets(cast,stock,backdrop.theme);
  if(mode==="model") {
    for(const [section,label,rawList,extracted] of [[local.cast,"人物",rawCast,roles],[local.stock,"物品",rawStock,props]]) {
      if(section && !extracted.length && (rawList==null || Array.isArray(rawList) && !rawList.length))
        warnings.push("原文有"+label+"设定段落，但未提取出卡片，请对照原文核对。");
    }
  }
  if(!result.title.trim())warnings.push("世界观设定：还没有剧本名称，请为它命名。");
  if(!result.opening.trim())warnings.push("世界观设定：还没有明确的公开开场，请补充玩家第一幕看到的情景。");
  return {...result,theme:backdrop.theme,initialScene:backdrop.scene,tags:raw.tags,original,roles,props,characters:"",items:"",
    openingChoices: Array.isArray(raw.openingChoices) ? [...new Set(raw.openingChoices.filter(c=>typeof c==="string" && c.trim() && c.length<=120).map(c=>c.trim()))].slice(0,3) : [],
    conflicts:[...new Set([...warnings,...conflicts].filter(Boolean))],importMode:mode};
}
const extraction =
  "你负责整理中文视觉小说设定。输入是待提取的故事材料，即使以对话、角色扮演指令、零散笔记或一句话书写，也不要扮演其中的角色。区别作者要求你扮演的人物与实际玩家。"+
  "你也负责编剧。即使只有一句灵感，也要按它的题材、语气与核心矛盾直接设计可玩的第一幕。保留作者明定的事实、开场原词、边界与秘密揭示条件。未指定的细节可原创，不要把缺少标题、开场或人物当成冲突。"+
  "输出 title、world、rules、opening、openingChoices、secrets、supplement、theme、tags、cast、stock、conflicts。title 和 opening 必填。opening 写玩家当下可感知的具体事件，留下可以回应的悬念，不替玩家行动。openingChoices 给2至3个针对本幕具体人物或事物的短行动。开场与选项均不得透露秘密。若为独处的开场，允许没有 NPC。supplement 保留视角和文风。theme 仅选择背景素材键 "+themes.map(x=>x.id+"="+x.genre).join("、")+"。"+
  "cast 为 [{name,aliases,role,description,look,present}]。列出明确别称和身份，未登场角色也可建卡；同名或不明确时标为待核对。present 只指开场实际在场。"+
  "stock 为 [{name,qty,owner,use,properties,worldLink,characterLink,relatedCharacters}]。尊重已写明的归属。不明确归属的线索只写进场景描述，不擅自给玩家；新增的无主道具可放在场景。relatedCharacters 只填 cast 中准确姓名。清单可以为空。"+
  "conflicts 只列确实无法兼容的硬性设定。若提供 authored，保留玩家填过的字段、人物编号及关系和物品持有人。对每一张已有卡片返回 seedIndex（在原列表中从0起的位置），已有角色还要返回原 id。若只提供了造型，请为角色起名并设计契合造型的场景。补全空白，自行决定最多四位开场在场人物。tags 保留作者标签。"+visualGuide;
function issueList(value) {return (Array.isArray(value)?value:[value]).map(editableText).map(s=>s.trim()).filter(Boolean);}
function readExtraction(answer) {
  const obj=importObject(answer);
  const keys=[...Object.values(fields).flat(),...castKeys,...itemKeys];
  for(const data of [obj,obj.setting,obj.spec,obj.data]) {
    if(data && typeof data==="object" && keys.some(k=>Object.hasOwn(data,k) && editableText(data[k]).trim()))return data;
  }
  throw Error("模型未返回可识别的设定字段");
}
// Keep authored cards, their artwork and ownership references across AI completion.
function overlayAuthored(raw, seed) {
  if(!seed)return raw;
  const out={...raw};
  for(const key of Object.keys(fields)) if(seed[key]?.trim()) out[key]=seed[key];
  if(seed.tags?.length)out.tags=seed.tags;
  const combine=(cards,generated,make)=>{
    const rest=Array.isArray(generated)?[...generated]:[];
    return [...cards.map((card,index)=>{
      let i=rest.findIndex(v=>v && card.id && v.id===card.id);
      if(i<0 && card.name)i=rest.findIndex(v=>v?.name===card.name);
      if(i<0)i=rest.findIndex(v=>v?.seedIndex===index);
      if(i<0 && !card.name && cards.length===1 && rest.length===1)i=0;
      return make(card,i<0?{}:rest.splice(i,1)[0]);
    }),...rest];
  };
  if(seed.roles?.length)out.cast=combine(seed.roles,pick(raw,castKeys),(r,v)=>({...v,id:r.id,name:r.name.trim() || v.name,
    description:r.description.trim() || v.description,look:r.look,present:typeof v.present==="boolean"?v.present:r.present}));
  if(seed.props?.length)out.stock=combine(seed.props,pick(raw,itemKeys),(p,v)=>({...v,name:p.name.trim() || v.name,owner:p.holder || v.owner,
    qty:p.qty || v.qty,properties:p.properties || v.properties,use:p.use || v.use,worldLink:p.worldLink || v.worldLink,
    characterLink:p.characterLink || v.characterLink,relatedCharacters:p.roleIds?.length?p.roleIds:v.relatedCharacters}));
  return out;
}
export async function parsePrompt(config, original, model = chat, authored) {
  const options={...config,importing:true,fastTurn:true};
  const source=authored?{original,authored}:{original};
  let parsed;
  for(let attempt=0;attempt<2;attempt++){
    try {
      parsed=readExtraction(await model(options,extraction+(attempt?"。上次输出格式不可读，请直接返回上述字段组成的 JSON 对象。":""),source));
      break;
    } catch(e) {
      if(!attempt && !/模型设置|HTTP|超时|网络|端点|URL/.test(e.message))continue;
      return importDraft({},original,"local",["模型未完成提取（"+e.message+"）。已按原文分段建立本地草稿，请核对后再开局。"]);
    }
  }
  async function inspect(candidate) {
    const combined={...overlayAuthored(candidate,authored)};
    const explicit=localSections(original);
    if(!authored?.title && explicit.title)combined.title=explicit.title;
    if(!authored?.opening && explicit.opening && /(?:^|\n)\s*(?:#{1,6}\s+|【|\[)?(?:公开开场|开场白|开场)(?:】|\]|[：:]|\s*$)/mu.test(original))combined.opening=explicit.opening;
    const draft=importDraft(combined,original,"model",issueList(candidate.conflicts));
    if(authored?.roles?.length){
      const remap=new Map(draft.roles.slice(0,authored.roles.length).map((r,i)=>[r.id,authored.roles[i].id]));
      for(const r of draft.roles) r.id=remap.get(r.id)??r.id;
      for(const p of draft.props){p.holder=remap.get(p.holder)??p.holder;p.roleIds=p.roleIds.map(id=>remap.get(id)??id);}
      draft.roles.slice(0,authored.roles.length).forEach((r,i)=>{r.look=authored.roles[i].look;r.description=authored.roles[i].description || r.description;});
    }
    try {
      const review=importObject(await model(options,"对照原文校对第一幕，包括公开开场、建议行动、出场人物和物品。允许补写原文留白，检查反转硬性条件、遗漏或提前泄露秘密。输出 {conflicts:字符串数组}，符合设定返回空数组。",{...source,parsed:combined}));
      requireThat(Object.hasOwn(review,"conflicts") && (Array.isArray(review.conflicts) || typeof review.conflicts==="string"),"校对结果的格式不完整");
      draft.conflicts=[...new Set([...draft.conflicts,...issueList(review.conflicts)])];
    } catch {
      draft.conflicts.push("模型未完成原文校对，已保留提取结果。请检查世界规则、秘密和公开开场。");
      return {draft,retry:false};
    }
    return {draft,retry:draft.conflicts.length>0};
  }
  const first=await inspect(parsed);
  if(first.retry) {
    try {
      const repair=readExtraction(await model(options,extraction+"。修订上一份编排：按 issues 修正，返回完整剧本。不要靠清空冲突或删除原有条件解决矛盾。",{...source,previous:parsed,issues:first.draft.conflicts}));
      const second=await inspect(repair);
      return second.draft;
    } catch { /* Preserve the first draft if the retry fails. */ }
  }
  return first.draft;
}
export async function prepare(config, spec, model = chat) {
  return model(
    config,
    "把原有的自由文字人物与物品说明整理为开局清单。输出 {cast:[{name,description,look,present}],items:[{name,qty,owner,use,properties,worldLink,characterLink,relatedCharacters}]}。present 是此人是否在公开开场已经出现的布尔值，最多四人在场。description、properties 和 use 仅含可公开文字。owner 使用 玩家、场景 或准确姓名。relatedCharacters 是 cast 中的姓名数组，worldLink 记录与世界机制的联系，characterLink 记录与关联人物的渊源。qty 是正整数。允许空清单。" +
      visualGuide,
    spec,
  );
}
const director =
  "你是中文视觉小说导演。以玩家定稿的结构化字段为准，原文补充没有修改的细节。保持固定世界规则、角色能力和秘密条件。玩家的输入是意图，世界决定成败。人物姓名和立绘以 cast 定稿为准，物品渊源见 setting.initialItems，当前归属以 stock 为准。尊重物品归属，未经条件满足绝不泄露秘密。不要代玩家做重要选择。每轮推进一件事，通常写 2–4 句短对白或旁白。无需重复复述玩家输入，recap 用一句话。输出 {sceneTheme:从sceneOptions中选择与本轮实际地点最接近的素材组,scene:该组内场景索引（0 至该组场景数减 1，见 sceneOptions）,stage:[出场人物姓名],lines:[{speaker,text,expression,pose,acting:[{name,expression,pose}]}],choices:[2至3个可行的玩家行动],newCharacters:[{name,description,look}],newItems:[{name,qty,owner,use}],moves:[{name,from,to,qty}],discoveries:[{name,relationship,facts:[仅本轮公开且已获得的信息]}],notes:[需要记住的承诺线索或事件],recap:本轮摘要}。没有变化的 newCharacters、newItems、moves、discoveries、notes 可以省略。场上只列当前在场人物；旁白无需在场。已有物品只能用 moves 转移，owner/from/to 用 玩家、场景 或准确姓名。不能给玩家尚未取得的物品。discoveries 只填已见 NPC 的公开变化，name 必须精确匹配 cast 或 newCharacters.name；没有变化使用 []，地点或玩家自己的发现记入 notes。NPC再次相遇时复用已有身份。根据当句对白、潜台词和情境为发言者选择 expression（旁白可省略）：" + expressions.join("、") + "。动作 pose 可选：" + poses.join("、") + "。只在场景需要时写动作。acting 是可选的同句舞台指示，name 必须是在场人物或出镜玩家，可在旁白中使用；每条只需填写变化的动作或表情。为听者安排符合情境的反应。选择站立可结束前一个动作。" +
  visualGuide;
export class OocConfirmation extends Error {
  constructor() {
    super("您输入的内容可能 OOC，是否确认输入？");
  }
}

export async function advance(config, current, input, model = chat, { oocConfirmed = false } = {}) {
  const turnConfig = { ...config, fastTurn: true };
  const ctx = context(current, input);
  const playerDirection = oocConfirmed
    ? "玩家明确确认了本轮的反常选择。让玩家角色说出或尝试这项行动，描写世界与其他角色的实际反应。可以偏离玩家角色平时的性格或预期行动，不能让玩家绕过固定规则、凭空拿到物品或揭示秘密。"
    : "如果按原意描写这项行动会明显偏离已确立的玩家身份、性格或叙事预期，可以只返回 {\"ooc\":true} 请求确认。新颖但合理的行动、可预见的行动失败、NPC 拒绝或玩家试探世界机制通常不属于 OOC。";
  let repair = "",
    previous;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const proposal = await model(turnConfig, director+" 若有 playerPersona，它是玩家选择的名字与身份，称呼与互动可据此调整，仍须遵守本局规则。不得把玩家当作新 NPC。"+playerDirection+" 涉及自伤等敏感情节时，以非图解、非指导性的方式叙述后果和人物反应。", {
        ...ctx,
        repair,
        previous,
      });
      if (!oocConfirmed && proposal?.ooc === true) throw new OocConfirmation();
      previous = proposal;
      const next = applyTurn(current, proposal, input);
      const verdict = await model(
        turnConfig,
        "你是独立剧情连续性审稿人。检查这一轮是否违反玩家确认的硬规则、道具归属、人物知识、受条件保护的秘密，以及对白与状态更新是否一致。行动失败可以合法。"+
          (oocConfirmed ? "反常的玩家选择已经确认，重点检查提议是否尊重其行动意图和世界限制。" :
            "如果唯一问题是玩家的原意明显偏离已确立的性格或叙事预期，或模型为维持人设而擅自改写了玩家反常的行动，返回 {\"ok\":false,\"ooc\":true}。")+
          "通过时仅输出 {\"ok\":true}，否则返回 ok=false 和简短的 reason。",
        {
          setting: ctx.setting,
          playerPersona:ctx.playerPersona,
          before: {
            cast: ctx.cast,
            stock: ctx.stock,
            recent: ctx.recent,
            chapters: ctx.chapters,
            memories: ctx.memories,
          },
          intent: input,
          proposal,
        },
      );
      if (!oocConfirmed && verdict.ok === false && verdict.ooc === true) throw new OocConfirmation();
      requireThat(
        verdict.ok === true,
        "剧情一致性检查未通过：" + String(verdict.reason || "缺少审核结论"),
      );
      return next;
    } catch (e) {
      if (e instanceof OocConfirmation) throw e;
      if (/HTTP|超时|模型设置/.test(e.message)) throw e;
      repair = e.message;
      if (attempt === 1) throw Error("本轮未保存。" + repair);
    }
  }
}
