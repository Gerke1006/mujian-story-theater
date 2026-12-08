import { useLayoutEffect, useRef, useState } from "react";
import { sceneName, portraitLibraryReady } from "../shared/catalog.mjs";
import { Portrait } from "./Portrait";
import { I, Modal } from "./ui";
import type { Actor, Run } from "./types";
import "./archive.css";

export type ArchivePanel = "人物图鉴" | "剧情记录" | "背包";

function Picture({ actor }: { actor: Actor }) {
  return <div className="archive-photo" aria-hidden="true"><Portrait look={actor.look} /></div>;
}

type TurnPage = (forward: boolean, change: () => void) => void;

function Pager({ page, count, go }: { page: number; count: number; go: (page: number) => void }) {
  if (count < 2) return null;
  return <div className="turn-pager">
    <button aria-label="上一页" disabled={!page} onClick={() => go(page - 1)}><I n="left" /></button>
    <span aria-live="polite">{page + 1} / {count}</span>
    <button aria-label="下一页" disabled={page + 1 >= count} onClick={() => go(page + 1)}><I n="right" /></button>
  </div>;
}

function Profiles({ run, turn }: { run: Run; turn: TurnPage }) {
  const [page, setPage] = useState(0);
  const [selected, select] = useState<Actor | null>(null);
  const perSpread = 4;
  const spread = run.characters.slice(page * perSpread, (page + 1) * perSpread);
  const split = Math.ceil(spread.length / 2);
  const back = () => turn(false, () => select(null));
  if (selected) return <>
    <section className="folio-leaf portrait-detail">
      <button className="archive-back" onClick={back}><I n="left" />返回人物图鉴</button>
      {portraitLibraryReady && <Picture actor={selected}/>}
    </section>
    <section className="folio-leaf reading-leaf">
      <header className="folio-heading"><small>{run.title}</small><h3>{selected.name}</h3></header>
      <div className="leaf-scroll">
        <h4>人物印象</h4><p>{selected.description || "尚未记录外貌。"}</p>
        <h4>与你的关系</h4><p>{selected.relationship || "初识"}</p>
        <h4>已知见闻</h4>{selected.facts.length ? <ul className="fact-list">{selected.facts.map((f, i) => <li key={i}>{f}</li>)}</ul> : <p>尚未发现新的线索。</p>}
      </div>
    </section>
  </>;
  return <section className="portrait-spread">
    <header className="folio-heading"><small>{run.title} · {run.characters.length} 位</small><h3>人物图鉴</h3></header>
    {!run.characters.length && <p>遇见的人物会收录在这里。</p>}
    <div className="portrait-pages">
      {[spread.slice(0, split), spread.slice(split)].map((characters, side) => <div className="portrait-gallery" key={side} data-count={characters.length}>
        {characters.map(c => <button key={c.name} className={portraitLibraryReady ? "portrait-entry" : "portrait-entry name-entry"} aria-label={"查看" + c.name + "的档案"} title={c.name}
          onClick={() => turn(true, () => select(c))}>
          {portraitLibraryReady ? <Picture actor={c}/> : <><span>{c.name}</span><I n="right" size={14}/></>}
        </button>)}
      </div>)}
    </div>
    <Pager page={page} count={Math.ceil(run.characters.length / perSpread)} go={n => turn(n > page, () => setPage(n))}/>
  </section>;
}

function Inventory({ run, turn }: { run: Run; turn: TurnPage }) {
  const [index, select] = useState<number | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 8;
  const item = index === null ? null : run.items[index];
  return <>
    <section className="folio-leaf">
      <header className="folio-heading"><small>{run.title} · {run.items.length} 种</small><h3>随身背包</h3></header>
      <div className="inventory-ledger leaf-scroll">
        {run.items.slice(page * pageSize, (page + 1) * pageSize).map((v, i) => <button key={v.name}
          aria-pressed={page * pageSize + i === index} onClick={() => select(page * pageSize + i)}>
          <span>{v.name}</span><small>× {v.qty}</small><I n="right" size={14}/>
        </button>)}
        {!run.items.length && <p>背包里暂时没有物品。</p>}
      </div>
      <Pager page={page} count={Math.ceil(run.items.length / pageSize)} go={n => turn(n > page, () => { setPage(n); select(null); })}/>
    </section>
    <section className="folio-leaf reading-leaf">
      {item ? <>
        <header className="folio-heading"><small>物品详情 · 持有 {item.qty} 件</small><h3>{item.name}</h3></header>
        <div className="leaf-scroll" key={item.name}>
          {item.properties && <><h4>公开属性</h4><p>{item.properties}</p></>}
          <h4>已知用途</h4><p>{item.use || "用途尚未查明。"}</p>
        </div>
      </> : !!run.items.length && <p className="ledger-prompt">选择一件物品，查看详细记录。</p>}
    </section>
  </>;
}

