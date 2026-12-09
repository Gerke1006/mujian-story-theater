import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { defaultAvatar, expressions, poseFiles, portraitLibraryReady, portraitParts, portraitWardrobeFor, themes } from "../shared/catalog.mjs";
import { mouthShapes, speechFrames } from "../shared/performance.mjs";

test("随仓库分发的场景和界面素材可读取，角色素材与衣橱发布状态相符", async () => {
  const art = new URL("../public/art/", import.meta.url);
  const anchors = JSON.parse(await readFile(new URL("../src/anchors.json", import.meta.url), "utf8"));
  const standardLayers = new Set();
  const frames = new Map();
  const dimensions = new Map();
  const files = new Set([
    ...themes.flatMap(t => t.scenes.map((_, i) => t.id + "-" + i)),
    ...["atelier", "bag", "casebook", "journal", "people", "settings",
      "workspace-people", "workspace-scripts",
      "chapter-props", "chapter-roles", "chapter-world",
      "cover-props", "cover-roles", "cover-supplement", "cover-world"].map(s => "ui/" + s),
  ]);
  const portraits = [
    ...expressions.slice(1).map((_, i) => "face/expression-" + (i + 1)),
    ...mouthShapes.map(shape => "face/voice-" + shape),
    ...["男", "女"].flatMap(gender => {
      const { model, hair, outfit } = portraitWardrobeFor(gender);
      const head = anchors.models[model];
      const [width, height] = anchors.headCanvas;
      const faceLayers = ["face", "face-dyes", "features", "lips",
        ...expressions.slice(1).flatMap((_, i) => ["eyes-" + (i + 1), "eyes-" + (i + 1) + "-dyes"]),
      ].map(name => "rig/" + model + "-" + name);
      const hairLayers = hair.flatMap(id => ["back", "front"].map(layer => "rig/hair-" + id + "-" + layer));
      for (const name of [...faceLayers, ...hairLayers]) standardLayers.add(name);
      const bodies = outfit.flatMap(i => poseFiles.map(pose => "outfit-" + i + pose));
      if (portraitLibraryReady) {
        assert.ok(outfit.includes(head.standingOutfit));
        for (const name of ["mouth", "neck", "crown", "ear", "chin"]) {
          const [x, y] = head[name];
          assert.ok(x >= 0 && x < width && y >= 0 && y < height, model + " " + name);
        }
        assert.deepEqual(Object.keys(anchors.poseTemplates[model]), poseFiles.map(suffix => suffix.slice(1) || "standing"));
      }
      if (portraitLibraryReady) for (const id of outfit) {
        for (const suffix of poseFiles) {
          const key = suffix.slice(1) || "standing";
          const name = "outfit-" + id + suffix;
          const frame = anchors.outfitFrames[id]?.[key];
          assert.ok(frame?.collar.length === 2, "需要领口坐标 " + name);
          assert.ok([...frame.collar, frame.soleY].every(Number.isFinite));
          assert.ok(frame.soleY > frame.collar[1], name);
          if (key === "think" || key === "cover") {
            assert.equal(frame.foreground?.length, 4, "需要前置手区域 " + name);
          }
          frames.set(name, frame);
          frames.set(name + "-dyes", frame);
        }
      }
      return [...faceLayers, ...hairLayers, ...bodies, ...bodies.map(name => name + "-dyes")];
    }),
  ];
  if (portraitLibraryReady) for (const name of portraits) files.add(name);
  const entries = await readdir(art, { recursive: true });
  const unusedPortraits = entries.map(name => name.replaceAll("\\", "/")).filter(
    name => /^(head-|outfit-|(?:face|rig)\/).*\.webp$/.test(name) && !files.has(name.slice(0, -5)),
  );
  assert.deepEqual(unusedPortraits, [], "衣橱目录只应保留仍会加载的立绘素材");
  for (const name of files) {
    const buffer = await readFile(new URL(name + ".webp", art));
    assert.equal(buffer.toString("ascii", 0, 4), "RIFF", name);
    assert.equal(buffer.toString("ascii", 8, 12), "WEBP", name);
    assert.equal(buffer.readUInt32LE(4) + 8, buffer.length, name);
    if (standardLayers.has(name) || frames.has(name)) {
      const format = buffer.toString("ascii", 12, 16);
      assert.ok(format === "VP8L" || (!standardLayers.has(name) && format === "VP8X"), name);
      if (format === "VP8L") assert.equal(buffer[20], 0x2f, name);
      const packed = buffer.readUInt32LE(21);
      const width = format === "VP8X" ? buffer.readUIntLE(24, 3) + 1 : (packed & 0x3fff) + 1;
      const height = format === "VP8X" ? buffer.readUIntLE(27, 3) + 1 : ((packed >>> 14) & 0x3fff) + 1;
      if (standardLayers.has(name)) assert.deepEqual([width, height], anchors.headCanvas, name);
      const frame = frames.get(name);
      if (frame) {
        if (name.endsWith("-dyes")) assert.deepEqual([width, height], dimensions.get(name.slice(0, -5)), name);
        else dimensions.set(name, [width, height]);
        assert.ok(frame.soleY < height && frame.collar[0] >= 0 && frame.collar[0] < width, name);
        for (const rect of [frame.foreground, frame.rearCollar].filter(Boolean)) {
          const [x, y, w, h] = rect;
          assert.ok([x, y, w, h].every(Number.isInteger) && x >= 0 && y >= 0 && w > 0 && h > 0, name);
          assert.ok(x + w <= width && y + h <= height, name);
        }
      }
    }
  }
});

