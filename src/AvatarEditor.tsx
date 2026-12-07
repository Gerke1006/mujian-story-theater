import { useRef, useState } from "react";
import { hairs, outfits, expressions, faceOptions, wardrobeFor, dressForGender } from "../shared/catalog.mjs";
import { Portrait, EyeSample, HeadSample } from "./Portrait";
import type { Avatar, Expression } from "./types";

const eyePalette = [["石墨","#636262"],["栗棕","#775942"],["琥珀","#a28345"],["雾蓝","#57758a"],["苔绿","#657d69"],["烟紫","#83708b"]];
const tabs = ["发型", "服装", "五官与表情"] as const;
const features = [["brow","眉形"],["eyes","眼形"],["nose","鼻形"],["mouth","嘴形"]] as const;
const skinNames = ["瓷白", "暖杏", "小麦", "深棕"];
const skinColors = ["#f2dfd1", "#dec5b1", "#b79981", "#94735f"];
const hairColors = ["#343f48", "#636171", "#827165", "#b9b7bd", "#6f5564", "#526963"];

export function AvatarEditor({ look, change, name = "我的自设" }: { look: Avatar; change: (look: Avatar) => void; name?: string }) {
  const [tab, setTab] = useState<(typeof tabs)[number]>("发型");
  const [zoom, setZoom] = useState(false);
  const [mood, setMood] = useState<Expression>("平静");
  const wardrobe = wardrobeFor(look.gender);
  const worn = useRef<Record<string, Pick<Avatar,"hair"|"outfit">>>({});
  function switchGender(gender:string) {
    if (gender === look.gender) return;
    const current = dressForGender(look, look.gender);
    worn.current[look.gender] = { hair:current.hair, outfit:current.outfit };
    change({...dressForGender(look,gender), ...worn.current[gender]});
  }
  const selectTab = (next: typeof tab) => { setTab(next); setZoom(next === "五官与表情"); };
  return <div className="wardrobe">
    <figure className={"fitting-room" + (zoom ? " face-view" : "")}>
      <Portrait look={look} expression={mood} />
      <figcaption><strong>{name || "未命名角色"}</strong><div className="camera-controls" aria-label="预览距离">
        <button aria-pressed={!zoom} onClick={() => setZoom(false)}>全身</button>
        <button aria-pressed={zoom} onClick={() => setZoom(true)}>面部</button>
      </div></figcaption>
    </figure>
    <div className="wardrobe-panel">
      <div className="body-options">
        <fieldset><legend>性别</legend><div className="body-buttons">{["男","女"].map(gender =>
          <button key={gender} aria-pressed={look.gender === gender} onClick={() => switchGender(gender)}>{gender}性</button>)}</div></fieldset>
        <fieldset><legend>肤色</legend><div className="color-picks">{skinNames.map((label, i) =>
          <button key={label} aria-label={label} title={label} aria-pressed={look.skin === i}
            style={{backgroundColor: skinColors[i]}} onClick={() => change({...look, skin:i})}/>)}</div></fieldset>
      </div>
      <div className="wardrobe-tabs" aria-label="造型分类">{tabs.map(title =>
        <button key={title} aria-pressed={tab === title} onClick={() => selectTab(title)}>{title}</button>)}</div>
      {tab === "五官与表情" ? <div className="component-list">
        {features.map(([key,label]) => <fieldset key={key}><legend>{label}</legend><div className="component-picks">
          {faceOptions[key].map((title, i) => <button key={title} aria-label={title} aria-pressed={look[key] === i} onClick={() => change({...look, [key]:i})}>
            <span className={"part-sample "+key}>{key==="eyes" ? <EyeSample index={i} color={look.eyeColor}/> : <img src={"/art/face/"+key+"-"+i+".webp"} alt=""/>}</span>
          </button>)}
        </div></fieldset>)}
        <fieldset className="iris-options"><legend>瞳色</legend><div className="color-picks">
          {eyePalette.map(([name,color])=><button key={color} aria-label={name+"瞳色"} title={name} aria-pressed={look.eyeColor===color}
            style={{backgroundColor:color}} onClick={()=>change({...look,eyeColor:color})}/>)}
          <label className="custom-dye">自选<input type="color" aria-label="自选瞳色" value={look.eyeColor} onChange={e=>change({...look,eyeColor:e.target.value})}/></label>
        </div></fieldset>
        <label className="mood-select">表情预览<select aria-label="表情预览" value={mood} onChange={e => setMood(e.target.value as Expression)}>
          {expressions.map(title => <option key={title}>{title}</option>)}</select></label>
      </div> : <>
        <div className={"swatch-grid " + (tab === "发型" ? "hair-grid" : "outfit-grid")}>
          {(tab === "发型" ? wardrobe.hair : wardrobe.outfit).map(i => {
            const hair = tab === "发型", key = hair ? "hair" : "outfit";
            const title = (hair ? hairs : outfits)[i];
            return <button key={key+i} aria-label={title} aria-pressed={look[key] === i} onClick={() => change({...look, [key]:i})}>
              <span className="swatch-art" aria-hidden="true">{hair ? <HeadSample look={{ ...look, hair:i }}/> : <img src={"/art/outfit-"+i+".webp"} alt=""/>}</span>
            </button>;
          })}
        </div>
        {tab === "发型" && <fieldset className="dye-palette"><legend>发色</legend><div className="color-picks">
          {hairColors.map((color, i) => <button key={color} title={["墨蓝","烟紫","栗棕","银灰","灰玫瑰","冷杉"][i]}
            aria-label={["墨蓝","烟紫","栗棕","银灰","灰玫瑰","冷杉"][i]} aria-pressed={look.color.toLowerCase() === color}
            style={{backgroundColor:color}} onClick={() => change({...look, color})}/>)}
          <label className="custom-dye">自选<input type="color" aria-label="自选发色" value={look.color} onChange={e => change({...look, color:e.target.value})}/></label>
        </div></fieldset>}
      </>}
    </div>
  </div>;
}
