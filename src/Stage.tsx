import { useState, type CSSProperties } from "react";
import { bg, portraitLibraryReady, sceneName } from "../shared/catalog.mjs";
import { api, date, TurnConfirmation, type ActingCue, type Run, type Save } from "./types";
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
  const entry = run.history.at(-1)!;
  const location = sceneName(run.theme, run.scene);
  const [line, L] = useState(0),
    [writing, setWriting] = useState(false),
    [panel, P] = useState<Panel | null>(null),
    [saves, V] = useState<Save[]>([]),
    [name, N] = useState(""),
    [busy, W] = useState(false),
    [error, E] = useState(""),
    [confirmation, setConfirmation] = useState<{ text: string; token: string } | null>(null);
  const draftKey = "mujian:" + run.id + ":" + run.version;
  const [input, U] = useState(() => sessionStorage.getItem(draftKey) || "");
  const at = Math.min(line, entry.lines.length - 1),
    done = at === entry.lines.length - 1;
  const current = entry.lines[at];
  const direction = new Map<string, ActingCue>();
  for (const line of entry.lines.slice(0, at + 1)) {
    const previous = direction.get(line.speaker);
    if (line.speaker !== "旁白") direction.set(line.speaker, {
      name: line.speaker,
      expression: line.expression ?? previous?.expression,
      pose: line.pose ?? previous?.pose,
    });
    for (const cue of line.acting ?? []) direction.set(cue.name, { ...direction.get(cue.name), ...cue });
  }
  const speechKey = run.id + ":" + run.version + ":" + at;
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
    setConfirmation(null);
    E("");
    update(r);
  };
  async function send(text: string, token?: string) {
    if (busy || !text.trim()) return;
    write(text);
    setWriting(true);
    W(true);
    E("");
    try {
      show(await cmd("turn", { input: text.trim(), version: run.version, confirmation: token }));
    } catch (e) {
      if (e instanceof TurnConfirmation) setConfirmation({ text, token: e.token });
      else E((e as Error).message);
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
              <span>{location === run.title ? "" : location + " · "}第 {run.turn} 轮</span>
            </div>
            <div className="stage-icons" role="group" aria-label="剧情工具">
              {([["人物图鉴", "people"], ["剧情记录", "journal"], ["背包", "bag"], ["设置", "settings"]] as const).map(([p, icon]) => (
                <button key={p} onClick={() => open(p)} disabled={busy} aria-label={p} title={p}>
                  <img src={"/art/ui/" + icon + ".webp"} alt="" />
                </button>
              ))}
            </div>
          </div>
          {portraitLibraryReady && <div className="cast" style={{ "--actor-count": Math.max(1, cast.length) } as CSSProperties}>
            {cast.map((c, i) => (
              <div key={c.name} className={[
                "actor", i >= cast.length / 2 ? "flip" : "",
                current.speaker === c.name ? "speaking" : "",
              ].join(" ")}>
                <Portrait look={c.look} expression={direction.get(c.name)?.expression} pose={direction.get(c.name)?.pose}
                  speech={!writing && !panel && !busy && current.speaker === c.name
                    ? { key: speechKey, text: current.text } : undefined} />
              </div>
            ))}
          </div>}
        </div>
        <section className="dialogue" aria-label="剧情框">
          <strong className="speaker">{writing || current.speaker === "玩家" ? "我" : current.speaker}</strong>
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
      {confirmation && <Modal title="您输入的内容可能 OOC，是否确认输入？" close={() => { if (!busy) setConfirmation(null); }}>
        <p className="ooc-input">{confirmation.text}</p>
        <div className="actions">
          <button disabled={busy} onClick={() => setConfirmation(null)}>返回修改</button>
          <button className="primary" disabled={busy} onClick={() => {
            setConfirmation(null);
            void send(confirmation.text, confirmation.token);
          }}>确认输入</button>
        </div>
      </Modal>}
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