test("旧素材编号按相似外形映射至现有立绘，保留存档编号和配色", () => {
  for (const [gender, hair, outfit, visibleHair, visibleOutfit] of [
    ["男", 1, 4, 12, 13], ["男", 3, 3, 15, 13], ["男", 11, 6, 14, 13],
    ["女", 2, 0, 16, 14], ["女", 5, 8, 17, 14], ["女", 9, 12, 13, 14],
  ]) {
    const saved = { ...defaultAvatar, gender, hair, outfit, color: "#605878", eyeColor: "#4a6577", skin: 3 };
    const before = structuredClone(saved);
    assert.deepEqual(portraitParts(saved), { ...before, hair: visibleHair, outfit: visibleOutfit });
    assert.deepEqual(saved, before);
  }
});

test("着衣与无衣模板涵盖男女全部动作，服装的掩口范围覆盖模板嘴部", async () => {
  const { models, poseTemplates, outfitFrames, outfitWidthScales, poseReference } = JSON.parse(
    await readFile(new URL("../src/anchors.json", import.meta.url), "utf8"),
  );
  const reference = new URL("../docs/reference/", import.meta.url);
  const bodyModel = JSON.parse(await readFile(new URL("body-model/joints.json", reference), "utf8"));
  assert.deepEqual(bodyModel.canvas, poseReference.canvas);
  assert.deepEqual(bodyModel.origin, poseReference.origin);
  for (const gender of ["男", "女"]) {
    const { model, outfit } = portraitWardrobeFor(gender);
    const templates = poseTemplates[model];
    for (const [key, template] of Object.entries(templates)) {
      for (const directory of ["poses", "body-model"]) {
        const image = await readFile(new URL(`${directory}/${model}/${key}.png`, reference));
        assert.equal(image.toString("ascii", 12, 16), "IHDR");
        assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], poseReference.canvas);
        assert.equal(image[25], 6, "模板必须保留透明画布");
      }
      const joints = bodyModel.models[model][key];
      assert.deepEqual(joints.neck, template.neck);
      assert.equal(joints.floor, template.floor);
      assert.deepEqual(joints.legs.map(leg => leg.at(-1)), template.feet);
      assert.equal(template.floor, models[model].footline);
      assert.equal(template.feet.length, 2);
      assert.ok(Math.abs(Math.max(...template.feet.map(([, y]) => y)) - template.floor) <= 3);
    }
    const { mouth: [mx, my], neck: [nx, ny] } = models[model];
    const { neck: [, targetY], headAngle, floor } = templates.cover;
    const tilt = headAngle * Math.PI / 180;
    const mouthOffsetX = (mx - nx) * Math.cos(tilt) - (my - ny) * Math.sin(tilt);
    const mouthOffsetY = (mx - nx) * Math.sin(tilt) + (my - ny) * Math.cos(tilt);
    for (const id of outfit) {
      const { collar: [cx, cy], soleY, foreground: [x, y, width, height] } = outfitFrames[id].cover;
      const mouthX = cx + mouthOffsetX / (outfitWidthScales[id] ?? 1);
      const mouthY = cy + mouthOffsetY * (soleY - cy) / (floor - targetY);
      assert.ok(x <= mouthX && mouthX < x + width, `outfit-${id} 掩口横向`);
      assert.ok(y <= mouthY && mouthY < y + height, `outfit-${id} 掩口纵向`);
    }
  }
});

test("说话口型会随文字变化，标点停顿并在有限时间内结束", () => {
  const frames = speechFrames("你好，来这里。");
  assert.ok(new Set(frames.map(f => f.shape).filter(Boolean)).size > 1);
  assert.equal(frames[2].shape, null);
  assert.equal(frames.at(-1).shape, null);
  assert.ok(frames.every((f, i) => f.end > (frames[i - 1]?.end ?? 0)));
  assert.ok(speechFrames("你好".repeat(1000)).at(-1).end < 15300);
});
