import { useEffect, useRef } from "react";
import { defaultAvatar, expressions } from "../shared/catalog.mjs";
import anchors from "./anchors.json";
import type { Avatar, Expression } from "./types";
const images = new Map<string, Promise<HTMLImageElement>>();
function image(name: string) {
  let result = images.get(name);
  if (!result) {
    result = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        images.delete(name);
        reject(Error("立绘素材加载失败"));
      };
      img.src = "/art/" + name + ".webp";
    });
    images.set(name, result);
  }
  return result;
}
// Landmarks use the 512px head plates. The left eye is nearer the viewer.
const heads = [
  { neck: [247, 479], near: 254, far: 389, eyeY: 297, nose: [352,345], mouth: [329,391] },
  { neck: [223, 479], near: 231, far: 377, eyeY: 295, nose: [341,343], mouth: [315,390] },
  { neck: [232, 480], near: 225, far: 367, eyeY: 299, nose: [339,345], mouth: [312,391] },
  { neck: [250, 474], near: 258, far: 389, eyeY: 299, nose: [356,345], mouth: [329,391] },
  { neck: [245, 474], near: 244, far: 385, eyeY: 298, nose: [352,344], mouth: [332,390] },
  { neck: [239, 474], near: 262, far: 404, eyeY: 298, nose: [369,345], mouth: [346,391] },
  // 6 号发型已下架：占位与默认发型一致，但该编号永不进入衣橱，avatar() 会先回退。
  { neck: [223, 479], near: 231, far: 377, eyeY: 295, nose: [341,343], mouth: [315,390] },
  // 7 侧编短辫（2026-12-06）：按 512×512 成品实测的肤区定标。
  { neck: [242, 479], near: 255, far: 389, eyeY: 298, nose: [363,344], mouth: [337,391] },
];
const skinOffsets = [[17,16,17], [0,0,0], [-31,-36,-38], [-77,-81,-80]];
// Exposed legs between the skirt hem and socks, in relative body-image coordinates.
const bareLegBands: Record<number, readonly [number, number]> = { 0: [.57,.89], 12: [.61,.78] };
const painted = new Map<string, HTMLCanvasElement>();
const skinMasks = new Map<number, HTMLCanvasElement>();

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// The iris is the neutral midtone between the charcoal lid and the ivory sclera.
// Keep the original alpha and restrict anti-aliasing to the rim of that midtone.
const eyeMasks = new WeakMap<HTMLImageElement, Float32Array>();
const eyeArt = new Map<string, HTMLCanvasElement>();
function coloredEyes(img:HTMLImageElement, index:number, color:string = defaultAvatar.eyeColor) {
  if (color.toLowerCase() === defaultAvatar.eyeColor) return img;
  const key = index+"/"+color;
  const hit = eyeArt.get(key);
  if (hit) return hit;
  const canvas=surface(img.naturalWidth,img.naturalHeight), ctx=canvas.getContext("2d")!;
  ctx.drawImage(img,0,0);
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height), raw=pixels.data, width=canvas.width;
  let mask=eyeMasks.get(img);
  if (!mask) {
    const n=width*canvas.height, seed=new Uint8Array(n);
    for (let i=0;i<n;i++) {
      const j=i*4, r=raw[j], g=raw[j+1], b=raw[j+2];
      if(raw[j+3]>180 && r>=91 && r<=110 && Math.max(r,g,b)-Math.min(r,g,b)<8) seed[i]=1;
    }
    // Only the two solid iris regions are eligible. Ignore isolated antialiased outline pixels.
    const regions:number[][]=[];
    for(let i=0;i<n;i++) if(seed[i]===1) {
      const group=[i]; seed[i]=2;
      for(let k=0;k<group.length;k++) for(const j of [group[k]-1,group[k]+1,group[k]-width,group[k]+width])
        if(seed[j]===1){seed[j]=2;group.push(j);}
      if(group.length>100) regions.push(group);
    }
    mask=new Float32Array(n);
    for(const region of regions.sort((a,b)=>b.length-a.length).slice(0,2)) {
      for(const i of region) {
        mask[i]=1;
        for(const j of [i-1,i+1,i-width,i+width]) {
          const r=raw[j*4];
          if(raw[j*4+3]>0) mask[j]=Math.max(mask[j],Math.max(0,Math.min(1,(r-52)/47,(226-r)/127)));
        }
      }
    }
    eyeMasks.set(img,mask);
  }
  const rgb=[1,3,5].map(k=>parseInt(color.slice(k,k+2),16));
  for(let i=0;i<mask.length;i++) if(mask[i]) {
    for(let ch=0;ch<3;ch++) raw[4*i+ch]+=mask[i]*(rgb[ch]-[99,98,98][ch]);
  }
  ctx.putImageData(pixels,0,0);
  if(eyeArt.size>47) eyeArt.delete(eyeArt.keys().next().value!);
  eyeArt.set(key,canvas); return canvas;
}
export function EyeSample({index,color}:{index:number;color:string}) {
  const ref=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    let live=true;
    image("face/eyes-"+index).then(img=>{
      if(!live || !ref.current)return;
      const ctx=ref.current.getContext("2d")!;
      ctx.clearRect(0,0,528,168);ctx.drawImage(coloredEyes(img,index,color),0,0,528,168);
    }).catch(()=>{});
    return ()=>{live=false;};
  },[index,color]);
  return <canvas ref={ref} aria-hidden="true" width={528} height={168}/>;
}

