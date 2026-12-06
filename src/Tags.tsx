import { useId, useState } from "react";
import { storyTags } from "../shared/tags.mjs";
import { I } from "./ui";

export function TagEditor({tags,change}:{tags:string[];change:(tags:string[])=>void}) {
  const id=useId(), [chips,setChips]=useState(tags), [entry,setEntry]=useState("");
  function enter(text:string, commit:boolean) {
    const words=text.split(/[,，、\n]/);
    const tail=commit ? "" : words.pop() || "";
    const next=storyTags([...chips,...words]);
    setChips(next);setEntry(tail);
    change(storyTags([...next,tail]));
  }
  return <div className="tag-editor"><label htmlFor={id}>剧本标签 <small>选填</small></label>
    <div className="tag-entry">
      {chips.map(t=><button key={t} aria-label={"移除标签 "+t} onClick={()=>{
        const next=chips.filter(c=>c!==t);setChips(next);change(storyTags([...next,entry]));
      }}>{t}<I n="x" size={13}/></button>)}
      <input id={id} value={entry} placeholder="输入标签，按回车或逗号分隔" onChange={e=>enter(e.target.value,false)}
        onBlur={()=>{if(entry)enter(entry,true)}}
        onKeyDown={e=>{if (e.key==="Enter" && !e.nativeEvent.isComposing && e.nativeEvent.keyCode!==229){e.preventDefault();enter(entry,true);}}}/>
    </div></div>;
}

export function Tags({items}:{items?:string[]}) {
  return items?.length ? <ul className="story-tags" aria-label="剧本标签">{items.map(t=><li key={t}>{t}</li>)}</ul> : null;
}
