import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { bg } from "../shared/catalog.mjs";
import {
  api,
  date,
  type PlayerChoice,
  type Library,
  type Run,
  type Spec,
} from "./types";
import { I } from "./ui";
import { Settings, Setup } from "./Forms";
import { Editor } from "./Editor";
import { recoverEdits } from "./autosave";
import { Stage } from "./Stage";
import { Tags } from "./Tags";
import { Personas } from "./Personas";
import "./style.css";

function App() {
  const [night, setNight] = useState(() => {
    try {
      const stored = localStorage.getItem("mujian-theme");
      if (stored) return stored === "night";
    } catch {
      /* System preference also works with storage disabled. */
    }
    return window.matchMedia("(prefers-color-scheme: dark)").matches;
  });
  React.useLayoutEffect(() => {
    const theme = night ? "night" : "day";
    document.documentElement.dataset.theme = theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", night ? "#141922" : "#f3f5f8");
    try {
      localStorage.setItem("mujian-theme", theme);
    } catch {
      /* Session-only preference. */
    }
  }, [night]);
  const [lib, L] = useState<Library>({
      runs: [],
      templates: [],
      config: { base: "", model: "", hasKey: false },
    }),
    [tab, T] = useState("剧本书架"),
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
    recoverEdits().catch(() => Q("上次的编辑尚待同步，请检查本机服务后刷新。")).then(refresh).catch(e => Q(e.message));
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
    window.scrollTo(0,0);
    refresh().catch((e) => Q(e.message));
  }
  function openEditor(mode: "import" | "edit", s?: Spec) {
    X(s);
    E(mode);
    P(null);
  }
  async function start(choice: PlayerChoice) {
    const r = await api<Run>("runs", { template: setup?.id, ...choice });
    R(r);
    P(null);
    await refresh();
  }
  const shelf = [...lib.templates.filter(s=>!s.draft), ...(lib.examples || [])];
  return (
    <>
      {!run && <header>
        <div className="head-wrap">
          <button
            className="brand"
            onClick={() => go("剧本书架")}
            aria-label="格致工坊首页"
          >
            <img className="brand-mark" src="/favicon.svg" alt="" />
            格致工坊
          </button>
          <span className="brand-sub">AI 剧情剧场</span>
          <nav>
            {["剧本书架", "我的故事", "我的设定", "我的自设"].map((n, i) => (
              <button
                key={n}
                aria-current={tab === n ? "page" : undefined}
                className={!run && tab === n ? "active" : ""}
                onClick={() => go(n)}
              >
                <I n={["book", "history", "stack","people"][i]} />
                {n}
              </button>
            ))}
          </nav>
          <button
            className="theme-switch"
            aria-label="夜间模式"
            aria-pressed={night}
            title={night ? "切换至日间模式" : "切换至夜间模式"}
            onClick={() => setNight(!night)}
          >
            <I n={night ? "sun" : "moon"} />
            <span>{night ? "日间模式" : "夜间模式"}</span>
          </button>
          <button className="settings" onClick={() => S(true)}>
            <i className={lib.config.model ? "online" : ""} />
            <I n="settings" />
            模型设置
          </button>
        </div>
      </header>}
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
          night={night}
          toggleTheme={() => setNight(!night)}
          update={R}
          exit={() => go("剧本书架")}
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
                {!!shelf.length && <div className="create-tools">
                  <button onClick={()=>openEditor("import")}><I n="upload"/>导入 Prompt</button>
                  <button className="ink" onClick={()=>openEditor("edit")}><I n="pen"/>自己写设定</button>
                </div>}
              </div>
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
              {shelf.length ? <div className="grid">
                {shelf.map(s=><button className="world-card" key={s.id} onClick={()=>P(s)}>
                  <div className="cover"><img src={bg(s.theme,s.initialScene)} alt=""/></div>
                  <div className="card-body"><h3>{s.title}</h3><Tags items={s.tags}/><p>{s.opening}</p></div>
                </button>)}
              </div> : <section className="blank-shelf">
                <div className="blank-shelf-copy">
                  <span className="empty-kicker">格致工坊 · 创作手记</span>
                  <h2>写下你的第一幕</h2>
                  <p>{lib.templates.length ? "已保存的草稿可以在「我的设定」里续写。完成后，剧本就会出现在这里。" : "书架上还没有剧本。可以从一个人物开始，也可以带来你喜欢的 Prompt。"}</p>
                  <div className="blank-actions">
                    <button className="primary" onClick={()=>openEditor("edit")}><I n="pen"/>自己写设定</button>
                    <button onClick={()=>openEditor("import")}><I n="upload"/>导入 Prompt</button>
                  </div>
                </div>
                <img className="blank-shelf-art" src="/art/ui/cover-supplement.webp" alt=""/>
              </section>}
            </>
          ) : tab === "我的自设" ? <Personas list={lib.personas || []} refresh={refresh}/> : (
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
                        <img src={bg(s.theme, s.initialScene)} alt="" />
                      </div>
                      <div className="card-body">
                        <h3>{s.title.trim() || (s.pendingImport ? "未解析的 Prompt" : "未命名设定")}</h3>
                        <Tags items={s.tags}/>
                        <p>{s.draft ? "草稿 · " + (s.draftReason || "待补全") : s.opening}</p>
                        <div className="actions">
                          <button onClick={() => openEditor("edit", s)}>
                            编辑
                          </button>
                          <button className="primary" disabled={s.draft} onClick={() => P(s)}>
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
          personas={lib.personas || []}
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
          close={(edited) => {
            E(null);
            if (edited) go("我的设定");
          }}
          settings={() => S(true)}
          ready={spec=>{E(null);P(spec);void refresh().catch(e=>Q(e.message));}}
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
