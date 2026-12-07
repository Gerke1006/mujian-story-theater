import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, resolve, extname, sep } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { builtins, themes, dressForGender } from "../shared/catalog.mjs";
import {
  requireThat,
  cleanText,
  avatar,
  startRun,
  initialStock,
  builtinStart,
  publicRun,
} from "./engine.mjs";
import { chat, parsePrompt, prepare, advance, endpoint } from "./director.mjs";
import { sheets, modelSheets, openingBackdrop } from "./setting.mjs";
import { storyTags } from "../shared/tags.mjs";
import { openStore } from "./store.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const allFields = [
  "title",
  "original",
  "world",
  "rules",
  "characters",
  "items",
  "opening",
  "secrets",
  "supplement",
];
const choicesOf=value=>Array.isArray(value)?[...new Set(value.filter(x=>typeof x==="string" && x.trim() && x.length<=120).map(x=>x.trim()))].slice(0,3):[];
function template(input, allowIncomplete = false) {
  const t = {};
  for (const k of allFields) t[k] = k==="original" ? String(input[k] ?? "") : String(input[k] || "").trim();
  if (!allowIncomplete) { cleanText(t.title, 120); cleanText(t.opening); }
  for (const k of allFields) requireThat(t[k].length <= 60000, "字段过长");
  const backdrop = openingBackdrop({ ...t, theme: input.theme });
  return {
    ...t, tags: storyTags(input.tags),openingChoices:choicesOf(input.openingChoices),
    theme: backdrop.theme,
    initialScene: backdrop.scene,
    ...(input.roles !== undefined || input.props !== undefined ? sheets(input) : {}),
    conflicts: Array.isArray(input.conflicts)
      ? input.conflicts.map(String)
      : [],
  };
}
// Keep incomplete input verbatim. Only a fully validated draft can be used to open a new story.
function autosavedTemplate(input) {
  const id = cleanText(input.id, 100);
  requireThat(/^[\w-]+$/.test(id) && !builtins.some(t => t.id === id), "设定编号无效");
  const text = (value, max=60000) => {
    requireThat(value == null || (typeof value === "string" && value.length <= max), "草稿字段过长或格式错误");
    return value ?? "";
  };
  requireThat(Array.isArray(input.roles) && Array.isArray(input.props) && Array.isArray(input.conflicts), "设定清单格式错误");
  const t = { ...Object.fromEntries(allFields.map(k => [k,text(input[k])])),
    id, tags:storyTags(input.tags),openingChoices:choicesOf(input.openingChoices), theme:themes.some(t => t.id === input.theme) ? input.theme : "city",
    pendingImport:input.pendingImport === true, conflicts:input.conflicts.map(c=>text(c)),
    roles:input.roles.map(r=>({id:text(r.id,100),name:text(r.name,80),description:text(r.description),look:avatar(r.look),present:r.present===true})),
    props:input.props.map(p=>({name:text(p.name,100),qty:p.qty,holder:text(p.holder,100),use:text(p.use),properties:text(p.properties),
      worldLink:text(p.worldLink),characterLink:text(p.characterLink),roleIds:Array.isArray(p.roleIds)?p.roleIds.map(id=>text(id,100)):[]})) };
  try {
    requireThat(!t.pendingImport, "待解析 Prompt");
    requireThat(t.title.trim(), "待填写剧本名称");
    requireThat(t.opening.trim(), "待填写公开开场");
    requireThat(!t.conflicts.length, "待核对设定冲突");
    requireThat(t.roles.every(r=>r.name.trim()), "待填写角色姓名");
    requireThat(t.props.every(p=>p.name.trim()), "待填写物品名称");
    const valid = template(t);
    return {...t,theme:valid.theme,initialScene:valid.initialScene,draft:false};
  } catch(e) {
    return {...t,draft:true,draftReason:e.message};
  }
}
async function body(req) {
  const chunks = [];
  let bytes = 0;
  for await (const c of req) {
    bytes += c.length;
    requireThat(bytes <= 1000000, "请求过大");
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString() || "{}");
}
const safeConfig = (c) => ({ base: c.base, model: c.model, hasKey: !!c.key });
function mergeConfig(old, c) {
  const base = cleanText(c.base, 1000);
  endpoint(base);
  const model = cleanText(c.model, 200);
  return {
    base,
    model,
    key:
      c.key === undefined && base === old.base ? old.key : String(c.key || ""),
  };
}
export function makeApp(dir = join(root, "data"), model = chat, {examples = false} = {}) {
  const store = openStore(dir);
  const busy = new Set();
  const server = createServer(async (req, res) => {
    const json = (code, value) => {
      res.writeHead(code, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
      });
      res.end(JSON.stringify(value));
    };
    try {
      const host = req.headers.host || "";
      requireThat(
        /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host),
        "仅接受本机请求",
      );
      const pathname = new URL(req.url, "http://" + host).pathname;
      if (pathname.startsWith("/api/")) {
        const post = req.method === "POST";
        requireThat(post || req.method === "GET", "请求方法无效");
        if (post) {
          requireThat(
            !req.headers.origin || req.headers.origin === "http://" + host,
            "请求来源无效",
          );
          requireThat(
            req.headers["content-type"]?.startsWith("application/json"),
            "需要 JSON 请求",
          );
        }
        const b = post ? await body(req) : {};
        let result;
        if (!post && pathname === "/api/library")
          result = {
            examples: examples ? builtins : [],
            templates: store.templates(),
            personas: store.personas(),
            runs: store.runs(),
            config: safeConfig(store.config()),
          };
        else if (post && pathname === "/api/personas") {
          const id=b.id ? cleanText(b.id,100) : crypto.randomUUID();
          requireThat(!b.id || store.persona(id),"找不到自设方案");
          const description=String(b.description ?? "").trim();
          requireThat(description.length<=4000,"自设说明过长");
          result={id,name:cleanText(b.name,80),description,look:dressForGender(avatar(b.look),b.look?.gender)};
          store.putPersona(result);
        } else if (post && pathname === "/api/personas/delete") {
          store.deletePersona(cleanText(b.id,100)); result={ok:true};
        } else if (post && pathname === "/api/config") {
          const c = mergeConfig(store.config(), b);
          store.setConfig(c);
          result = safeConfig(c);
        } else if (post && pathname === "/api/test") {
          const c = mergeConfig(store.config(), b);
          await model(c, "回复 OK。", "连接测试", false);
          result = { ok: true };
        } else if (post && (pathname === "/api/parse" || pathname === "/api/compose")) {
          const seed=pathname==="/api/compose"?autosavedTemplate(b):undefined;
          if(!seed)cleanText(b.original,60000);
          else requireThat(allFields.some(k=>seed[k].trim()) || seed.roles.length || seed.props.length || seed.tags.length,"先写下一句灵感，或添加一位角色");
          const original = seed?.original ?? b.original;
          const {id,draft,draftReason,conflicts,pendingImport,...authored}=seed || {};
          const p = await parsePrompt(store.config(), original, model,seed?authored:undefined);
          const backdrop=openingBackdrop({...p,theme:themes.some(t=>t.id===p.theme)?p.theme:"city"});
          result={...p,tags:storyTags(p.tags),theme:backdrop.theme,initialScene:backdrop.scene};
        } else if (post && pathname === "/api/structure") {
          const legacy = template(b, true);
          const records = await prepare(store.config(), legacy, model);
          result = modelSheets(records.cast, records.items);
        } else if (post && pathname === "/api/drafts") {
          const t = autosavedTemplate(b);
          store.template(t);
          result = { id:t.id, draft:t.draft, draftReason:t.draftReason };
        } else if (post && pathname === "/api/templates") {
          const t = template(b);
          const old = store.templates().find((t) => t.id === b.id);
          t.id = old?.id || crypto.randomUUID();
          store.template(t);
          result = t;
        } else if (post && pathname === "/api/runs") {
          let spec = [...(examples ? builtins : []), ...store.templates()].find(
            (t) => t.id === b.template,
          );
          requireThat(spec, "找不到设定");
          requireThat(!spec.draft && !spec.conflicts?.length, spec.draftReason || "请先完成设定核对");
          if (!spec.builtin) spec = { ...spec, ...template(spec) };
          const persona=b.personaId ? store.persona(cleanText(b.personaId,100)) : null;
          requireThat(!b.personaId || persona,"这份自设已被删除，请重新选择");
          const player=b.hidePersona ? null : persona?.look ?? b.player;
          let r;
          if (spec.builtin) r = builtinStart(spec, player);
          else {
            const legacy = !spec.roles || spec.characters || spec.items
              ? await prepare(store.config(), spec, model) : { cast: [], items: [] };
            const roles = spec.roles || [];
            const stock = spec.props ? initialStock(spec) : [];
            const cast = [...roles, ...legacy.cast.filter(c => !roles.some(r => r.name === c.name)).map(c => ({...c,look:dressForGender(avatar(c.look),c.look?.gender)}))];
            const items = [...stock, ...legacy.items.filter(i => !stock.some(p => p.name === i.name && p.owner === (i.owner || "玩家")))];
            r = startRun(spec, cast, items, player);
          }
          if(persona) r.persona={name:persona.name,description:persona.description,look:persona.look};
          store.create(r);
          result = publicRun(r);
        } else {
          const match = pathname.match(
            /^\/api\/runs\/([\w-]+)(?:\/(turn|saves|restore))?$/,
          );
          requireThat(match, "接口不存在");
          const [, id, op] = match;
          const r = store.current(id);
          if (!post && !op) result = publicRun(r);
          else if (!post && op === "saves") result = store.saves(id);
          else {
            requireThat(
              post && r.version === b.version,
              "进度已更新，请重新打开这局故事",
            );
            if (op === "saves") {
              store.save(r, cleanText(b.name, 100));
              result = store.saves(id);
            } else if (op === "restore")
              result = publicRun(store.restore(id, b.save, b.version));
            else if (op === "turn") {
              requireThat(!busy.has(id), "本轮正在生成，请稍候");
              busy.add(id);
              try {
                const next = await advance(
                  store.config(),
                  r,
                  cleanText(b.input, 5000),
                  model,
                );
                result = publicRun(store.replace(id, r.version, next));
              } finally {
                busy.delete(id);
              }
            } else throw Error("接口不存在");
          }
        }
        json(200, result);
        return;
      }
      requireThat(
        req.method === "GET" || req.method === "HEAD",
        "请求方法无效",
      );
      const dist = resolve(root, "dist");
      const target = resolve(
        dist,
        "." + decodeURIComponent(pathname === "/" ? "/index.html" : pathname),
      );
      requireThat(target.startsWith(dist + sep), "路径无效");
      const content = await readFile(target);
      res.writeHead(200, {
        "content-type":
          {
            ".html": "text/html; charset=utf-8",
            ".js": "text/javascript",
            ".css": "text/css",
            ".webp": "image/webp",
            ".png": "image/png",
            ".svg": "image/svg+xml",
          }[extname(target)] || "application/octet-stream",
        "x-content-type-options": "nosniff",
      });
      res.end(req.method === "HEAD" ? undefined : content);
    } catch (e) {
      json(e.code === "ENOENT" ? 404 : 400, {
        error: e.code === "ENOENT" ? "未找到资源" : e.message,
      });
    }
  });
  return { server, store };
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(resolve(process.argv[1])).href
) {
  await stat(join(root, "dist/index.html"));
  const empty = process.argv.includes("--empty-preview");
  const port = Number(process.env.PORT || (empty ? 4321 : 4317));
  const directory = empty ? join(root,"data","empty-preview") : join(root,"data");
  makeApp(directory,chat,{examples:!empty && process.argv.includes("--examples")}).server.listen(port, "127.0.0.1", () =>
    console.log("格致工坊已启动：http://127.0.0.1:" + port),
  );
}
