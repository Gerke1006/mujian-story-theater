import { useState } from "react";
import { themes, bg } from "../shared/catalog.mjs";
import { api, date, type Run, type Save } from "./types";
import { I, Modal } from "./ui";
import { Portrait } from "./Portrait";
import { Archive, type ArchivePanel } from "./Archive";
type Panel = ArchivePanel | "存档" | "设置";
export function Stage({
  run,
  update,
  exit,
  settings,
  night,
  toggleTheme,
}: {
  run: Run;
  update: (r: Run) => void;
  exit: () => void;
  settings: () => void;
  night: boolean;
  toggleTheme: () => void;
}) {
  const entry = run.history.at(-1)!,
    theme = themes.find((t) => t.id === run.theme)!;
  const [line, L] = useState(0),
    [writing, setWriting] = useState(false),
    [panel, P] = useState<Panel | null>(null),
    [saves, V] = useState<Save[]>([]),
    [name, N] = useState(""),
    [busy, W] = useState(false),
    [error, E] = useState("");
  const draftKey = "mujian:" + run.id + ":" + run.version;
  const [input, U] = useState(() => sessionStorage.getItem(draftKey) || "");
  const at = Math.min(line, entry.lines.length - 1),
    done = at === entry.lines.length - 1;
  const expressions = new Map(entry.lines.slice(0, at + 1).map(l => [l.speaker, l.expression]));
  const cmd = (op: string, data: unknown) =>
    api<Run>("runs/" + run.id + "/" + op, data);
  const write = (s: string) => {
    U(s);
    sessionStorage.setItem(draftKey, s);
  };
  const show = (r: Run) => {
    sessionStorage.removeItem(draftKey);
    U("");
    L(0);
    setWriting(false);
    E("");
    update(r);
  };
  async function send(text: string) {
    if (busy || !text.trim()) return;
    write(text);
    setWriting(true);
    W(true);
    E("");
    try {
      show(await cmd("turn", { input: text.trim(), version: run.version }));
    } catch (e) {
      E((e as Error).message);
    } finally {
      W(false);
    }
  }
  async function open(p: Panel) {
    E("");
    try {
      if (p === "存档") V(await api<Save[]>("runs/" + run.id + "/saves"));
      P(p);
    } catch (e) {
      E((e as Error).message);
    }
  }
  const cast = [
    ...(run.player ? [{ name: "玩家", look: run.player }] : []),
    ...entry.stage.map(n => run.characters.find(c => c.name === n)).filter(c => !!c),
  ];
  return (
    <main className="stage-main">
      <section className="stage-screen">
        <div
          className="scene-window"
          style={{ backgroundImage: "url(" + bg(run.theme, run.scene) + ")" }}
        >
          <div className="stage-hud">
            <div className="scene-heading">
              <h1>{run.title}</h1>
              <span>{theme.scenes[run.scene] === run.title ? "" : theme.scenes[run.scene] + " · "}第 {run.turn} 轮</span>
            </div>
            <div className="stage-icons" role="group" aria-label="剧情工具">
              {([["人物图鉴", "people"], ["剧情记录", "journal"], ["背包", "bag"], ["设置", "settings"]] as const).map(([p, icon]) => (
                <button key={p} onClick={() => open(p)} disabled={busy} aria-label={p} title={p}>
                  <img src={"/art/ui/" + icon + ".webp"} alt="" />
                </button>
              ))}
            </div>
          </div>
          <div className="cast">
            {cast.map((c, i) => (
              <div key={c.name} className={[
                "actor", i >= cast.length / 2 ? "flip" : "",
                entry.lines[at].speaker === c.name ? "speaking" : "",
              ].join(" ")}>
                <Portrait look={c.look} expression={expressions.get(c.name)} />
              </div>
            ))}
          </div>
        </div>
        <section className="dialogue" aria-label="剧情框">
          <strong className="speaker">{writing ? "我" : entry.lines[at].speaker}</strong>
          {writing ? (
            <form
              className="reply"
              onSubmit={(e) => {
                e.preventDefault();
                send(input);
              }}
            >
              <textarea
                autoFocus
                aria-label="自由行动"
                rows={2}
                maxLength={5000}
                placeholder="输入台词或行动…"
                value={input}
                readOnly={busy}
                onChange={(e) => write(e.target.value)}
                onKeyDown={(e) => {
                  if (
                    !e.nativeEvent.isComposing &&
                    e.key === "Enter" &&
                    (e.ctrlKey || e.metaKey)
                  ) {
                    e.preventDefault();
                    send(input);
                  }
                }}
              />
              <div className="dialogue-actions">
                <button
                  type="button"
                  className="back-line"
                  disabled={busy}
                  onClick={() => setWriting(false)}
                >
                  <I n="left" size={14} />
                  返回对白
                </button>
                <button
                  className="reply-action"
                  disabled={busy || !input.trim()}
                >
                  <I n="send" size={15} />
                  {busy ? "编排中…" : "发送"}
                </button>
              </div>
            </form>
          ) : (
            <>
              {done ? (
                <p className="line-text">{entry.lines[at].text}</p>
              ) : (
                <button className="line-text" onClick={() => L(at + 1)}>
                  {entry.lines[at].text}
                </button>
              )}
              <div className={done ? "dialogue-actions action-rail" : "dialogue-actions"}>
                {done && (
                  <div className="choices">
                    {entry.choices.map((c, i) => (
                      <button key={i} disabled={busy} onClick={() => send(c)}>
                        {c}
                        <I n="right" size={13} />
                      </button>
                    ))}
                  </div>
                )}
                {done ? (
                  <button
                    className="reply-action"
                    onClick={() => setWriting(true)}
                  >
                    <I n="pen" size={15} />
                    自由输入
                  </button>
                ) : (
                  <button className="reply-action" onClick={() => L(at + 1)}>
                    下一句
                    <I n="right" size={15} />
                  </button>
                )}
              </div>
            </>
          )}
          {error && !panel && (
            <div className="notice" role="alert">
              {error} <button onClick={settings}>模型设置</button>
            </div>
          )}
        </section>
      </section>
      {(panel === "人物图鉴" || panel === "剧情记录" || panel === "背包") && (
        <Archive panel={panel} run={run} close={() => P(null)} />
      )}
      {(panel === "设置" || panel === "存档") && (
        <Modal title={panel} close={() => P(panel === "存档" ? "设置" : null)} cover={panel === "设置" ? "world" : "props"}>
          {panel === "设置" ? (
            <div className="stage-menu">
              <button onClick={() => open("存档")}><I n="save" />存档与读档<I n="right" /></button>
              <button onClick={toggleTheme} aria-label="夜间模式" aria-pressed={night}><I n={night ? "sun" : "moon"} />夜间模式<span>{night ? "开" : "关"}</span></button>
              <button onClick={settings}><I n="settings" />模型设置<I n="right" /></button>
              <button onClick={exit}><I n="book" />返回主页面<I n="right" /></button>
            </div>
          ) : (
            <>
              <p className="hint">
                当前进度已自动保存。为这一刻命名，即可随时读回。
              </p>
              <form
                className="save-form"
                onSubmit={async (e) => {
                  e.preventDefault();
                  W(true);
                  try {
                    V(
                      await api<Save[]>("runs/" + run.id + "/saves", {
                        name,
                        version: run.version,
                      }),
                    );
                    N("");
                  } catch (e) {
                    E((e as Error).message);
                  } finally {
                    W(false);
                  }
                }}
              >
                <input
                  aria-label="存档名称"
                  placeholder="存档名称"
                  maxLength={100}
                  value={name}
                  onChange={(e) => N(e.target.value)}
                />
                <button className="primary" disabled={busy || !name.trim()}>
                  留档
                </button>
              </form>
              {saves.map((s) => (
                <div className="save-row" key={s.id}>
                  <div>
                    <b>{s.name}</b>
                    <small>
                      第 {s.turn} 轮 · {date(s.created)}
                    </small>
                  </div>
                  <button
                    disabled={busy}
                    onClick={async () => {
                      W(true);
                      try {
                        show(
                          await cmd("restore", {
                            save: s.id,
                            version: run.version,
                          }),
                        );
                        P(null);
                      } catch (e) {
                        E((e as Error).message);
                      } finally {
                        W(false);
                      }
                    }}
                  >
                    读档
                  </button>
                </div>
              ))}
            </>
          )}
          {error && <p className="notice">{error}</p>}
        </Modal>
      )}
    </main>
  );
}
