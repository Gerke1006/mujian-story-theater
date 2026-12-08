import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  api,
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
import { Personas } from "./Personas";
import { Scripts } from "./Scripts";
import { WorkspaceCover } from "./WorkspaceCover";
import "./style.css";
import "./paper.css";

const modules = [
  { id: "characters", label: "人物设定", art: "people" },
  { id: "scripts", label: "剧本设定", art: "scripts" },
] as const;
type Module = (typeof modules)[number]["id"];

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
      ?.setAttribute("content", night ? "#17212b" : "#ebeae5");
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
    [tab, T] = useState<Module>("scripts"),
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
  function go(t: Module) {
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
  return (
    <>
      {!run && <header>
        <div className="head-wrap">
          <button
            className="brand"
            onClick={() => go("scripts")}
            aria-label="格致工坊首页"
          >
            <img className="brand-mark" src="/favicon.svg" alt="" />
            格致工坊
          </button>
          <span className="brand-sub">AI 剧情剧场</span>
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
          exit={() => go("scripts")}
          settings={() => S(true)}
        />
      ) : (
        <main className="library">
          <nav className="workspace-switcher" aria-label="工作台">
            {modules.map(({ id, label, art }) => (
              <WorkspaceCover key={id} art={art} title={label} active={tab === id} select={() => T(id)} />
            ))}
          </nav>
          {tab === "characters" ? (
            <Personas list={lib.personas || []} defaultId={lib.defaultPersonaId} refresh={refresh} />
          ) : (
            <Scripts library={lib} edit={openEditor} resume={resume} setup={P} />
          )}
        </main>
      )}
      {setup && (
        <Setup
          spec={setup}
          personas={lib.personas || []}
          defaultId={lib.defaultPersonaId}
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
          personas={lib.personas ?? []}
          personasChanged={refresh}
          close={(edited) => {
            E(null);
            if (edited) void refresh().catch(e => Q(e.message));
          }}
          settings={() => S(true)}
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
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
