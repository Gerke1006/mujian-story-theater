import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { defaultAvatar, portraitLibraryReady, portraitParts } from "../shared/catalog.mjs";
import { AvatarEditor } from "./AvatarEditor";
import { Portrait } from "./Portrait";
import { I, Modal } from "./ui";
import { api, type Persona, type PropSpec, type RoleSpec, type Spec } from "./types";
import { recordEdit, flushEdit } from "./autosave";
import { TagEditor } from "./Tags";
import "./editor.css";

type Section = "world" | "roles" | "props" | "supplement";
type Draft = Spec & { roles: RoleSpec[]; props: PropSpec[] };
const sections = [
  { key: "roles", title: "人物设定" },
  { key: "world", title: "世界观设定" },
  { key: "props", title: "物品设定" },
  { key: "supplement", title: "补充说明" },
] as const;

function draftFrom(initial?: Spec): Draft {
  const spec = initial && structuredClone(initial);
  return {
    title: "", theme: "city", original: "", world: "", rules: "", opening: "", secrets: "",
    conflicts: [], ...spec, id: spec?.builtin ? undefined : spec?.id, builtin: false,
    characters: spec?.roles && spec.builtin ? "" : spec?.characters || "",
    items: spec?.props && spec.builtin ? "" : spec?.items || "",
    roles: spec?.roles || [], props: spec?.props || [],
  };
}

function RecordStrip({ names, active, choose, add, remove, label, thumb }: {
  names: string[]; active: number; choose: (index: number) => void;
  add: () => void; remove?: (index:number) => void; label: string; thumb?: (index: number) => ReactNode;
}) {
  return <div className="record-strip">
    {names.map((name, i) => <span className={remove ? "role-tab" : undefined} key={i}><button aria-pressed={active === i} onClick={() => choose(i)}>
      {thumb && <span className="record-thumb" aria-hidden="true">{thumb(i)}</span>}{name || "未命名" + label}
    </button>{remove && <button className="role-tab-close" aria-label={"删除"+(name || "未命名角色")} title="删除角色" onClick={()=>remove(i)}>×</button>}</span>)}
    <button className="record-add" onClick={add}><I n="plus" size={15}/>添加{label}</button>
  </div>;
}

