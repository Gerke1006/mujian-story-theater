import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { expressions, faceOptions, themes, wardrobeFor } from "../shared/catalog.mjs";

test("随仓库分发的所有场景、衣橱、表情和界面配图均可读取", async () => {
  const art = new URL("../public/art/", import.meta.url);
  const files = new Set([
    ...themes.flatMap(t => t.scenes.map((_, i) => t.id + "-" + i)),
    ...["男", "女"].flatMap(gender => {
      const { hair, outfit } = wardrobeFor(gender);
      return [...hair.map(i => "head-" + i), ...outfit.map(i => "outfit-" + i)];
    }),
    ...Object.entries(faceOptions).flatMap(([part, options]) =>
      options.flatMap((_, i) => part === "mouth"
        ? expressions.map((_, e) => "face/mouth-" + i + (e ? "-" + e : ""))
        : ["face/" + part + "-" + i])),
    ...["atelier", "bag", "casebook", "journal", "people", "settings",
      "chapter-props", "chapter-roles", "chapter-world",
      "cover-props", "cover-roles", "cover-supplement", "cover-world"].map(s => "ui/" + s),
  ]);
  for (const name of files) {
    const buffer = await readFile(new URL(name + ".webp", art));
    assert.equal(buffer.toString("ascii", 0, 4), "RIFF", name);
    assert.equal(buffer.toString("ascii", 8, 12), "WEBP", name);
    assert.equal(buffer.readUInt32LE(4) + 8, buffer.length, name);
  }
});
