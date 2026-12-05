import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { join, resolve, extname, sep } from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { builtins, themes } from "../shared/catalog.mjs";
import {
  requireThat,
  cleanText,
  startRun,
  builtinStart,
  publicRun,
} from "./engine.mjs";
import { chat, parsePrompt, prepare, advance, endpoint } from "./director.mjs";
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
];
function template(input) {
  const t = {};
  for (const k of allFields) t[k] = String(input[k] || "").trim();
  cleanText(t.title, 120);
  cleanText(t.opening);
  for (const k of allFields) requireThat(t[k].length <= 60000, "字段过长");
  requireThat(
    themes.some((x) => x.id === input.theme),
    "请选择场景包",
  );
  return {
    ...t,
    theme: input.theme,
    conflicts: Array.isArray(input.conflicts)
      ? input.conflicts.map(String)
      : [],
  };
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
export function makeApp(dir = join(root, "data"), model = chat) {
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
            templates: store.templates(),
            runs: store.runs(),
            config: safeConfig(store.config()),
          };
        else if (post && pathname === "/api/config") {
          const c = mergeConfig(store.config(), b);
          store.setConfig(c);
          result = safeConfig(c);
        } else if (post && pathname === "/api/test") {
          const c = mergeConfig(store.config(), b);
          await model(c, "回复 OK。", "连接测试", false);
          result = { ok: true };
        } else if (post && pathname === "/api/parse") {
          const original = cleanText(b.original, 60000);
          const p = await parsePrompt(store.config(), original);
          result = template({
            ...p,
            original,
            theme: themes.some((t) => t.id === p.theme) ? p.theme : "rail",
          });
        } else if (post && pathname === "/api/templates") {
          const t = template(b);
          const old = store.templates().find((t) => t.id === b.id);
          t.id = old?.id || crypto.randomUUID();
          store.template(t);
          result = t;
        } else if (post && pathname === "/api/runs") {
          const spec = [...builtins, ...store.templates()].find(
            (t) => t.id === b.template,
          );
          requireThat(spec, "找不到设定");
          let r;
          if (spec.builtin) r = builtinStart(spec, b.player);
          else {
            const { cast, items } = await prepare(store.config(), spec);
            r = startRun(spec, cast, items, b.player);
          }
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
  const port = Number(process.env.PORT || 4317);
  makeApp().server.listen(port, "127.0.0.1", () =>
    console.log("幕间已启动：http://127.0.0.1:" + port),
  );
}
