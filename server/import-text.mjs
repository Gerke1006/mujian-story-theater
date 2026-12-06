const labels = {name:"姓名",role:"身份",appearance:"外貌",description:"描述",owner:"持有人",qty:"数量",use:"用途",condition:"揭示条件"};
export function editableText(value) {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(editableText).filter(Boolean).join("\n");
  if (typeof value !== "object") return String(value);
  return Object.entries(value).map(([k,v])=>(labels[k] || k)+" · "+editableText(v)).join("\n");
}
const headings = [
  ["secrets", /秘密|剧透|隐藏|真相|揭示条件|spoiler|secret/i],
  ["title", /^(?:剧本名称|剧本名|故事名(?:称)?|标题|title)$/i],
  ["opening", /^(?:(?:公开|故事|剧情)?开场(?:白|条件|场景)?|第一幕|开局(?:条件)?|opening)$/i],
  ["world", /^(?:世界[观觀](?:背景|设定)?|故事背景|背景(?:设定)?|world|setting)$/i],
  ["rules", /^(?:(?:世界|核心|故事|行为|互动)?规则(?:与限制)?|能力边界|机制|rules?)$/i],
  ["cast", /^(?:(?:你|我|玩家)的)?(?:人设|人物(?:设定|卡|清单)?|角色(?:设定|卡|清单)?|characters?|cast)$/i],
  ["stock", /^(?:(?:初始|关键|随身)?(?:物品|道具)(?:设定|清单)?|背包|inventory|items?)$/i],
  ["supplement", /^(?:核心指令|补充说明|注意事项|叙事要求|互动要求|风格|玩法|instructions?)$/i],
];
const fieldFor = label=>headings.find(([,rx])=>rx.test(label))?.[0];
// A local recovery pass only promotes explicitly labelled material. Never publish an arbitrary
// first sentence as an opening: pasted instructions often start with a secret or perspective rule.
export function localSections(original) {
  const fields={title:"",opening:"",world:"",rules:"",secrets:"",supplement:"",cast:"",stock:""};
  let field="supplement";
  for(const raw of original.split(/\r?\n/)) {
    const line=raw.trim().replace(/^#{1,6}\s+/,"").replace(/\*\*/g,"");
    const marked=line.match(/^[【\[]([^】\]]{1,60})[】\]]\s*[:：]?\s*(.*)$/u);
    const colon=line.match(/^([^：:]{1,28})[：:]\s*(.*)$/u);
    const known=fieldFor((marked?.[1] || colon?.[1] || line).trim());
    if(known && (marked || colon || (line.length<=28 && (known!=="secrets" || /^(?:(?:隐藏|幕后|人物|世界)?(?:设定|秘密|真相)|秘密揭示条件|剧透|secrets?|spoilers?)$/iu.test(line))))) {
      field=known;const rest=marked?.[2] || colon?.[2];if(rest) fields[field]+="\n"+rest;
    } else {
      if(marked || /^#{1,6}\s/u.test(raw.trim())) field="supplement";
      fields[field]+="\n"+raw;
    }
  }
  return Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,v.trim()]));
}
export function localRecordLists(parts) {
  const cast=[], stock=[];
  // Name only an explicitly named person, not any mention of a name in prose.
  if(parts.cast) {
    const nameRx=/(?:^|[\n。！？；;])\s*[-*]?\s*(?:(?:姓名|名字|名称|姓名为)\s*[：:]\s*|(?:你|他|她)(?:名叫|叫作|叫做|叫))([^\s，,。；;：:【】「」]{1,32})(?=[\s，,。；;]|$)/gu;
    const hits=[...parts.cast.matchAll(nameRx)];
    for(let i=0;i<hits.length;i++) {
      const hit=hits[i];
      cast.push({name:hit[1],description:parts.cast.slice(hit.index,hits[i+1]?.index).trim()});
    }
  }
  if(parts.stock) for(const line of parts.stock.split("\n")){
    const m=line.trim().match(/^(?:[-*•]\s*)?([^｜|：:]{1,60})[｜|]\s*([^｜|]+?)(?:[｜|]\s*(\d+))?$/u);
    if(m) stock.push({name:m[1].trim(),owner:m[2].trim(),qty:m[3]||1});
  }
  return {cast,stock};
}
