import { useEffect, useRef } from "react";
import { expressions, poses, poseFiles, portraitParts, portraitWardrobeFor } from "../shared/catalog.mjs";
import { mouthShapes, speechFrames } from "../shared/performance.mjs";
import anchors from "./anchors.json";
import type { Avatar, Expression, Pose } from "./types";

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

function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

const skinTones = [[12, 13, 15], [0, 0, 0], [-31, -36, -38], [-77, -81, -80]];
const masks = new WeakMap<HTMLImageElement, Uint8ClampedArray>();
const dyedImages = new Map<string, HTMLCanvasElement>();
const zero = [0, 0, 0];
const colorDelta = (target: string, native: string) =>
  [1, 3, 5].map(start => parseInt(target.slice(start, start + 2), 16) - parseInt(native.slice(start, start + 2), 16));

function dye(
  art: HTMLImageElement,
  mask: HTMLImageElement | null,
  adjustments: number[][],
  key: string,
) {
  if (adjustments.every(channels => channels.every(value => value === 0))) return art;
  const cached = dyedImages.get(key);
  if (cached) return cached;
  const canvas = surface(art.naturalWidth, art.naturalHeight);
  const ctx = canvas.getContext("2d")!;
  let zones = mask ? masks.get(mask) : undefined;
  if (mask && !zones) {
    ctx.drawImage(mask, 0, 0);
    zones = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    masks.set(mask, zones);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  ctx.drawImage(art, 0, 0);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const [hair, iris, skin] = adjustments;
  // The mask records coverage for hair, irises and skin in its RGB channels.
  for (let i = 0; i < pixels.data.length; i += 4) {
    if (!pixels.data[i + 3]) continue;
    for (let c = 0; c < 3; c++) {
      pixels.data[i + c] += zones
        ? (zones[i] * hair[c] + zones[i + 1] * iris[c] + zones[i + 2] * skin[c]) / 255
        : hair[c];
    }
  }
  ctx.putImageData(pixels, 0, 0);
  if (dyedImages.size >= 48) dyedImages.delete(dyedImages.keys().next().value!);
  dyedImages.set(key, canvas);
  return canvas;
}

type Point = number[];
type HeadPlacement = { mouth: Point; neck: Point; neckLayerY: number };
type PoseTemplate = { neck: Point; headAngle: number; floor: number };
type OutfitFrame = { collar: Point; soleY: number; foreground?: number[]; rearCollar?: number[] };
type Patch = { image: HTMLCanvasElement; x: number; y: number };
type OutfitPicture = {
  body: HTMLCanvasElement | HTMLImageElement;
  template: PoseTemplate;
  frame: OutfitFrame;
  widthScale: number;
  foreground?: Patch;
  rearCollar?: Patch;
  pose: Pose;
};
const headModels: Record<string, HeadPlacement> = anchors.models;
const poseTemplates: Record<string, Record<string, PoseTemplate>> = anchors.poseTemplates;
const outfitFrames: Record<number, Record<string, OutfitFrame | undefined>> = anchors.outfitFrames;
const widthScales: Partial<Record<number, number>> = anchors.outfitWidthScales;
export const outfitWidthScale = (id: number) => widthScales[id] ?? 1;

function maskPatch(source: HTMLImageElement, [x, y, width, height]: number[], channel: 0 | 1): Patch {
  const image = surface(width, height);
  const ctx = image.getContext("2d")!;
  ctx.drawImage(source, x, y, width, height, 0, 0, width, height);
  const pixels = ctx.getImageData(0, 0, width, height);
  for (let i = 0; i < pixels.data.length; i += 4) pixels.data[i + 3] = pixels.data[i + channel];
  ctx.putImageData(pixels, 0, 0);
  return { image, x, y };
}

function skinCover(cover: HTMLImageElement, skin: number[]) {
  if (skin.every(value => !value)) return cover;
  const recoloredCover = surface(cover.naturalWidth, cover.naturalHeight);
  const coverCtx = recoloredCover.getContext("2d")!;
  coverCtx.drawImage(cover, 0, 0);
  const fill = coverCtx.getImageData(0, 0, recoloredCover.width, recoloredCover.height);
  for (let i = 0; i < fill.data.length; i += 4) {
    if (!fill.data[i + 3]) continue;
    for (let c = 0; c < 3; c++) fill.data[i + c] += skin[c];
  }
  coverCtx.putImageData(fill, 0, 0);
  return recoloredCover;
}

function drawMouth(ctx: CanvasRenderingContext2D, mouth: HTMLImageElement, [x,y]: Point, width: number) {
  const height = width * mouth.naturalHeight / mouth.naturalWidth;
  ctx.drawImage(mouth, x - width / 2, y - height / 2, width, height);
}

async function facePictures(look: Avatar, expression: Expression, animating = false) {
  const native = portraitWardrobeFor(look.gender);
  const id = "rig/" + native.model;
  const skin = skinTones[look.skin] ?? skinTones[1];
  const emotion = Math.max(0, expressions.indexOf(expression));
  const eyesPath = id + "-eyes-" + emotion;
  const [art, mask, lips, expressionParts] = await Promise.all([
    image(id + "-face"), image(id + "-face-dyes"),
    animating || emotion ? image(id + "-lips").catch(() => null) : null,
    emotion ? Promise.all([image(id + "-features"), image(eyesPath), image(eyesPath + "-dyes"),
      image("face/expression-" + emotion)]).catch(() => null) : null,
  ]);
  const head = dye(art, mask, [zero, colorDelta(look.eyeColor, native.eyeColor), skin],
    id + "/" + look.eyeColor + "/" + look.skin);
  if (!lips) return { rest: head, open: head };

  const lipCover = skinCover(lips, skin);
  const layers = surface(art.naturalWidth, art.naturalHeight);
  const ctx = layers.getContext("2d")!;
  function composite() {
    ctx.save();
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(art, 0, 0);
    ctx.restore();
    const frame = surface(layers.width, layers.height);
    const frameContext = frame.getContext("2d")!;
    frameContext.drawImage(head, 0, 0);
    frameContext.drawImage(layers, 0, 0);
    return frame;
  }
  function placeFeatures() {
    ctx.clearRect(0, 0, layers.width, layers.height);
    ctx.drawImage(lipCover, 0, 0);
    if (expressionParts) {
      const [cover, eyes, eyesMask] = expressionParts;
      ctx.drawImage(skinCover(cover, skin), 0, 0);
      ctx.drawImage(dye(eyes, eyesMask, [zero, colorDelta(look.eyeColor, native.eyeColor), zero],
        eyesPath + "/" + look.eyeColor), 0, 0);
    }
  }
  placeFeatures();
  const open = composite();
  if (!expressionParts) return { rest: head, open };
  placeFeatures();
  drawMouth(ctx, expressionParts[3], headModels[native.model].mouth, emotion === 3 ? 19 : 26);
  const rest = composite();
  return { rest, open };
}

function hairPictures(look: Avatar) {
  const model = portraitWardrobeFor(look.gender);
  const load = async (id: number) => {
    const path = "rig/hair-" + id;
    const [back, front] = await Promise.all([image(path + "-back"), image(path + "-front")]);
    const color = colorDelta(look.color, model.color);
    return {
      back: dye(back, null, [color, zero, zero], path + "-back/" + look.color),
      front: dye(front, null, [color, zero, zero], path + "-front/" + look.color),
    };
  };
  return load(look.hair).catch(error => {
    const fallback = model.hair[0];
    if (look.hair === fallback) throw error;
    return load(fallback);
  });
}

async function outfitPicture(look: Avatar, pose: Pose): Promise<OutfitPicture> {
  const model = portraitWardrobeFor(look.gender);
  const key = poseFiles[poses.indexOf(pose)]?.slice(1) || "standing";
  const frame = outfitFrames[look.outfit]?.[key];
  if (!frame) {
    if (key !== "standing") return outfitPicture(look, "站立");
    if (look.outfit === model.outfit[0]) throw Error("缺少服装站姿坐标");
    return outfitPicture({ ...look, outfit: model.outfit[0] }, "站立");
  }
  const id = "outfit-" + look.outfit + (key === "standing" ? "" : "-" + key);
  const assets = await Promise.all([image(id), image(id + "-dyes")]).catch(error => {
    if (key !== "standing") return null;
    const outfit = model.outfit[0];
    if (outfit === look.outfit) throw error;
    return outfitPicture({ ...look, outfit }, "站立");
  });
  if (!assets) return outfitPicture(look, "站立");
  if (!Array.isArray(assets)) return assets;
  const [art, mask] = assets;
  const body = dye(art, mask, [zero, zero, skinTones[look.skin] ?? skinTones[1]], id + "/" + look.skin);
  let foreground: OutfitPicture["foreground"];
  if (frame.foreground) {
    const { image: coverage, x, y } = maskPatch(mask, frame.foreground, 0);
    const { width, height } = coverage;
    const hand = surface(width, height);
    const ctx = hand.getContext("2d")!;
    ctx.drawImage(body, x, y, width, height, 0, 0, width, height);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(coverage, 0, 0);
    foreground = { image: hand, x, y };
  }
  return {
    body,
    template: poseTemplates[model.model][key],
    frame,
    widthScale: outfitWidthScale(look.outfit),
    foreground,
    rearCollar: frame.rearCollar ? maskPatch(mask, frame.rearCollar, 1) : undefined,
    pose: key === "standing" ? "站立" : pose,
  };
}

export function HeadSample({ look: saved }: { look: Avatar }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    const look = portraitParts(saved);
    Promise.all([facePictures(look, "平静"), hairPictures(look)]).then(([{ rest: head }, hair]) => {
      if (!active || !ref.current) return;
      const ctx = ref.current.getContext("2d")!;
      const [width, height] = anchors.headCanvas;
      const scale = 244 / width;
      const w = width * scale;
      const h = height * scale;
      const x = (256 - w) / 2;
      const y = 128 - headModels[portraitWardrobeFor(look.gender).model].neck[1] * scale * .62;
      ctx.clearRect(0, 0, 256, 256);
      ctx.drawImage(hair.back, x, y, w, h);
      ctx.drawImage(head, x, y, w, h);
      ctx.drawImage(hair.front, x, y, w, h);
    }).catch(() => {
      if (active) ref.current?.getContext("2d")?.clearRect(0, 0, 256, 256);
    });
    return () => { active = false; };
  }, [saved]);
  return <canvas className="head-sample" ref={ref} width={256} height={256} aria-hidden="true" />;
}

