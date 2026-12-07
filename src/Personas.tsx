import {useState} from "react";
import {defaultAvatar} from "../shared/catalog.mjs";
import {api, type Persona} from "./types";
import {I, Modal} from "./ui";
import {AvatarEditor} from "./AvatarEditor";
import {Portrait} from "./Portrait";

type Draft = Omit<Persona,"id"> & {id?:string};
export function Personas({list,refresh}:{list:Persona[];refresh:()=>Promise<void>}) {
  const [draft,set]=useState<Draft|null>(null), [busy,wait]=useState(false), [error,fail]=useState("");
  function edit(p?:Persona) {
    fail("");set(p ? structuredClone(p) : {name:"",description:"",look:{...defaultAvatar}});
  }
  async function save(remove=false) {
    if(!draft || busy || (remove && !window.confirm("删除这个自设方案？已经开始的故事会保留原来的自设。")))return;
    wait(true);fail("");
    try {await api(remove?"personas/delete":"personas",remove?{id:draft.id}:draft);await refresh();set(null);}
    catch(e){fail((e as Error).message);}finally{wait(false);}
  }
  return <>
    <div className="page-intro"><div className="page-heading"><span className="accent-bar"/><h1>我的自设</h1></div>
      <button className="ink" onClick={()=>edit()}><I n="plus"/>新建自设</button></div>
    {list.length ? <div className="persona-shelf">{list.map(p=><button key={p.id} onClick={()=>edit(p)} className="persona-card">
      <span className="persona-plate"><Portrait look={p.look}/></span><strong>{p.name}</strong><small>{p.description || "编辑人物形象与设定"}</small>
    </button>)}</div> : <section className="blank-shelf"><div className="blank-shelf-copy"><span className="empty-kicker">角色手册</span>
      <h2>你想以谁的身份入场？</h2><p>在这里保存名字、身份和立绘。每次开局都可以挑一份自设，也可以隐藏立绘，以第一人称游玩。</p>
      <button className="primary" onClick={()=>edit()}>创建第一个自设</button></div><img className="blank-shelf-art" src="/art/ui/cover-roles.webp" alt=""/></section>}
    {draft && <Modal title={draft.id?"编辑自设":"新建自设"} close={()=>{if(!busy)set(null);}} wide>
      <div className="persona-editor"><label>自设名称<input autoFocus maxLength={80} value={draft.name} onChange={e=>set({...draft,name:e.target.value})} placeholder="你在故事中的名字"/></label>
      <AvatarEditor look={draft.look} name={draft.name || "我的自设"} change={look=>set({...draft,look})}/>
      <label>身份与性格<textarea rows={2} maxLength={4000} value={draft.description} onChange={e=>set({...draft,description:e.target.value})} placeholder="选填。例如，常年跑夜班的邮递员，记得每一条小路。"/></label>
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="actions">{draft.id && <button className="text-btn" disabled={busy} onClick={()=>save(true)}>删除方案</button>}
        <button disabled={busy || !draft.name.trim()} className="primary" onClick={()=>save()}>{busy?"处理中…":"保存自设"}</button></div></div>
    </Modal>}
  </>;
}