function tint(img: HTMLImageElement, look: Avatar, isHead: boolean) {
  const key = isHead ? `head/${look.hair}/${look.color}/${look.skin}` : `body/${look.outfit}/${look.skin}`;
  const cached = painted.get(key);
  if (cached) return cached;
  const canvas = surface(img.naturalWidth, img.naturalHeight);
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const raw = pixels.data;
  const mask = isHead && !skinMasks.has(look.hair) ? ctx.createImageData(canvas.width, canvas.height) : null;
  const hair = [1,3,5].map(start => parseInt(look.color.slice(start, start + 2), 16));
  const tone = skinOffsets[look.skin] || skinOffsets[1];
  const legs = bareLegBands[look.outfit];
  for (let i = 0; i < raw.length; i += 4) {
    if (!raw[i + 3]) continue;
    const red = raw[i], green = raw[i + 1], blue = raw[i + 2];
    const skin = red > 110 && red - green > 7 && green - blue > 3 && red - green < 66;
    if (isHead && mask && skin) mask.data[i+3] = raw[i+3];
    if (isHead && !skin && red < 155) {
      for (let c=0;c<3;c++) raw[i+c] = hair[c] + (red - 65) * 0.75;
    } else if (skin) {
      const x = (i / 4) % canvas.width / canvas.width, y = Math.floor(i / 4 / canvas.width) / canvas.height;
      if (isHead || (y > .34 && y < .68 && (x < .28 || x > .72)) || (legs && y > legs[0] && y < legs[1]))
        for (let c=0;c<3;c++) raw[i+c] += tone[c];
    }
  }
  ctx.putImageData(pixels, 0, 0);
  if (mask) {
    const exposed = surface(canvas.width, canvas.height);
    exposed.getContext("2d")!.putImageData(mask, 0, 0);
    skinMasks.set(look.hair, exposed);
  }
  if (painted.size >= 32) painted.delete(painted.keys().next().value!);
  painted.set(key, canvas);
  return canvas;
}

function composeHead(base: HTMLImageElement, parts: HTMLImageElement[], look: Avatar, mood: Expression) {
  const plate = tint(base, look, true);
  const canvas = surface(plate.width, plate.height);
  const ctx = canvas.getContext("2d")!;
  const land = heads[look.hair];
  const scale = (land.far - land.near) / 139;
  const left = land.near - 63 * scale;
  const browLift = { 平静: 0, 微笑: -2, 担忧: -5, 惊讶: -12, 坚定: 4 }[mood];
  ctx.drawImage(parts[0], left, land.eyeY - 41 + browLift - 42 * scale, 264 * scale, 84 * scale);
  ctx.drawImage(coloredEyes(parts[1],look.eyes,look.eyeColor), left, land.eyeY - 42 * scale, 264 * scale, 84 * scale);
  const place = (part: HTMLImageElement, center: number[], width: number) => {
    const height = width * part.naturalHeight / part.naturalWidth;
    ctx.drawImage(part, center[0] - width/2, center[1] - height/2, width, height);
  };
  place(parts[2], land.nose, [16,15,21][look.nose]);
  place(parts[3], land.mouth, (mood === "惊讶" ? [22,24,18] : [32,38,26])[look.mouth]);
  // Clip only the feature layer to exposed skin. The fringe naturally covers the far brow and eye.
  ctx.globalCompositeOperation = "destination-in";
  ctx.drawImage(skinMasks.get(look.hair)!, 0, 0);
  ctx.globalCompositeOperation = "destination-over";
  ctx.drawImage(plate, 0, 0);
  return canvas;
}
function headParts(look: Avatar, expression: Expression) {
  const emotion = Math.max(0, expressions.indexOf(expression));
  const mouth = "face/mouth-" + look.mouth + (emotion ? "-" + emotion : "");
  return Promise.all([image("head-" + look.hair), image("face/brow-" + look.brow),
    image("face/eyes-" + look.eyes), image("face/nose-" + look.nose), image(mouth)]);
}

