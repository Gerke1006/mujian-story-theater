import { useState } from "react";
import {
  defaultAvatar,
  bg,
} from "../shared/catalog.mjs";
import { api, type Avatar, type Config, type Spec } from "./types";
import { I, Modal } from "./ui";
import { Tags } from "./Tags";
import { AvatarEditor } from "./AvatarEditor";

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
    <Modal title="模型设置" close={close} cover="props">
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
  return (
    <Modal title={spec.title} close={close} wide>
      <div
        className="setup-banner"
        style={{ backgroundImage: "url(" + bg(spec.theme, spec.initialScene) + ")" }}
      />
      <Tags items={spec.tags}/>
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
        让我的自设出场
      </label>
      {on && <AvatarEditor look={a} change={A} />}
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
