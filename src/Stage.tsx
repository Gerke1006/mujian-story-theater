import { useState } from "react";
import { themes, bg } from "../shared/catalog.mjs";
import { api, date, type Run, type Save } from "./types";
import { I, Modal } from "./ui";
import { Portrait } from "./Portrait";
type Panel = "背包" | "人物图鉴" | "存档" | "剧情记录";
export function Stage({
  run,
  update,
  exit,
  settings,
}: {
  run: Run;
  update: (r: Run) => void;
  exit: () => void;
  settings: () => void;
}) {
  const entry = run.history.at(-1)!,
    theme = themes.find((t) => t.id === run.theme)!;
  const [line, L] = useState(0),
    [all, A] = useState(false),
    [panel, P] = useState<Panel | null>(null),
    [saves, V] = useState<Save[]>([]),
    [name, N] = useState(""),
    [busy, W] = useState(false),
    [error, E] = useState("");
  const draftKey = "mujian:" + run.id + ":" + run.version;
  const [input, U] = useState(() => sessionStorage.getItem(draftKey) || "");
  const at = Math.min(line, entry.lines.length - 1),
    done = all || at === entry.lines.length - 1;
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
    A(false);
    E("");
    update(r);
  };
  async function send(text: string) {
    if (busy || !text.trim()) return;
    write(text);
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
  const actorViews = entry.stage
    .map((n) => run.characters.find((c) => c.name === n))
    .filter((c) => !!c);
  return (
    <main className="stage-main">
      <div className="stage-tools">
        <button className="text-btn" onClick={exit} disabled={busy}>
          <I n="left" />
          我的故事
        </button>
        <h1>{run.title}</h1>
        <span className="round">第 {run.turn} 轮</span>
        <div className="tools-right">
          {(["背包", "人物图鉴", "剧情记录", "存档"] as Panel[]).map((p, i) => (
            <button key={p} onClick={() => open(p)} disabled={busy}>
              <I n={["bag", "people", "history", "save"][i]} />
              {p}
            </button>
          ))}
        </div>
      </div>
      <section
        className="stage-screen"
        style={{ backgroundImage: "url(" + bg(run.theme, run.scene) + ")" }}
      >
        <span className="place">
          <I n="pin" size={14} />
          {theme.scenes[run.scene]}
        </span>
        <div className="cast">
          {run.player && (
            <div
              className={
                "actor " +
                (entry.lines[at].speaker === "玩家" ? "speaking" : "")
              }
            >
              <Portrait look={run.player} />
            </div>
          )}
          {actorViews.map((c, i) => (
            <div
              key={c.name}
              className={
                "actor " +
                (i % 2 === 0 ? "flip " : "") +
                (entry.lines[at].speaker === c.name ? "speaking" : "")
              }
            >
              <Portrait look={c.look} />
            </div>
          ))}
        </div>
        <div className="dialogue">
          <div className="speaker">
            <strong>{all ? "本轮对白" : entry.lines[at].speaker}</strong>
            <button className="line-mode" onClick={() => A(!all)}>
              {all ? "逐句阅读" : "显示整轮"}
            </button>
          </div>
          {all ? (
            <div className="all-lines">
              {entry.lines.map((l, i) => (
                <p key={i}>
                  <b>{l.speaker}</b>　{l.text}
                </p>
              ))}
            </div>
          ) : (
            <button
              className="line-text"
              onClick={() => {
                if (!done) L(at + 1);
              }}
            >
              {entry.lines[at].text}
            </button>
          )}
          <div className="line-pager">
            <small>
              {all ? entry.lines.length : at + 1} / {entry.lines.length}
            </small>
            {!done && (
              <button onClick={() => L(at + 1)}>
                下一句 <I n="right" size={14} />
              </button>
            )}
          </div>
        </div>
      </section>
      <div className="command">
        {done && (
          <div className="choices">
            {entry.choices.map((c, i) => (
              <button key={i} disabled={busy} onClick={() => send(c)}>
                {c}
                <I n="right" size={14} />
              </button>
            ))}
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
        >
          <textarea
            aria-label="自由行动"
            maxLength={5000}
            disabled={!done || busy}
            placeholder={
              busy
                ? "导演正在编排并检查这一轮…"
                : done
                  ? "说点什么，或描述你的行动…"
                  : "读完本轮后继续…"
            }
            value={input}
            onChange={(e) => write(e.target.value)}
            rows={2}
          />
          <button className="primary" disabled={!done || busy || !input.trim()}>
            {busy ? "生成中…" : "发送"}
            <I n="send" size={16} />
          </button>
        </form>
        {error && !panel && (
          <div className="notice" role="alert">
            {error} <button onClick={settings}>模型设置</button>
          </div>
        )}
      </div>
      {panel && (
        <Modal title={panel} close={() => P(null)}>
          {panel === "背包" ? (
            run.items.length ? (
              run.items.map((i) => (
                <div className="record" key={i.name}>
                  <h3>
                    {i.name}
                    <small> × {i.qty}</small>
                  </h3>
                  <p>{i.use}</p>
                </div>
              ))
            ) : (
              <p className="hint">背包里暂时没有物品。</p>
            )
          ) : panel === "人物图鉴" ? (
            run.characters.length ? (
              run.characters.map((c) => (
                <div className="record" key={c.name}>
                  <h3>
                    {c.name}
                    <small>　{c.relationship}</small>
                  </h3>
                  <p>{c.description}</p>
                  {c.facts.map((f, i) => (
                    <p key={i}>· {f}</p>
                  ))}
                </div>
              ))
            ) : (
              <p className="hint">遇见的人物会记录在这里。</p>
            )
          ) : panel === "剧情记录" ? (
            run.history.map((h, i) => (
              <div className="record" key={i}>
                <small>{i ? "第 " + i + " 轮" : "开场"}</small>
                {h.input && (
                  <p>
                    <b>我</b>　{h.input}
                  </p>
                )}
                {h.lines.map((l, j) => (
                  <p key={j}>
                    <b>{l.speaker}</b>　{l.text}
                  </p>
                ))}
              </div>
            ))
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