const headBounds = new WeakMap<HTMLImageElement, [number, number, number, number]>();
export function HeadSample({look}: {look: Avatar}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    headParts(look,"平静").then(([head,...parts]) => {
      if (!active || !ref.current) return;
      const layer = composeHead(head,parts,look,"平静");
      let bounds = headBounds.get(head);
      if (!bounds) {
        const {width:w,height:h} = layer;
        const raw = layer.getContext("2d")!.getImageData(0,0,w,h).data;
        let left=w, top=h, right=0, bottom=0;
        for (let i=3; i<raw.length; i+=4) if (raw[i]>64) {
          const x=(i>>2)%w, y=Math.floor((i>>2)/w);
          left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);
        }
        bounds=[left,top,right-left+1,bottom-top+1];headBounds.set(head,bounds);
      }
      const [x,y,w,h]=bounds, scale=224/Math.max(w,h), ctx=ref.current.getContext("2d")!;
      ctx.clearRect(0,0,256,256);
      ctx.drawImage(layer,x,y,w,h,(256-w*scale)/2,(256-h*scale)/2,w*scale,h*scale);
    }).catch(()=>{});
    return () => {active=false;};
  },[look]);
  return <canvas className="head-sample" ref={ref} width={256} height={256} aria-hidden="true"/>;
}

export function Portrait({ look, expression = "平静" }: { look: Avatar; expression?: Expression }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    Promise.all([headParts(look,expression),image("outfit-" + look.outfit)])
      .then(([[head,...parts],body]) => {
        if (!active || !ref.current) return;
        ref.current.setAttribute("aria-label", "角色立绘");
        const g = ref.current.getContext("2d")!;
        g.setTransform(2, 0, 0, 2, 0, 0);
        g.clearRect(0, 0, 360, 690);
        const { left, front, right, seat } = anchors[look.outfit];
        const stature = look.gender === "女" ? 0.94 : 1;
        const headSize = 218 * stature;
        const headScale = headSize / 512;
        const bodyHeight = 475 * stature;
        const bodyScaleY = bodyHeight / body.naturalHeight;
        const bodyScaleX =
          bodyScaleY *
          (look.gender === "女" ? 0.99 : 1.065);
        const collarTop = 675 - bodyHeight;
        const bodyLeft = 180 - ((left[0] + right[0]) / 2) * bodyScaleX;
        const [neckX, neckY] = heads[look.hair].neck;
        // The neck meets the torso above the shoulders; an asymmetric lapel can open farther forward.
        const neckCenter = bodyLeft + seat[0] * bodyScaleX;
        const headLeft = neckCenter - neckX * headScale;
        const neckBase = collarTop + seat[1] * bodyScaleY;
        const headTop = neckBase - neckY * headScale;
        const headLayer = composeHead(head, parts, look, expression);
        g.drawImage(headLayer, headLeft, headTop, headSize, headSize);
        g.drawImage(
          tint(body, look, false),
          bodyLeft,
          collarTop,
          body.naturalWidth * bodyScaleX,
          bodyHeight,
        );
        // The back of the collar sits behind the neck. The front edge covers its base.
        g.save();
        g.beginPath();
        g.moveTo(bodyLeft + left[0] * bodyScaleX, collarTop - 2);
        g.lineTo(bodyLeft + left[0] * bodyScaleX, collarTop + left[1] * bodyScaleY);
        g.lineTo(
          bodyLeft + front[0] * bodyScaleX,
          collarTop + front[1] * bodyScaleY,
        );
        g.lineTo(
          bodyLeft + right[0] * bodyScaleX,
          collarTop + right[1] * bodyScaleY,
        );
        g.lineTo(bodyLeft + right[0] * bodyScaleX, collarTop - 2);
        g.closePath();
        g.clip();
        g.drawImage(headLayer, headLeft, headTop, headSize, headSize);
        g.restore();
      })
      .catch(() => {
        if (active && ref.current)
          ref.current.setAttribute("aria-label", "立绘加载失败");
      });
    return () => {
      active = false;
    };
  }, [look, expression]);
  return (
    <canvas
      ref={ref}
      className="portrait"
      width={720}
      height={1380}
      role="img"
      aria-label="角色立绘"
    />
  );
}
