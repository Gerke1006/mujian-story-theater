import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import test from "node:test";
import { defaultAvatar, expressions, poseFiles, portraitLibraryReady, portraitParts, portraitWardrobeFor, themes } from "../shared/catalog.mjs";
import { mouthShapes, speechFrames } from "../shared/performance.mjs";

test("随仓库分发的场景和界面素材可读取，角色素材与衣橱发布状态相符", async () => {
  const art = new URL("../public/art/", import.meta.url);
  const anchors = JSON.parse(await readFile(new URL("../src/anchors.json", import.meta.url), "utf8"));
  const standardLayers = new Set();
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
      }
      if (portraitLibraryReady) for (const id of outfit) {
        assert.ok(anchors.outfits[id], "站立坐标 outfit-" + id);
        for (const suffix of poseFiles.slice(1)) {
          const pose = anchors.poses[id]?.[suffix.slice(1)];
          assert.ok(pose?.position.length === 2 && pose?.headOffset.length === 2,
            "需要完整的动作坐标 outfit-" + id + suffix);
          assert.ok([...pose.position, ...pose.headOffset].every(Number.isFinite));
          if (pose.headAngle !== undefined) assert.ok(Number.isFinite(pose.headAngle));
          if (pose.foreground) {
            assert.equal(pose.foreground.length, 4);
            assert.ok(pose.foreground.every(Number.isFinite));
            assert.ok(pose.foreground[2] > 0 && pose.foreground[3] > 0);
          }
        }
      }
      return [...faceLayers, ...hairLayers, ...bodies, ...bodies.map(name => name + "-dyes")];
    }),
  ];
  if (portraitLibraryReady) {
    for (const name of portraits) files.add(name);
  } else {
    const entries = await readdir(art, { recursive: true });
    assert.deepEqual(entries.filter(name => /^(head-|outfit-|(?:face|rig)[/\\])/.test(name)), []);
  }
  for (const name of files) {
    const buffer = await readFile(new URL(name + ".webp", art));
    assert.equal(buffer.toString("ascii", 0, 4), "RIFF", name);
    assert.equal(buffer.toString("ascii", 8, 12), "WEBP", name);
    assert.equal(buffer.readUInt32LE(4) + 8, buffer.length, name);
    if (standardLayers.has(name)) {
      assert.equal(buffer.toString("ascii", 12, 16), "VP8L", name);
      assert.equal(buffer[20], 0x2f, name);
      const packed = buffer.readUInt32LE(21);
      assert.deepEqual([(packed & 0x3fff) + 1, ((packed >>> 14) & 0x3fff) + 1], anchors.headCanvas, name);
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

test("卡其长风衣的掩口手部范围覆盖男款基准的嘴部锚点", async () => {
  const { models, poses, outfitWidthScales } = JSON.parse(
    await readFile(new URL("../src/anchors.json", import.meta.url), "utf8"),
  );
  const { mouth: [mx, my], neck: [nx, ny] } = models.male;
  const { position: [bx, by], headOffset: [dx, dy], headAngle, foreground: [x, y, width, height] } =
    poses[19].cover;
  const tilt = headAngle * Math.PI / 180;
  const pivotX = dx + nx;
  const mouthX = pivotX + (mx - nx) * Math.cos(tilt) - (my - ny) * Math.sin(tilt);
  const mouthY = dy + ny + (mx - nx) * Math.sin(tilt) + (my - ny) * Math.cos(tilt);
  const scale = outfitWidthScales[19] ?? 1;
  const handX = pivotX + (bx + x - pivotX) * scale;
  const handY = by + y;
  assert.ok(handX <= mouthX && mouthX < handX + width * scale);
  assert.ok(handY <= mouthY && mouthY < handY + height);
});

test("说话口型会随文字变化，标点停顿并在有限时间内结束", () => {
  const frames = speechFrames("你好，来这里。");
  assert.ok(new Set(frames.map(f => f.shape).filter(Boolean)).size > 1);
  assert.equal(frames[2].shape, null);
  assert.equal(frames.at(-1).shape, null);
  assert.ok(frames.every((f, i) => f.end > (frames[i - 1]?.end ?? 0)));
  assert.ok(speechFrames("你好".repeat(1000)).at(-1).end < 15300);
});
