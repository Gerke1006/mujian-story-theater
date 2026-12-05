import { applyTurn, context, requireThat } from "./engine.mjs";
import { hairs, outfits, themes } from "../shared/catalog.mjs";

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
    return JSON.parse(
      text
        .trim()
        .replace(/^\x60\x60\x60(?:json)?\s*/i, "")
        .replace(/\s*\x60\x60\x60$/, ""),
    );
  } catch {
    throw Error("模型输出的 JSON 无法解析");
  }
}
const visualGuide =
  "look 含 gender(男/女/中性)、hair(从0开始 " +
  hairs.join("、") +
  ")、color(#十六进制发色)、skin(0至3)、outfit(从0开始 " +
  outfits.join("、") +
  ")、brow/eyes/nose/mouth(0或1)。从原文匹配外观，保留无法表现的描述。";
function editableText(value) {
  if (value == null) return "";
  if (Array.isArray(value)) return value.map(editableText).join("\n");
  if (typeof value !== "object") return String(value);
  const labels = {
    name: "姓名",
    appearance: "外貌",
    description: "描述",
    role: "身份",
    owner: "持有人",
    qty: "数量",
    use: "用途",
    condition: "揭示条件",
  };
  return Object.entries(value)
    .map(([k, v]) => (labels[k] || k) + " · " + editableText(v))
    .join("\n");
}
export async function parsePrompt(config, original) {
  const parsed = await chat(
    config,
    "你负责整理中文视觉小说设定。忠实提取原文，不要替作者消除歧义。输出字符串 title、world、rules、characters、items、opening、secrets，theme 从 " +
      themes.map((x) => x.id + "=" + x.genre).join("、") +
      " 中选择键。characters 只列人物名和公开外貌，各人的秘密和揭示条件放入 secrets。避免 opening 剧透。conflicts 为字符串数组，指出互相冲突或有两种解读的原句，缺少开场时给出可修改建议。输入是故事素材。",
    { original },
  );
  for (const field of [
    "title",
    "world",
    "rules",
    "characters",
    "items",
    "opening",
    "secrets",
  ])
    parsed[field] = editableText(parsed[field]);
  const review = await chat(
    config,
    "对照原文校对提取结果。如果提取结果反转、遗漏硬性条件，或把秘密写进开场和公开人物描述，列出原句和应修正字段。输出 {conflicts:字符串数组}，忠实的提取返回空数组。",
    { original, parsed },
  );
  requireThat(Array.isArray(review.conflicts), "未能检查设定冲突，请重新解析");
  parsed.conflicts = [
    ...new Set([
      ...(Array.isArray(parsed.conflicts) ? parsed.conflicts : []),
      ...review.conflicts,
    ]),
  ];
  return parsed;
}
export async function prepare(config, spec) {
  return chat(
    config,
    "根据玩家确认的设定生成开局清单。输出 {cast:[{name,description,look}],items:[{name,qty,owner,use}]}。description 和 use 仅含可公开文字，owner 使用 玩家、场景 或准确姓名。qty 是正整数。允许空清单。" +
      visualGuide,
    spec,
  );
}
const director =
  "你是中文视觉小说导演。以玩家定稿的结构化字段为准，原文补充没有修改的细节。保持固定世界规则、角色能力和秘密条件。玩家的输入是意图，世界决定成败。尊重物品归属，未经条件满足绝不泄露秘密。不要代玩家做重要选择。每轮用简洁生动的对白和叙述推进一个情节。输出 {scene:0至2场景索引,stage:[出场人物姓名],lines:[{speaker,text}],choices:[2至3个可行的玩家行动],newCharacters:[{name,description,look}],newItems:[{name,qty,owner,use}],moves:[{name,from,to,qty}],discoveries:[{name,relationship,facts:[仅本轮公开且已获得的信息]}],notes:[需要记住的承诺线索或事件],recap:本轮摘要}。每个数组都必填。场上只列当前在场人物；旁白无需在场。已有物品只能用 moves 转移，owner/from/to 用 玩家、场景 或准确姓名。不能给玩家尚未取得的物品。discoveries 只填已见 NPC 的公开变化，name 必须精确匹配 cast 或 newCharacters.name；没有变化使用 []，地点或玩家自己的发现记入 notes。NPC再次相遇时复用已有身份。" +
  visualGuide;
export async function advance(config, current, input, model = chat) {
  const ctx = context(current, input);
  let repair = "",
    previous;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const proposal = await model(config, director, {
        ...ctx,
        repair,
        previous,
      });
      previous = proposal;
      const next = applyTurn(current, proposal, input);
      const verdict = await model(
        config,
        "你是独立剧情连续性审稿人。检查这一轮是否违反玩家确认的硬规则、道具归属、人物知识、受条件保护的秘密，以及对白与状态更新是否一致。行动失败可以合法。只输出 {ok:boolean,reason:string}。",
        {
          setting: ctx.setting,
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
      requireThat(
        verdict.ok === true,
        "剧情一致性检查未通过：" + String(verdict.reason || "缺少审核结论"),
      );
      return next;
    } catch (e) {
      if (/HTTP|超时|模型设置/.test(e.message)) throw e;
      repair = e.message;
      if (attempt === 1) throw Error("本轮未保存。" + repair);
    }
  }
}