const turnName = (i: number) => i === 0 ? "开场" : "第 " + i + " 轮";

function Journal({ run, turn }: { run: Run; turn: TurnPage }) {
  const columns = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState({ count: 1, stride: 0 });
  const [requested, select] = useState<number | null>(null);
  const page = Math.min(requested ?? layout.count - 1, layout.count - 1);
  useLayoutEffect(() => {
    const el = columns.current!;
    function measure() {
      if (!el.clientWidth) return;
      const style = getComputedStyle(el);
      const gap = parseFloat(style.columnGap) || 0;
      const perSpread = Number(style.columnCount);
      const stride = el.getBoundingClientRect().width + gap;
      const totalColumns = Math.round((el.scrollWidth + gap) / (stride / perSpread));
      const count = Math.max(1, Math.ceil(totalColumns / perSpread));
      setLayout(old => old.count === count && old.stride === stride ? old : { count, stride });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    document.fonts.addEventListener("loadingdone", measure);
    measure();
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", measure);
    };
  }, [run.history]);
  return <section className="journal-spread">
    <header className="journal-heading"><h3>剧情记录</h3><small>{run.title}</small></header>
    <div className="journal-window">
      <div ref={columns} className="journal-columns" style={{ transform: `translateX(-${page * layout.stride}px)` }}>
        {run.history.map((entry, i) => <section key={i} className="journal-round">
          <h4>{turnName(i)} · {sceneName(entry.theme || run.theme, entry.scene)}</h4>
          {entry.input && <p><b>我</b>{entry.input}</p>}
          {entry.lines.map((line, j) => <p key={j}><b>{line.speaker}</b>{line.text}</p>)}
        </section>)}
      </div>
    </div>
    <Pager page={page} count={layout.count} go={n => turn(n > page, () => select(n))} />
  </section>;
}

// Copy the visible spread onto the rotating sheet, including canvas portraits.
function printFace(spread: HTMLDivElement, side: string, back: boolean) {
  const face = document.createElement("div");
  face.className = "turn-face " + side + (back ? " reverse" : "");
  const copy = spread.cloneNode(true) as HTMLDivElement;
  const originals = spread.querySelectorAll("canvas");
  copy.querySelectorAll("canvas").forEach((c, i) => c.getContext("2d")?.drawImage(originals[i], 0, 0));
  face.append(copy);
  return face;
}

export function Archive({ panel, run, close }: { panel: ArchivePanel; run: Run; close: () => void }) {
  const spread = useRef<HTMLDivElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const turn: TurnPage = (forward, change) => {
    const host = overlay.current!;
    host.replaceChildren();
    if (matchMedia("(prefers-reduced-motion: reduce), (max-width: 680px)").matches) {
      change();
      return;
    }
    const sheet = document.createElement("div");
    sheet.className = "turn-sheet " + (forward ? "forward" : "backward");
    sheet.append(printFace(spread.current!, forward ? "right" : "left", false));
    host.append(sheet);
    change();
    requestAnimationFrame(() => {
      if (!sheet.isConnected || !spread.current) return;
      sheet.append(printFace(spread.current, forward ? "left" : "right", true));
      const motion = sheet.animate([
        { transform: "rotateY(0deg)" },
        { transform: `rotateY(${forward ? -180 : 180}deg)` },
      ], { duration: 440, easing: "cubic-bezier(.43,.06,.19,1)", fill: "forwards" });
      motion.onfinish = () => sheet.remove();
    });
  };
  return <Modal title={panel} close={close} folio>
    <div className="folio-shell">
      <div ref={spread} className="folio-spread">
        {panel === "人物图鉴" ? <Profiles run={run} turn={turn} /> : panel === "背包" ? <Inventory run={run} turn={turn} /> : <Journal run={run} turn={turn} />}
      </div>
      <div ref={overlay} className="turn-overlay" aria-hidden="true" inert />
    </div>
  </Modal>;
}
