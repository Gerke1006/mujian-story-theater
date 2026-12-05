import { useEffect, useRef } from "react";
import anchors from "./anchors.json";
import type { Avatar } from "./types";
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
const heads = [
  {
    neck: [247, 477],
    eyes: [303, 296],
    brow: [302, 254],
    nose: [353, 344],
    mouth: [329, 390],
  },
  {
    neck: [223, 477],
    eyes: [291, 294],
    brow: [292, 252],
    nose: [340, 345],
    mouth: [315, 389],
  },
  {
    neck: [222, 480],
    eyes: [284, 295],
    brow: [286, 251],
    nose: [339, 346],
    mouth: [311, 392],
  },
  {
    neck: [248, 472],
    eyes: [306, 298],
    brow: [306, 257],
    nose: [359, 343],
    mouth: [329, 390],
  },
  {
    neck: [245, 476],
    eyes: [300, 293],
    brow: [301, 257],
    nose: [352, 343],
    mouth: [331, 389],
  },
  {
    neck: [236, 473],
    eyes: [315, 294],
    brow: [315, 250],
    nose: [373, 343],
    mouth: [346, 390],
  },
];
const skinOffsets = [
  [17, 16, 17],
  [0, 0, 0],
  [-31, -36, -38],
  [-77, -81, -80],
];
const hairMasks = new Map<string, Uint8Array>();

// Follow connected hair pigment from the crown, including bangs crossing the face.
function hairMask(key: string, pixels: ImageData, style: number) {
  const existing = hairMasks.get(key);
  if (existing) return existing;
  const { width, height, data } = pixels;
  // Eye ink sometimes touches a fringe. Protect each eye separately.
  const eyes = [
    [254, 296, 57, 34, 389, 299, 32, 29],
    [231, 294, 61, 30, 377, 297, 33, 26],
    [226, 297, 65, 29, 369, 302, 27, 25],
    [258, 298, 55, 30, 389, 302, 30, 26],
    [242, 294, 59, 31, 385, 297, 32, 29],
    [261, 294, 58, 32, 407, 298, 32, 29],
  ][style];
  const mask = new Uint8Array(width * height);
  const queue = new Int32Array(mask.length);
  let read = 0,
    write = 0;
  function visit(i: number) {
    if (mask[i] || i < 0 || i >= mask.length) return;
    const k = i * 4;
    const r = data[k],
      g = data[k + 1],
      b = data[k + 2];
    if (
      data[k + 3] < 8 ||
      r >= 140 ||
      Math.abs(r - g) > 8 ||
      Math.abs(g - b) > 7
    )
      return;
    const x = i % width,
      y = Math.floor(i / width);
    for (const at of [0, 4]) {
      if (
        ((x - eyes[at]) / eyes[at + 2]) ** 2 +
          ((y - eyes[at + 1]) / eyes[at + 3]) ** 2 <=
        1
      )
        return;
    }
    mask[i] = 1;
    queue[write++] = i;
  }
  for (let i = 0; i < width * Math.floor(height * 0.4); i++) visit(i);
  while (read < write) {
    const i = queue[read++];
    if (i % width) visit(i - 1);
    if (i % width !== width - 1) visit(i + 1);
    visit(i - width);
    visit(i + width);
  }
  hairMasks.set(key, mask);
  return mask;
}
function layer(img: HTMLImageElement, look: Avatar, isHead: boolean) {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const pixels = g.getImageData(0, 0, c.width, c.height),
    raw = pixels.data;
  const rgb = [1, 3, 5].map((n) => parseInt(look.color.slice(n, n + 2), 16)),
    tone = skinOffsets[look.skin],
    land = heads[look.hair];
  const mask = isHead ? hairMask(img.src, pixels, look.hair) : undefined;
  for (let i = 0; i < raw.length; i += 4) {
    if (raw[i + 3] < 2) continue;
    const r = raw[i],
      green = raw[i + 1],
      b = raw[i + 2],
      x = (i / 4) % c.width,
      y = Math.floor(i / 4 / c.width);
    const hand =
      y > c.height * 0.34 &&
      y < c.height * 0.68 &&
      (x < c.width * 0.28 || x > c.width * 0.72);
    const lowerLeg =
      look.outfit === 0 && y > c.height * 0.57 && y < c.height * 0.89;
    if (mask?.[i / 4]) {
      for (let j = 0; j < 3; j++) raw[i + j] = rgb[j] + (r - 65) * 0.75;
    } else if (
      (isHead || hand || lowerLeg) &&
      r > 110 &&
      r - green > 7 &&
      green - b > 3 &&
      r - green < 66
    ) {
      for (let j = 0; j < 3; j++) raw[i + j] += tone[j];
    }
  }
  if (isHead) {
    // Independently reshape each baked feature inside its own feathered region.
    const source = new Uint8ClampedArray(raw);
    const features: [number, number[], number, number, number, number][] = [
      [look.brow, land.brow, 120, 20, 1, 0.35],
      [look.eyes, land.eyes, 124, 30, 1, 0.5],
      [look.nose, land.nose, 23, 26, 0.55, 1.16],
      [look.mouth, land.mouth, 37, 15, 1.3, 0.8],
    ];
    for (const [enabled, [cx, cy], rx, ry, sx, sy] of features) {
      if (!enabled) continue;
      for (let y = Math.max(0, cy - ry); y < cy + ry; y++)
        for (let x = Math.max(0, cx - rx); x < cx + rx; x++) {
          const dx = x - cx,
            dy = y - cy,
            weight = Math.max(0, 1 - (dx / rx) ** 4 - (dy / ry) ** 4);
          const shift =
            rx === 37 ? (dx / rx) ** 2 * 8 : rx === 120 ? (dx / rx) * 5 : 0;
          const xx = Math.round(x + dx * (1 / sx - 1) * weight),
            yy = Math.round(y + (dy * (1 / sy - 1) + shift) * weight);
          const from = (yy * c.width + xx) * 4,
            to = (y * c.width + x) * 4;
          for (let j = 0; j < 4; j++) raw[to + j] = source[from + j];
        }
    }
  }
  g.putImageData(pixels, 0, 0);
  return c;
}
export function Portrait({ look }: { look: Avatar }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let active = true;
    Promise.all([image("head-" + look.hair), image("outfit-" + look.outfit)])
      .then(([head, body]) => {
        if (!active || !ref.current) return;
        const g = ref.current.getContext("2d")!;
        g.clearRect(0, 0, 360, 690);
        const a = anchors[look.outfit],
          size = 218,
          neck = heads[look.hair].neck,
          collar = 200,
          h = 475,
          w =
            h *
            a.aspect *
            (look.gender === "男" ? 1.065 : look.gender === "女" ? 0.945 : 1);
        g.drawImage(
          layer(head, look, true),
          180 - (neck[0] * size) / 512,
          collar + 7 - (neck[1] * size) / 512,
          size,
          size,
        );
        g.drawImage(layer(body, look, false), 180 - w * a.x, collar, w, h);
      })
      .catch(() => {
        if (active && ref.current)
          ref.current.setAttribute("aria-label", "立绘加载失败");
      });
    return () => {
      active = false;
    };
  }, [look]);
  return (
    <canvas
      ref={ref}
      className="portrait"
      width={360}
      height={690}
      role="img"
      aria-label="角色立绘"
    />
  );
}
