import {useState} from "react";
import {defaultAvatar, portraitLibraryReady, portraitParts} from "../shared/catalog.mjs";
import {api, type Persona} from "./types";
import {I, Modal} from "./ui";
import {AvatarEditor} from "./AvatarEditor";
import {Portrait} from "./Portrait";

type Draft = Omit<Persona,"id"> & {id?:string};
export function Personas({list,defaultId,refresh}:{list:Persona[];defaultId?:string|null;refresh:()=>Promise<void>}) {
  const [draft,set]=useState<Draft|null>(null), [busy,wait]=useState(false), [error,fail]=useState("");
  function edit(p?:Persona) {
    fail("");set(p ? structuredClone(p) : {name:"",description:"",look:portraitParts(defaultAvatar,"男",false)});
  }
  async function save(remove=false) {
    if(!draft || busy || (remove && !window.confirm("删除这个自设方案？已经开始的故事会保留原来的自设。")))return;
    wait(true);fail("");
    try {await api(remove?"personas/delete":"personas",remove?{id:draft.id}:draft);await refresh();set(null);}
    catch(e){fail((e as Error).message);}finally{wait(false);}
  }
  async function makeDefault(id:string) {
    wait(true); fail("");
    try { await api("personas/default", { id }); await refresh(); }
    catch (e) { fail((e as Error).message); }
    finally { wait(false); }
  }
  return <>
    <section aria-labelledby="persona-collection">
        <div className="collection-heading">
          <h2 id="persona-collection">人设</h2>
          <div className="collection-actions"><button className="primary" onClick={() => edit()}><I n="plus" />新建人设</button></div>
        </div>
        {error && !draft && <p className="notice" role="alert">{error}</p>}
        {list.length ? <div className="persona-shelf">
          {list.map(persona => (
            <article className="persona-record" key={persona.id}>
              <button onClick={() => edit(persona)} className="persona-card" aria-label={`编辑人设 ${persona.name}`}>
                {portraitLibraryReady && <span className="persona-plate" aria-hidden="true"><Portrait look={persona.look} /></span>}
                <span className="persona-label">
                  <span className="persona-caption">
                    <strong>{persona.name}</strong>
                    {persona.description && <small>{persona.description}</small>}
                  </span>
                  <I n="pen" size={16} />
                </span>
              </button>
              {defaultId === persona.id ? <span className="persona-default"><I n="save" size={16} />默认自设</span> :
                <button className="text-btn" disabled={busy} onClick={() => makeDefault(persona.id)}>设为自设</button>}
            </article>
          ))}
        </div> : <div className="workspace-empty"><I n="people" size={20} /><h2>还没有人设</h2></div>}
    </section>
    {draft && <Modal title={draft.id?"编辑人设":"新建人设"} close={()=>{if(!busy)set(null);}} wide>
      <div className="persona-editor"><label>角色名称<input autoFocus maxLength={80} value={draft.name} onChange={e=>set({...draft,name:e.target.value})} placeholder="角色的名字"/></label>
      <AvatarEditor look={draft.look} name={draft.name || "我的自设"} change={look=>set({...draft,look})}/>
      <label>身份与性格<textarea rows={2} maxLength={4000} value={draft.description} onChange={e=>set({...draft,description:e.target.value})} placeholder="选填。例如，常年跑夜班的邮递员，记得每一条小路。"/></label>
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="actions">{draft.id && <button className="text-btn" disabled={busy} onClick={()=>save(true)}>删除方案</button>}
        <button disabled={busy || !draft.name.trim()} className="primary" onClick={()=>save()}>{busy?"处理中…":"保存人设"}</button></div></div>
    </Modal>}
  </>;
}
