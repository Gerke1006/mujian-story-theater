import { useState } from "react";
import {
  themes,
  defaultAvatar,
  hairs,
  outfits,
  bg,
} from "../shared/catalog.mjs";
import { api, type Avatar, type Config, type Spec } from "./types";
import { I, Modal } from "./ui";
import { Portrait } from "./Portrait";

export function Settings({
  config,
  close,
  changed,
}: {
  config: Config;
  close: () => void;
  changed: () => Promise<void>;
}) {
  const [base, B] = useState(config.base),
    [model, M] = useState(config.model),
    [key, K] = useState<string>(),
    [status, S] = useState(""),
    [busy, W] = useState(false);
  async function submit(test: boolean) {
    W(true);
    S("");
    try {
      await api(test ? "test" : "config", { base, model, key });
      if (test) S("连接成功，模型已响应。");
      else {
        await changed();
        close();
      }
    } catch (e) {
      S((e as Error).message);
    } finally {
      W(false);
    }
  }
  return (
    <Modal title="模型设置" close={close}>
      <p className="hint">连接兼容 OpenAI 的文本模型。剧情将发送到下方端点。</p>
      <label>
        Base URL
        <input
          placeholder="https://api.example.com/v1"
          value={base}
          onChange={(e) => B(e.target.value)}
        />
      </label>
      <label>
        模型名
        <input
          placeholder="输入服务商提供的模型标识"
          value={model}
          onChange={(e) => M(e.target.value)}
        />
      </label>
      <label>
        API 密钥
        <input
          type="password"
          autoComplete="off"
          placeholder={
            config.hasKey && base === config.base
              ? "已保存，留空沿用"
              : "本地模型可留空"
          }
          value={key ?? ""}
          onChange={(e) => K(e.target.value)}
        />
      </label>
      {base && (
        <p className="endpoint">
          发送至 {base.replace(/\/+$/, "")}/chat/completions
        </p>
      )}
      {status && (
        <p role="status" className="notice">
          {status}
        </p>
      )}
      <div className="actions">
        <button disabled={busy || !base || !model} onClick={() => submit(true)}>
          测试连接
        </button>
        <button
          className="primary"
          disabled={busy || !base || !model}
          onClick={() => submit(false)}
        >
          {busy ? "连接中…" : "保存设置"}
        </button>
      </div>
    </Modal>
  );
}
const blank: Spec = {
  title: "",
  theme: "rail",
  original: "",
  world: "",
  rules: "",
  characters: "",
  items: "",
  opening: "",
  secrets: "",
  conflicts: [],
};
export function Editor({
  initial,
  mode,
  close,
  save,
  settings,
}: {
  initial?: Spec;
  mode: "import" | "edit";
  close: () => void;
  save: (s: Spec) => void;
  settings: () => void;
}) {
  const [s, U] = useState<Spec>(
      initial
        ? {
            ...initial,
            builtin: false,
            id: initial.builtin ? undefined : initial.id,
          }
        : { ...blank },
    ),
    [step, T] = useState(mode),
    [err, E] = useState(""),
    [busy, W] = useState(false);
  const field = (key: keyof Spec, title: string, rows = 2) => (
    <label key={key}>
      {title}
      <textarea
        rows={rows}
        value={String(s[key] ?? "")}
        onChange={(e) => U({ ...s, [key]: e.target.value })}
      />
    </label>
  );
  async function parse() {
    W(true);
    E("");
    try {
      U(await api<Spec>("parse", { original: s.original }));
      T("edit");
    } catch (e) {
      E((e as Error).message);
    } finally {
      W(false);
    }
  }
  async function persist() {
    W(true);
    E("");
    try {
      save(await api<Spec>("templates", s));
    } catch (e) {
      E((e as Error).message);
    } finally {
      W(false);
    }
  }
  return (
    <Modal
      title={
        step === "import" ? "导入 Prompt" : initial ? "编辑设定" : "编写设定"
      }
      close={close}
      wide
    >
      {step === "import" ? (
        <>
          {field("original", "粘贴完整设定 Prompt", 10)}
          <p className="hint">解析后可对照原文修改世界规则、人物与开场。</p>
        </>
      ) : (
        <>
          <div className="columns">
            <label>
              剧本名称
              <input
                value={s.title}
                onChange={(e) => U({ ...s, title: e.target.value })}
              />
            </label>
            <label>
              场景素材包
              <select
                value={s.theme}
                onChange={(e) => U({ ...s, theme: e.target.value })}
              >
                {themes.map((t) => (
                  <option value={t.id} key={t.id}>
                    {t.genre}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {s.original && (
            <details>
              <summary>对照原始 Prompt（可能含剧透）</summary>
              <pre>{s.original}</pre>
            </details>
          )}
          {s.conflicts.length > 0 && (
            <details>
              <summary>待确认的设定冲突 · {s.conflicts.length}</summary>
              {s.conflicts.map((c, i) => (
                <p key={i}>{c}</p>
              ))}
              <button onClick={() => U({ ...s, conflicts: [] })}>
                已修正并确认
              </button>
            </details>
          )}
          {field("world", "世界观")}
          {field("rules", "世界规则与能力边界")}
          {field("characters", "角色设定")}
          {field("items", "初始物品与持有人")}
          {field("opening", "公开开场")}
          <details>
            <summary>隐藏设定与秘密揭示条件</summary>
            {field("secrets", "仅导演可见")}
          </details>
        </>
      )}
      {err && (
        <div className="notice" role="alert">
          {err} <button onClick={settings}>模型设置</button>
        </div>
      )}
      <div className="actions">
        <button onClick={close}>取消</button>
        {step === "import" ? (
          <button
            className="primary"
            disabled={busy || !s.original.trim()}
            onClick={parse}
          >
            {busy ? "正在解析…" : "解析并预览"}
          </button>
        ) : (
          <button
            className="primary"
            disabled={
              busy ||
              !s.title.trim() ||
              !s.opening.trim() ||
              s.conflicts.length > 0
            }
            onClick={persist}
          >
            保存设定
          </button>
        )}
      </div>
    </Modal>
  );
}
export function Setup({
  spec,
  close,
  start,
  edit,
  settings,
}: {
  spec: Spec;
  close: () => void;
  start: (a: Avatar | null) => Promise<void>;
  edit: () => void;
  settings: () => void;
}) {
  const [a, A] = useState({ ...defaultAvatar }),
    [on, O] = useState(false),
    [busy, W] = useState(false),
    [err, E] = useState("");
  const select = (key: keyof Avatar, name: string, opts: string[]) => (
    <label key={key}>
      {name}
      <select
        value={key === "gender" ? a.gender : a[key]}
        onChange={(e) =>
          A({
            ...a,
            [key]: key === "gender" ? e.target.value : Number(e.target.value),
          })
        }
      >
        {opts.map((o, i) => (
          <option key={o} value={key === "gender" ? o : i}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <Modal title={spec.title} close={close} wide>
      <div
        className="setup-banner"
        style={{ backgroundImage: "url(" + bg(spec.theme) + ")" }}
      />
      <p className="lead">{spec.opening}</p>
      <button className="text-btn" onClick={edit}>
        <I n="pen" />
        {spec.builtin ? "编辑设定副本" : "编辑设定"}
      </button>
      <label className="check">
        <input
          type="checkbox"
          checked={on}
          onChange={(e) => O(e.target.checked)}
        />
        让我的角色出镜
      </label>
      {on && (
        <div className="diy">
          <div className="portrait-pad">
            <Portrait look={a} />
          </div>
          <div className="fields">
            {select("gender", "性别", ["中性", "女", "男"])}
            {select("skin", "肤色", ["瓷白", "暖杏", "小麦", "深棕"])}
            {select("hair", "发型", hairs)}
            <label>
              发色
              <input
                type="color"
                value={a.color}
                onChange={(e) => A({ ...a, color: e.target.value })}
              />
            </label>
            {select("outfit", "服装", outfits)}
            {select("brow", "眉形", ["平眉", "挑眉"])}
            {select("eyes", "眼形", ["柔和", "细长"])}
            {select("nose", "鼻形", ["小巧", "挺直"])}
            {select("mouth", "嘴形", ["自然", "微笑"])}
          </div>
        </div>
      )}
      {err && (
        <p className="notice">
          {err} <button onClick={settings}>模型设置</button>
        </p>
      )}
      <div className="actions">
        <button onClick={close}>返回</button>
        <button
          className="primary"
          disabled={busy}
          onClick={async () => {
            W(true);
            try {
              await start(on ? a : null);
            } catch (e) {
              E((e as Error).message);
            } finally {
              W(false);
            }
          }}
        >
          <I n="play" />
          {busy ? "正在开场…" : "开始这一局"}
        </button>
      </div>
    </Modal>
  );
}
