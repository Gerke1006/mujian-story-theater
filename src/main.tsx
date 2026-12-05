import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { themes, builtins, bg } from "../shared/catalog.mjs";
import {
  api,
  date,
  type Avatar,
  type Library,
  type Run,
  type Spec,
} from "./types";
import { I } from "./ui";
import { Editor, Settings, Setup } from "./Forms";
import { Stage } from "./Stage";
import "./style.css";

function App() {
  const [lib, L] = useState<Library>({
      runs: [],
      templates: [],
      config: { base: "", model: "", hasKey: false },
    }),
    [tab, T] = useState("剧本书架"),
    [featured, F] = useState(0),
    [filter, G] = useState("全部"),
    [editor, E] = useState<"import" | "edit" | null>(null),
    [editing, X] = useState<Spec>(),
    [settings, S] = useState(false),
    [setup, P] = useState<Spec | null>(null),
    [run, R] = useState<Run | null>(null),
    [err, Q] = useState("");
  const refresh = async () => {
    const l = await api<Library>("library");
    L(l);
  };
  useEffect(() => {
    refresh().catch((e) => Q(e.message));
  }, []);
  async function resume(id: string) {
    try {
      R(await api<Run>("runs/" + id));
      Q("");
    } catch (e) {
      Q((e as Error).message);
    }
  }
  function go(t: string) {
    R(null);
    T(t);
    refresh().catch((e) => Q(e.message));
  }
  function openEditor(mode: "import" | "edit", s?: Spec) {
    X(s);
    E(mode);
    P(null);
  }
  async function start(a: Avatar | null) {
    const r = await api<Run>("runs", { template: setup?.id, player: a });
    R(r);
    P(null);
    await refresh();
  }
  const t = themes[featured];
  const carousel = (shift: number) =>
    F((featured + shift + themes.length) % themes.length);
  return (
    <>
      <header>
        <div className="head-wrap">
          <button
            className="brand"
            onClick={() => go("剧本书架")}
            aria-label="幕间首页"
          >
            <span className="logo">
              <b />
              <b />
              <b />
            </span>
            幕间
          </button>
          <span className="brand-sub">AI 剧情剧场</span>
          <nav>
            {["剧本书架", "我的故事", "我的设定"].map((n, i) => (
              <button
                key={n}
                className={!run && tab === n ? "active" : ""}
                onClick={() => go(n)}
              >
                <I n={["book", "history", "stack"][i]} />
                {n}
              </button>
            ))}
          </nav>
          <button className="settings" onClick={() => S(true)}>
            <i className={lib.config.model ? "online" : ""} />
            <I n="settings" />
            模型设置
          </button>
        </div>
      </header>
      {err && (
        <p className="notice global" role="alert">
          {err}
          <button onClick={() => Q("")}>关闭</button>
        </p>
      )}
      {run ? (
        <Stage
          key={run.id}
          run={run}
          update={R}
          exit={() => go("我的故事")}
          settings={() => S(true)}
        />
      ) : (
        <main className="library">
          {tab === "剧本书架" ? (
            <>
              <div className="page-intro">
                <div className="page-heading">
                  <span className="accent-bar" />
                  <h1>剧本书架</h1>
                </div>
                <div className="create-tools">
                  <button onClick={() => openEditor("import")}>
                    <I n="upload" />
                    导入 Prompt
                  </button>
                  <button className="ink" onClick={() => openEditor("edit")}>
                    <I n="pen" />
                    自己写设定
                  </button>
                </div>
              </div>
              <section className="hero" aria-label="精选剧本">
                <img className="hero-art" src={bg(t.id)} alt={t.scenes[0]} />
                <div className="hero-shade" />
                <div className="hero-info">
                  <span className="feature-tag">
                    <I n="ticket" size={15} /> 本期放映
                  </span>
                  <div className="hero-meta">
                    {t.genre}
                    <span />
                    原创剧本
                  </div>
                  <h2>{t.title}</h2>
                  <p>{t.opening}</p>
                  <button
                    className="hero-play"
                    onClick={() => P(builtins[featured])}
                  >
                    <I n="play" size={16} />
                    进入剧本
                  </button>
                </div>
                <div className="hero-controls">
                  <span>
                    {String(featured + 1).padStart(2, "0")} <small>/ 06</small>
                  </span>
                  <button aria-label="上一部剧本" onClick={() => carousel(-1)}>
                    <I n="left" size={16} />
                  </button>
                  <button aria-label="下一部剧本" onClick={() => carousel(1)}>
                    <I n="right" size={16} />
                  </button>
                </div>
              </section>
              {lib.runs.length > 0 && (
                <button
                  className="continue"
                  onClick={() => resume(lib.runs[0].id)}
                >
                  <I n="history" />
                  <strong>继续故事</strong>
                  <span>
                    {lib.runs[0].title} · 第 {lib.runs[0].turn} 轮
                  </span>
                  <I n="arrow" />
                </button>
              )}
              <div className="section-head">
                <div>
                  <I n="film" size={23} />
                  <h2>探索剧本</h2>
                  <small>{themes.length} 部</small>
                </div>
                <select
                  aria-label="题材筛选"
                  value={filter}
                  onChange={(e) => G(e.target.value)}
                >
                  {["全部", ...themes.map((t) => t.genre)].map((g) => (
                    <option value={g} key={g}>
                      {g === "全部" ? "全部题材" : g}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid">
                {themes
                  .filter((v) => filter === "全部" || v.genre === filter)
                  .map((v) => (
                    <button
                      className="world-card"
                      key={v.id}
                      onClick={() => P(builtins.find((s) => s.id === v.id)!)}
                    >
                      <div className="cover">
                        <img src={bg(v.id, v.id === "rail" ? 1 : 0)} alt="" />
                        <span>{v.genre}</span>
                      </div>
                      <div className="card-body">
                        <div>
                          <h3>{v.title}</h3>
                          <I n="right" size={16} />
                        </div>
                        <p>{v.opening}</p>
                      </div>
                    </button>
                  ))}
              </div>
            </>
          ) : (
            <>
              <div className="page-intro">
                <div className="page-heading">
                  <span className="accent-bar" />
                  <h1>{tab}</h1>
                </div>
                {tab === "我的设定" && (
                  <button className="ink" onClick={() => openEditor("edit")}>
                    <I n="plus" />
                    新建设定
                  </button>
                )}
              </div>
              {tab === "我的故事" ? (
                lib.runs.length ? (
                  <div className="grid">
                    {lib.runs.map((r) => (
                      <button
                        key={r.id}
                        className="world-card"
                        onClick={() => resume(r.id)}
                      >
                        <div className="cover">
                          <img src={bg(r.theme)} alt="" />
                        </div>
                        <div className="card-body">
                          <h3>{r.title}</h3>
                          <p>
                            第 {r.turn} 轮 · {date(r.updated)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <Empty
                    icon="history"
                    title="还没有进行中的故事"
                    action="选择剧本"
                    click={() => go("剧本书架")}
                  />
                )
              ) : lib.templates.length ? (
                <div className="grid">
                  {lib.templates.map((s) => (
                    <article key={s.id} className="world-card">
                      <div className="cover">
                        <img src={bg(s.theme)} alt="" />
                      </div>
                      <div className="card-body">
                        <h3>{s.title}</h3>
                        <p>{s.opening}</p>
                        <div className="actions">
                          <button onClick={() => openEditor("edit", s)}>
                            编辑
                          </button>
                          <button className="primary" onClick={() => P(s)}>
                            开新局
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <Empty
                  icon="pen"
                  title="还没有保存的设定"
                  action="导入我的 Prompt"
                  click={() => openEditor("import")}
                />
              )}
            </>
          )}
        </main>
      )}
      {setup && (
        <Setup
          spec={setup}
          close={() => P(null)}
          start={start}
          edit={() => openEditor("edit", setup)}
          settings={() => S(true)}
        />
      )}
      {editor && (
        <Editor
          mode={editor}
          initial={editing}
          close={() => E(null)}
          settings={() => S(true)}
          save={(s) => {
            E(null);
            P(s);
            refresh().catch((e) => Q(e.message));
          }}
        />
      )}
      {settings && (
        <Settings
          config={lib.config}
          close={() => S(false)}
          changed={refresh}
        />
      )}
    </>
  );
}
function Empty({
  icon,
  title,
  action,
  click,
}: {
  icon: string;
  title: string;
  action: string;
  click: () => void;
}) {
  return (
    <div className="empty">
      <I n={icon} size={32} />
      <h2>{title}</h2>
      <button onClick={click}>
        {action}
        <I n="arrow" />
      </button>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
