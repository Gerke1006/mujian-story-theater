import { themes, defaultAvatar, faceOptions, expressions, poses, outfits, dressForGender, resolveHair, sceneName } from "../shared/catalog.mjs";
import { generatedPortrait } from "./wardrobe.mjs";
export function requireThat(ok, message) {
  if (!ok) throw Error(message);
}
export function cleanText(value, limit = 30000) {
  requireThat(
    typeof value === "string" &&
      value.trim().length > 0 &&
      value.length <= limit,
    "文字为空或超过长度限制",
  );
  return value.trim();
}
export function avatar(input = {}) {
  input ??= {};
  const result = { ...defaultAvatar };
  result.hair = resolveHair(input.hair, input.gender);
  for (const [key, max] of Object.entries({
    skin: 3,
    outfit: outfits.length-1,
    ...Object.fromEntries(Object.entries(faceOptions).map(([key, choices]) => [key, choices.length - 1])),
  })) {
    if (Number.isInteger(input[key]) && input[key] >= 0 && input[key] <= max)
      result[key] = input[key];
  }
  if (/^#[0-9a-f]{6}$/i.test(input.color || "")) result.color = input.color;
  if (/^#[0-9a-f]{6}$/i.test(input.eyeColor || "")) result.eyeColor = input.eyeColor.toLowerCase();
  if (input.gender === "女" || input.gender === "女性") result.gender = "女";
  return result;
}
export function publicRun(r) {
  const { spec, notes, summaries, ...visible } = r;
  return {
    ...visible,
    history: r.history.map(({ recap, ...entry }) => entry),
    characters: r.characters.filter((c) => c.met),
    items: r.items.filter((i) => i.owner === "玩家"),
    rule: spec.rules,
  };
}
export function initialStock(spec) {
  const names = new Map(spec.roles.map(r => [r.id, r.name]));
  return spec.props.map(p => ({
    name: p.name, owner: names.get(p.holder) || p.holder, qty: p.qty,
    use: p.use, properties: p.properties, worldLink: p.worldLink, characterLink: p.characterLink || "",
    relatedCharacters: p.roleIds.map(id => names.get(id)),
  }));
}
export function startRun(spec, cast, items, player) {
  const theme = themes.find((t) => t.id === spec.theme) || themes[0];
  const characters = cast.map((c) => ({
    name: cleanText(c.name, 80),
    description: String(c.description || ""),
    look: avatar(c.look),
    met: c.present === true,
    relationship: "初识",
    facts: [],
  }));
  requireThat(
    new Set(characters.map((c) => c.name)).size === characters.length &&
      characters.every((c) => !["旁白", "玩家", "场景"].includes(c.name)),
    "人物姓名重复或为保留名称",
  );
  const stock = items.map((i) => ({
    name: cleanText(i.name, 100),
    owner: i.owner || "玩家",
    qty: i.qty,
    use: String(i.use || ""),
    ...(i.properties ? { properties: i.properties } : {}),
  }));
  requireThat(
    stock.every(
      (i) =>
        Number.isSafeInteger(i.qty) &&
        i.qty > 0 &&
        ["玩家", "场景", ...characters.map((c) => c.name)].includes(i.owner),
    ),
    "初始物品数量或归属无效",
  );
  requireThat(
    new Set(stock.map((i) => JSON.stringify([i.owner, i.name]))).size ===
      stock.length,
    "初始物品重复",
  );
  return {
    id: crypto.randomUUID(),
    spec: structuredClone(spec),
    title: spec.title,
    theme: theme.id,
    player: player ? avatar(player) : null,
    characters,
    items: stock,
    scene: spec.initialScene ?? 0,
    notes: [],
    summaries: [],
    turn: 0,
    version: 0,
    history: [
      {
        input: "",
        lines: [{ speaker: "旁白", text: spec.opening }],
        stage: characters.filter(c => c.met).map(c => c.name),
        theme: theme.id,
        scene: spec.initialScene ?? 0,
        choices: spec.openingChoices?.length>=2 ? [...spec.openingChoices] : ["观察四周", "寻找可以交谈的人"],
        recap: spec.opening,
      },
    ],
  };
}
export function builtinStart(spec, player) {
  const t = themes.find((x) => x.id === spec.id);
  const r = startRun(
    spec,
    [
      {
        name: t.npc,
        description: t.look,
        look: spec.roles[0].look,
      },
    ],
    [{ name: t.item, qty: 1, use: t.use }],
    player,
  );
  const introductions = {
    rail: "先别出声。听清楚，这是第几次报站？",
    school: "你看邮戳，日期是今天。可收信人要明年才会来。",
    city: "你回来了。这串钥匙，昨晚就是你留在柜台上的。",
    river: "船只等一炷香。你得先弄清楚，该让谁上船。",
    fantasy: "当票上写的是记忆。你愿意听我把报酬说完吗？",
    future: "我断了它的外接电源。你听，交班铃还在响。",
  };
  r.characters[0].met = true;
  r.history[0].stage = [t.npc];
  const moods = { rail: "担忧", school: "惊讶", city: "平静", river: "坚定", fantasy: "微笑", future: "担忧" };
  const gestures = { rail: "摊手", school: "指向", city: "招手", river: "抱臂", fantasy: "摊手", future: "后撤" };
  r.history[0].lines.push({ speaker: t.npc, text: introductions[t.id], expression: moods[t.id], pose: gestures[t.id] });
  r.history[0].choices = ["和" + t.npc + "交谈", "观察" + t.scenes[0]];
  return r;
}
function snippets(value) {
  const text = String(value).toLowerCase();
  const tokens = new Set(text.match(/[a-z0-9]+/g) || []);
  for (let i = 0; i < text.length - 1; i++) tokens.add(text.slice(i, i + 2));
  return tokens;
}
export function context(r, input) {
  const latest = r.history.at(-1);
  const query = snippets(
    [
      input,
      ...latest.stage,
      sceneName(r.theme, r.scene),
      ...r.items.filter((i) => i.owner === "玩家").map((i) => i.name),
    ].join(" "),
  );
  const rank = (entries, count) =>
    entries
      .map((note, index) => ({
        note,
        index,
        score: [...snippets(note)].reduce(
          (n, v) => n + Number(query.has(v)),
          0,
        ),
      }))
      .sort((a, b) => b.score - a.score || b.index - a.index)
      .slice(0, count)
      .map((x) => x.note);
  // Keep the latest exchange verbatim. Fit earlier exchanges into a character budget,
  // using their saved summaries when lengthy turns would dominate the prompt.
  let remaining = 6000;
  const recent = r.history.slice(-5).reverse().map((h, i) => {
    const exchange = {
      input: h.input, theme: h.theme ?? r.theme, scene: h.scene, stage: h.stage,
      lines: h.lines.map(({ speaker, text }) => ({ speaker, text })),
      ...(i === 0 ? { choices: h.choices } : {}),
    };
    const size = JSON.stringify(exchange).length;
    if (i && size > remaining && h.recap) {
      remaining -= h.recap.length;
      return { theme: h.theme ?? r.theme, scene: h.scene, stage: h.stage, recap: h.recap };
    }
    remaining -= size;
    return exchange;
  }).reverse();
  const { id, builtin, conflicts, roles, props, ...setting } = r.spec;
  if (roles && props) setting.initialItems = initialStock(r.spec);
  return {
    setting,
    sceneOptions: Object.fromEntries(themes.map(t => [t.id, t.scenes])),
    ...(r.persona ? {playerPersona:{name:r.persona.name,description:r.persona.description}} : {}),
    sceneTheme: r.theme,
    scene: r.scene,
    sceneName: sceneName(r.theme, r.scene),
    cast: r.characters,
    stock: r.items,
    playerAvatar: r.player,
    chapters: [...rank(r.summaries.slice(0, -4), 4), ...r.summaries.slice(-4)],
    memories: rank(r.notes, 10),
    recent,
    intent: input,
  };
}
export function applyTurn(current, proposal, input) {
  const r = structuredClone(current),
    p = { newCharacters: [], newItems: [], moves: [], discoveries: [], notes: [], ...proposal };
  requireThat(
    p && Number.isInteger(p.scene) && p.scene >= 0,
    "场景编号无效",
  );
  // 场景上限按所选题材的真实场景列表定，不再写死 0–2，越界仍会被拒绝。
  if (p.sceneTheme !== undefined) {
    requireThat(themes.some(t => t.id === p.sceneTheme), "场景素材引用无效");
  }
  const sceneTheme = themes.find(t => t.id === (p.sceneTheme ?? r.theme)) || themes[0];
  requireThat(p.scene <= sceneTheme.scenes.length - 1, "场景编号无效");
  for (const f of [
    "lines",
    "stage",
    "choices",
    "moves",
    "discoveries",
    "newCharacters",
    "newItems",
    "notes",
  ])
    requireThat(Array.isArray(p[f]), "缺少数组 " + f);
  requireThat(
    p.lines.length > 0 &&
      p.lines.length <= 16 &&
      p.choices.length >= 2 &&
      p.choices.length <= 3,
    "需要 1–16 句对白和 2–3 个行动建议",
  );
  const names = new Set(r.characters.map((c) => c.name));
  for (const c of p.newCharacters) {
    const name = cleanText(c.name, 80);
    requireThat(
      !names.has(name) && !["旁白", "场景", "玩家"].includes(name),
      "新人物名称重复",
    );
    names.add(name);
    const description = cleanText(c.description, 500);
    const look = generatedPortrait(c.look, description, sceneTheme.id, r.characters.length);
    r.characters.push({
      name,
      description,
      look: dressForGender(avatar(look), look.gender),
      met: false,
      relationship: "初识",
      facts: [],
    });
  }
  requireThat(
    p.stage.length <= 4 &&
      p.stage.every((n) => names.has(n)) &&
      new Set(p.stage).size === p.stage.length,
    "出场人物引用无效",
  );
  for (const name of p.stage)
    r.characters.find((c) => c.name === name).met = true;
  const onStage = new Set(p.stage);
  if (r.player) onStage.add("玩家");
  const lines = p.lines.map((l) => {
    requireThat(
      l.speaker === "旁白" ||
        p.stage.includes(l.speaker) ||
        l.speaker === "玩家",
      "说话人未在场",
    );
    const line = { speaker: l.speaker, text: cleanText(l.text, 2500) };
    if (l.speaker !== "旁白") {
      line.expression = expressions.includes(l.expression) ? l.expression : "平静";
      if (poses.includes(l.pose)) line.pose = l.pose;
    }
    if (Array.isArray(l.acting)) {
      const acting = new Map();
      for (const cue of l.acting) {
        if (!onStage.has(cue?.name)) continue;
        const entry = { name: cue.name };
        if (expressions.includes(cue.expression)) entry.expression = cue.expression;
        if (poses.includes(cue.pose)) entry.pose = cue.pose;
        if (entry.expression || entry.pose) acting.set(entry.name, { ...acting.get(entry.name), ...entry });
      }
      if (acting.size) line.acting = [...acting.values()];
    }
    return line;
  });
  const owner = (n) => names.has(n) || n === "玩家" || n === "场景";
  for (const i of p.newItems) {
    requireThat(
      !r.items.some((v) => v.name === i.name) &&
        owner(i.owner) &&
        Number.isSafeInteger(i.qty) &&
        i.qty > 0,
      "新物品名称、数量或归属无效",
    );
    r.items.push({
      name: cleanText(i.name, 100),
      owner: i.owner,
      qty: i.qty,
      use: cleanText(i.use, 500),
    });
  }
  for (const m of p.moves) {
    const from = r.items.find((i) => i.name === m.name && i.owner === m.from);
    requireThat(
      from &&
        owner(m.to) &&
        m.from !== m.to &&
        Number.isSafeInteger(m.qty) &&
        m.qty > 0 &&
        from.qty >= m.qty,
      "物品流转失败：请核对持有人和数量",
    );
    from.qty -= m.qty;
    const dest = r.items.find((i) => i.name === m.name && i.owner === m.to);
    if (dest) dest.qty += m.qty;
    else r.items.push({ ...from, owner: m.to, qty: m.qty });
  }
  r.items = r.items.filter((i) => i.qty > 0);
  for (const d of p.discoveries) {
    const c = r.characters.find((c) => c.name === d.name);
    requireThat(
      c?.met,
      "discoveries.name 必须是已见人物的精确姓名，不可写玩家、地点或物品。收到 " +
        String(d.name),
    );
    for (const fact of d.facts || []) {
      const f = cleanText(fact, 500);
      if (!c.facts.includes(f)) c.facts.push(f);
    }
    if (d.relationship) c.relationship = cleanText(d.relationship, 200);
  }
  const recap = cleanText(p.recap, 600);
  if (p.sceneTheme !== undefined) {
    requireThat(themes.some(t => t.id === p.sceneTheme), "场景素材引用无效");
    if (p.sceneTheme !== r.theme) {
      for (const entry of r.history) entry.theme ??= r.theme;
      r.theme = p.sceneTheme;
    }
  }
  r.scene = p.scene;
  r.notes.push(...p.notes.map((n) => cleanText(n, 500)));
  r.history.push({
    input,
    scene: r.scene,
    stage: p.stage,
    theme: r.theme,
    lines,
    choices: p.choices.map((x) => cleanText(x, 200)),
    recap,
  });
  r.turn++;
  r.version++;
  if (r.turn % 5 === 0)
    r.summaries.push(
      r.history
        .slice(-5)
        .map((h) => h.recap)
        .join(" "),
    );
  return r;
}