export function Editor({ initial, mode, close, settings, personas, personasChanged }: {
  initial?: Spec; mode: "import" | "edit"; close: (edited:boolean) => void; settings: () => void;
  personas: Persona[]; personasChanged: () => Promise<void>;
}) {
  const [spec, setSpec] = useState(() => draftFrom(initial));
  const [importing, setImporting] = useState(mode === "import" || initial?.pendingImport === true);
  const [original, setOriginal] = useState(initial?.original || "");
  const [section, setSection] = useState<Section | null>(null);
  const [roleIndex, selectRole] = useState(0), [propIndex, selectProp] = useState(0);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [id] = useState(() => initial?.id && !initial.builtin ? initial.id : crypto.randomUUID());
  const snapshot = useMemo(() => ({...spec, id, original: importing ? original : spec.original, pendingImport:importing}), [spec,id,original,importing]);
  const last = useRef(snapshot), edited = useRef(false), closing = useRef(false);
  const [status, setStatus] = useState(""), [writeError, setWriteError] = useState("");
  async function sync() {
    try {
      const saved = await flushEdit(id);
      setWriteError("");
      if (saved) setStatus(saved.draft ? "草稿已自动保存 · "+saved.draftReason : "已自动保存");
      return true;
    } catch {
      setWriteError("尚未写入本机数据库，请检查本地服务后重试。");
      return false;
    }
  }
  useLayoutEffect(() => {
    if (snapshot === last.current) return;
    last.current = snapshot; edited.current = true;
    recordEdit(snapshot); setStatus("正在自动保存…");
    const timer = window.setTimeout(() => { void sync(); }, 420);
    return () => window.clearTimeout(timer);
  }, [snapshot]);
  async function leave() {
    if (busy || closing.current) return;
    closing.current = true;
    if (!edited.current || await sync()) close(edited.current);
    closing.current = false;
  }
  const content = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLElement>(null);
  const role = spec.roles[roleIndex], prop = spec.props[propIndex];
  const navigate = (next: Section) => {
    setSection(next);
    requestAnimationFrame(() => content.current?.focus({ preventScroll:true }));
  };
  const overview = () => {
    if (busy) return;
    setSection(null);
    requestAnimationFrame(() => hub.current?.querySelector<HTMLButtonElement>(`[data-section="${section}"]`)?.focus({ preventScroll:true }));
  };
  const update = (patch: Partial<Draft>) => setSpec(s => ({ ...s, ...patch }));
  const updateRole = (patch: Partial<RoleSpec>) => setSpec(s => ({
    ...s, roles: s.roles.map((r, i) => i === roleIndex ? { ...r, ...patch } : r),
  }));
  const updateProp = (patch: Partial<PropSpec>) => setSpec(s => ({
    ...s, props: s.props.map((p, i) => i === propIndex ? { ...p, ...patch } : p),
  }));
  function addRole(persona?: Persona) {
    if (persona && spec.roles.some(role => role.name.trim() === persona.name)) {
      setError("剧本里已有同名角色。");
      return;
    }
    setError("");
    selectRole(spec.roles.length);
    update({ roles: [...spec.roles, { id: crypto.randomUUID(), name: persona?.name ?? "", description: persona?.description ?? "",
      present: false, look: persona ? structuredClone(persona.look) : portraitParts(defaultAvatar,"男",false) }] });
  }
  function removeRole(index:number) {
    const removed=spec.roles[index];
    const linked = spec.props.some(p => p.holder === removed.id || p.roleIds.includes(removed.id));
    if (linked && !window.confirm("移除这位角色后，其持有的物品将留在场景中，相关人物联系也会移除。确认移除？")) return;
    update({
      roles: spec.roles.filter(r => r.id !== removed.id),
      props: spec.props.map(p => ({ ...p, holder: p.holder === removed.id ? "场景" : p.holder,
        roleIds: p.roleIds.filter(id => id !== removed.id) })),
    });
    selectRole(Math.max(0, roleIndex - Number(index <= roleIndex)));
  }
  function addProp() {
    selectProp(spec.props.length);
    update({ props: [...spec.props, { name: "", qty: 1, holder: "玩家", properties: "", use: "", worldLink: "", roleIds: [] }] });
  }
  async function perform(work: () => Promise<void>) {
    setError(""); setBusy(true);
    try { await work(); } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  function parse(again=false) {
    if(again && !window.confirm("重新解析成功后会替换当前的人物、物品与世界观设定。继续使用原文重新解析？"))return;
    return perform(async () => {
      const next=await api<Spec & {importMode?:"local"|"model"}>("parse",{original:again?spec.original:original});
      if(again && next.importMode==="local"){ setError("AI 暂时无法解析，已保留当前草稿。"+(next.conflicts[0] || ""));return; }
      const result={...draftFrom(next),id,pendingImport:false};
      setSpec(result); selectRole(0);selectProp(0);setImporting(false);setSection(null);
    });
  }
  function structureLegacy() {
    return perform(async () => {
      const records = await api<Pick<Draft, "roles" | "props" | "conflicts">>("structure", spec);
      update({ ...records, conflicts:[...new Set([...spec.conflicts,...records.conflicts])], characters: "", items: "" });
    });
  }
  const legacy = (section === "roles" && !!spec.characters) || (section === "props" && !!spec.items);
  const moduleTitle = sections.find(s => s.key === section)?.title;
  return <Modal wide title={importing ? "导入 Prompt" : moduleTitle || "剧本设定"} close={leave} atelier hideTitle={!importing && !section}
    back={section && !importing ? { label: "返回总览", action: overview } : undefined}>
    <div className="setting-editor">
      {importing ? <div className="prompt-entry">
        <div className="prompt-workspace">
          <div className="prompt-sheet">
            <label>设定原文<textarea autoFocus disabled={busy} rows={10} value={original} maxLength={60000}
              onPaste={e=>{
                const box=e.currentTarget, pasted=e.clipboardData.getData("text/plain");
                if(original.length-box.selectionEnd+box.selectionStart+pasted.length>60000){
                  e.preventDefault();setError("这次粘贴会超过六万字符，未截断或替换原文。请缩短内容再粘贴。");
                }
              }}
              placeholder="一句灵感也可以。例如：在这座城，人们只能用信件道歉。" onChange={e => {setError("");setOriginal(e.target.value);}} /></label>
            <p className="hint">导演会保留你写明的设定，补写标题、第一幕和情境行动。完整原文会随剧本保存。</p>
          </div>
          <div className="prompt-art" aria-hidden="true"><img src="/art/ui/cover-supplement.webp" alt="" /></div>
        </div>
      </div> : !section ? <nav className="chapter-hub" aria-label="设定章节" ref={hub}>
          {sections.map(s => <button key={s.key} data-section={s.key} onClick={() => navigate(s.key)}>
            <img src={"/art/ui/cover-"+s.key+".webp"} alt="" draggable={false}/><span>{s.title}</span>
          </button>)}
        </nav> : <div key={section} className={"setting-page page-" + section} ref={content} tabIndex={-1} inert={busy}>
          {section === "world" && <>
            <label>剧本名称<input value={spec.title} maxLength={120} onChange={e => update({ title: e.target.value })} placeholder="为这个故事命名" /></label>
            <TagEditor tags={spec.tags || []} change={tags=>update({tags})}/>
            <label>故事背景与运行机制<textarea rows={3} value={spec.world} onChange={e => update({ world: e.target.value })} placeholder="故事发生在哪里？这里的生活依靠什么机制运转？" /></label>
            <label>世界规则与能力边界<textarea rows={2} value={spec.rules} onChange={e => update({ rules: e.target.value })} placeholder="哪些事可以做到？哪些事必须付出代价？" /></label>
            <label>公开开场<textarea rows={2} value={spec.opening} onChange={e => update({ opening: e.target.value,openingChoices:[] })} placeholder="可留空，交给导演编排第一幕。" /></label>
          </>}
          {section === "roles" && <>
            <div className="role-controls">
              <RecordStrip names={spec.roles.map(r => r.name)} active={roleIndex} choose={selectRole} add={() => addRole()} remove={removeRole} label="角色"
                thumb={portraitLibraryReady ? i => <Portrait look={spec.roles[i].look} /> : undefined} />
              {personas.length > 0 && <select aria-label="从人设库添加" value="" onChange={event => {
                const persona = personas.find(entry => entry.id === event.target.value);
                if (persona) addRole(persona);
              }}>
                <option value="" disabled>从人设库添加</option>
                {personas.map(persona => <option key={persona.id} value={persona.id}>{persona.name}</option>)}
              </select>}
            </div>
            {role ? <div className="role-sheet">
              <div className="record-heading"><label>角色姓名<input maxLength={80} value={role.name} onChange={e => updateRole({ name: e.target.value })}/></label></div>
              <AvatarEditor key={role.id} name={role.name} look={role.look} change={look => updateRole({ look })} />
              <label>人物设定<textarea rows={2} value={role.description} onChange={e => updateRole({ description: e.target.value })} placeholder="身份、性格、公开外貌，以及与其他角色的关系。" /></label>
              {!personas.some(persona => persona.name === role.name.trim()) && <button className="text-btn" disabled={busy || !role.name.trim()}
                onClick={() => perform(async () => {
                  await api("personas", { name: role.name, description: role.description, look: role.look });
                  await personasChanged();
                })}><I n="people" size={16}/>存入人设库</button>}
            </div> : <p className="sheet-empty"><I n="people" size={32}/>添加角色，填写身份、外貌和关系。</p>}
          </>}
          {section === "props" && <>
            <RecordStrip names={spec.props.map(p => p.name)} active={propIndex} choose={selectProp} add={addProp} label="物品" thumb={() => <I n="bag" size={16}/>} />
            {prop ? <>
              <div className="record-heading"><label>物品名称<input value={prop.name} maxLength={100} onChange={e => updateProp({ name: e.target.value })}/></label>
                <button className="text-btn" onClick={() => { update({ props: spec.props.filter((_, i) => i !== propIndex) }); selectProp(Math.max(0, propIndex - 1)); }}>移除物品</button></div>
              <div className="columns"><label>初始持有人<select aria-label="初始持有人" value={prop.holder} onChange={e => updateProp({ holder: e.target.value })}>
                <option value="" disabled>待确认归属</option><option>玩家</option><option>场景</option>{spec.roles.map(r => <option key={r.id} value={r.id}>{r.name || "未命名角色"}</option>)}</select></label>
                <label>数量<input type="number" min={1} step={1} value={prop.qty || ""} onChange={e => updateProp({ qty: Number(e.target.value) })}/></label></div>
              <label>公开属性<input value={prop.properties} onChange={e => updateProp({ properties: e.target.value })} placeholder="例如材质、状态、剩余次数" /></label>
              <label>已知用途<textarea rows={2} value={prop.use} onChange={e => updateProp({ use: e.target.value })}/></label>
              <label>与世界观的联系<textarea rows={2} value={prop.worldLink} onChange={e => updateProp({ worldLink: e.target.value })} placeholder="它受哪条世界规则制约？满足什么条件会触发事件？" /></label>
              <fieldset className="related-roles"><legend>关联人物</legend>
                {spec.roles.map(r => <label className="inline-check" key={r.id}><input type="checkbox" checked={prop.roleIds.includes(r.id)}
                  onChange={e => updateProp({ roleIds: e.target.checked ? [...prop.roleIds, r.id] : prop.roleIds.filter(id => id !== r.id) })}/>{r.name || "未命名角色"}</label>)}
                {!spec.roles.length && <span className="hint">可在人物设定中添加角色。</span>}
              </fieldset>
              <label>与人物的渊源<textarea rows={2} value={prop.characterLink || ""} onChange={e => updateProp({ characterLink: e.target.value })} placeholder="谁制作了它？它对关联人物意味着什么？" /></label>
            </> : <p className="sheet-empty"><I n="bag" size={32}/>添加一件物品，为它指定持有人、属性和故事联系。</p>}
          </>}
          {legacy && <details open><summary>原有文字设定</summary>
            <label>{section === "roles" ? "原有人物说明" : "原有物品说明"}<textarea value={section === "roles" ? spec.characters : spec.items}
              onChange={e => update(section === "roles" ? { characters: e.target.value } : { items: e.target.value })}/></label>
            {!spec.roles.length && !spec.props.length && <button disabled={busy} onClick={structureLegacy}>将原有人物与物品整理为卡片</button>}
          </details>}
          {section === "supplement" && <>
            <label>叙事与其他说明<textarea rows={6} value={spec.supplement || ""} onChange={e => update({ supplement: e.target.value })}
              placeholder="可以指定叙事视角、对白风格、节奏，或写下导演需要记住的其他要求。"/></label>
            <details><summary>隐藏设定与秘密揭示条件</summary><label>秘密与触发条件<textarea rows={4} value={spec.secrets} onChange={e => update({ secrets: e.target.value })}/></label></details>
            {!!spec.conflicts.length && <details open><summary>待核对的设定（{spec.conflicts.length}）</summary><ul>{spec.conflicts.map((c, i) => <li key={i}>{c}</li>)}</ul>
              <div className="review-actions"><button onClick={() => navigate("props")}>编辑物品</button><button onClick={() => navigate("roles")}>编辑人物</button><button onClick={() => navigate("world")}>编辑世界观</button>
              <button onClick={() => update({ conflicts: [] })}>已核对并定稿</button></div></details>}
          </>}
          {spec.original && <details><summary>对照 Prompt 原文</summary><pre>{spec.original}</pre><button disabled={busy} onClick={()=>parse(true)}>{busy?"正在解析…":"用原文重新解析"}</button></details>}
      </div>}
      {(section || importing || spec.conflicts.length>0 || writeError || error) && <div className="editor-footer">
        {error && <p role="alert" className="notice">{error}</p>}
        {writeError && <p className="notice" role="alert">{writeError} <button onClick={sync}>重试</button></p>}
        <div><span className="draft-status" role="status">{writeError || (!section && !importing) ? "" : status}</span>
          {!!spec.conflicts.length && !importing && section !== "supplement" && <button className="text-btn" onClick={() => navigate("supplement")}>核对设定（{spec.conflicts.length}）</button>}
          {(importing || legacy || error || spec.conflicts.length>0) && <button className="text-btn" disabled={busy} onClick={settings}><I n="settings"/>模型设置</button>}
          {importing && <button className="primary" disabled={busy || !original.trim()} onClick={()=>parse()}><I n="spark"/>{busy ? "正在解析…" : "解析设定"}</button>}
        </div>
      </div>}
    </div>
  </Modal>;
}