type Speech = { key: string; text: string };
type MouthShape = (typeof mouthShapes)[number];
export function Portrait({ look: saved, expression = "平静", pose = "站立", speech }: {
  look: Avatar;
  expression?: Expression;
  pose?: Pose;
  speech?: Speech;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const lastSpeech = useRef<string | undefined>(undefined);
  const speechKey = speech?.key;
  const text = speech?.text;
  useEffect(() => {
    let active = true;
    let request = 0;
    let settle: Animation | undefined;
    const look = portraitParts(saved);
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const frames = text && speechKey !== lastSpeech.current && !reducedMotion.matches ? speechFrames(text) : [];
    const animate = frames.some(frame => frame.shape);
    Promise.all([
      facePictures(look, expression, animate),
      hairPictures(look),
      outfitPicture(look, pose),
      animate ? Promise.all(mouthShapes.map(shape => image("face/voice-" + shape))).catch(() => []) : [],
    ]).then(([face, hair, layer, mouths]) => {
      const canvas = ref.current;
      if (!active || !canvas) return;
      const output = canvas.getContext("2d")!;
      const { mouth: [mx, my], neck: [nx, ny], neckLayerY } = headModels[portraitWardrobeFor(look.gender).model];
      const { neck: [collarX, collarY], floor, headAngle } = layer.template;
      const { collar: [sourceX, sourceY], soleY } = layer.frame;
      const placement = new DOMMatrix([1.44, 0, 0, 1.44, 176, 25]);
      const headPlacement = placement.translate(collarX, collarY).rotate(headAngle);
      const bodyPlacement = placement.translate(collarX, collarY)
        .scale(layer.widthScale, (floor - collarY) / (soleY - sourceY)).translate(-sourceX, -sourceY);
      const [headWidth, headHeight] = anchors.headCanvas;
      const neckTop = neckLayerY - 2;
      let neckInCollar: Patch | undefined;
      if (layer.rearCollar) {
        const { image: opening, x, y } = layer.rearCollar;
        const neck = surface(opening.width, opening.height);
        const ctx = neck.getContext("2d")!;
        // Map the head into the cropped collar's coordinates before applying its coverage mask.
        const collarPlacement = new DOMMatrix().translate(-x, -y)
          .multiply(bodyPlacement.inverse()).multiply(headPlacement);
        ctx.setTransform(collarPlacement);
        ctx.drawImage(face.rest, 0, neckTop, headWidth, headHeight - neckTop,
          -nx, neckTop - ny, headWidth, headHeight - neckTop);
        ctx.resetTransform();
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(opening, 0, 0);
        neckInCollar = { image: neck, x, y };
      }
      if (canvas.dataset.pose && canvas.dataset.pose !== layer.pose && !reducedMotion.matches) {
        settle = canvas.animate([{ translate: "0 2px" }, { translate: "0 0" }],
          { duration: 120, easing: "ease-out" });
      }
      canvas.setAttribute("aria-label", "角色立绘");
      canvas.dataset.pose = layer.pose;
      const speaking = animate && mouths.length > 0 && face.open !== face.rest;
      function paint(shape: MouthShape | null) {
        const ctx = output;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas!.width, canvas!.height);
        const portrait = shape ? face.open : face.rest;
        ctx.setTransform(headPlacement);
        ctx.drawImage(hair.back, -nx, -ny);
        ctx.drawImage(portrait, 0, neckTop, headWidth, headHeight - neckTop,
          -nx, neckTop - ny, headWidth, headHeight - neckTop);
        ctx.setTransform(bodyPlacement);
        ctx.drawImage(layer.body, 0, 0);
        if (neckInCollar) ctx.drawImage(neckInCollar.image, neckInCollar.x, neckInCollar.y);
        ctx.setTransform(headPlacement);
        ctx.drawImage(portrait, 0, 0, headWidth, neckLayerY, -nx, -ny, headWidth, neckLayerY);
        if (shape) drawMouth(ctx, mouths[mouthShapes.indexOf(shape)], [mx - nx, my - ny],
          shape === "round" ? 11 : shape === "wide" ? 24 : 20);
        ctx.drawImage(hair.front, -nx, -ny);
        if (layer.foreground) {
          const { image: hand, x, y } = layer.foreground;
          ctx.setTransform(bodyPlacement);
          ctx.drawImage(hand, x, y);
        }
        canvas!.dataset.mouth = shape ?? "rest";
      }
      paint(null);
      if (speechKey) lastSpeech.current = speechKey;
      if (!speaking || reducedMotion.matches) return;
      let started: number | undefined;
      let index = 0;
      let drawn: MouthShape | null = null;
      function tick(now: number) {
        started ??= now;
        const elapsed = now - started;
        while (index < frames.length && elapsed >= frames[index].end) index++;
        const next = !reducedMotion.matches ? frames[index]?.shape ?? null : null;
        if (next !== drawn) paint(drawn = next);
        if (!reducedMotion.matches && index < frames.length) request = requestAnimationFrame(tick);
      }
      request = requestAnimationFrame(tick);
    }).catch(() => {
      const canvas = ref.current;
      if (!active || !canvas) return;
      const ctx = canvas.getContext("2d")!;
      ctx.resetTransform();
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      delete canvas.dataset.pose;
      delete canvas.dataset.mouth;
      canvas.setAttribute("aria-label", "立绘加载失败");
    });
    return () => { active = false; cancelAnimationFrame(request); settle?.cancel(); };
  }, [saved, expression, pose, speechKey, text]);

  return <canvas ref={ref} className="portrait" width={880} height={1380}
    role="img" aria-label="角色立绘" />;
}
