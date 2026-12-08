# 素材更新记录

## 2026-12-06 · 校园雨天

- **发型 7「侧编短辫」（女衣橱）**：`public/art/head-7.webp`，512×512 透明。露出单耳的侧编短辫，参照 `public/art/head-2.webp`。`shared/catalog.mjs` 女衣橱发型加入 7；`src/Portrait.tsx` 按成品肤区实测定标：颈根 [242, 479]、近眼 255、远眼 389、眼线 298、鼻 [363, 344]、嘴 [337, 391]。
- **服装 12「值日生雨衣」（女衣橱）**：`public/art/outfit-12.webp`，203×478 透明。石青灰雨衣、收拢袖口、连帽，参照 `public/art/outfit-0.webp`。`src/anchors.json` 按成品实测：left [64, 2]、front [102, 14]、right [124, 10]、seat [96, 18]。`server/engine.mjs` 服装校验由写死 11 改为 `outfits.length - 1`。
- **场景 school-3「自行车棚」（校园日常）**：`public/art/school-3.webp`，1024×508。放学后雨天的空自行车棚，参照 `public/art/school-2.webp`。`shared/catalog.mjs` 校园场景追加「自行车棚」；`server/setting.mjs` 地点词追加「车棚」「自行车棚」「停单车的地方」「单车」；`server/engine.mjs` 与 `server/director.mjs` 的场景校验/提示由写死 0–2 改为按所选题材的真实场景列表。
- **发型 6 下架回退（首次扩库）**：`hairs[6]` 显式占位「已下架」，不进入任何衣橱；`server/engine.mjs` 的 `avatar()` 明确拒绝 6 号并回退为默认发型 1；`src/Portrait.tsx` 的 `heads[6]` 仅作占位。旧存档 hair 6 仍显示侧分短发。
- **工具与提示词**：Muse 图像生成（图生图，参照同类成品），提示词见[每日素材维护指令](daily-art-agent.md) 的发型/服装/场景表，设计为「校园雨天：侧编短辫、值日生雨衣、放学后的空自行车棚」。生成图为白底 RGB，经白底转透明、裁剪定尺寸后入库；雨衣第一版为暖黄橄榄色，深肤色下袖侧会被肤色着色误判出色块，已重生成为石青灰版。
- **通过的检查**：`npm test` 17/17 通过（含新增回归测试：发型 7/服装 12 可用、发型 6 回退、校园场景 3 可进、场景 4 与其他题材场景 3 越界拒绝、开场「去自行车棚找人」匹配 school-3）；`npm run build` 通过；合成预览（Portrait 合成逻辑复刻）验证：新发型深/浅发色 × 肤色 0/3 × 平静/微笑均可辨认，128px 缩略图轮廓清晰；新服装搭女衣橱发型 2 与 7 全身与面部近景正常，脖子不前倾、领口无漏缝、发梢未挡双眼；双人同台左右朝向正常，背景可加载、人物与台词区清晰；模拟推进一轮到自行车棚并保存再读回，新造型、新地点与旧存档编号均正确。
Muse 的[原始素材提交](https://github.com/Gerke1006/mujian-story-theater/commit/3f24305d3a0e85600de3dd4dc9c88f87a8881e3f)保留了这批图片及其定位参数。

接入游戏后，雨衣裙摆与长袜之间的露肤区域也纳入肤色切换。脸、双手和腿部共用角色所选肤色，雨衣和长袜保留原色。

## 2026-12-08 · 移除旧画风每日素材

- 2026-12-08 用户决定换新画风，12-06～12-08 三批旧画风素材全部移除，只留新画风。删除 `public/art/head-7.webp`（侧编短辫）、`public/art/outfit-12.webp`（值日生雨衣）、`public/art/school-3.webp`（自行车棚），并删除远端分支 `daily-art-2026-12-06`、`daily-art-2026-12-07`（发型 8、服装 13、场景 city-3）、`daily-art-2026-12-08`（发型 9、服装 14、场景 rail-3）。`shared/catalog.mjs` 女衣橱发型去 7、服装去 12，校园场景去「自行车棚」；`src/Portrait.tsx` 去发型 7 定标与服装 12 露腿带；`src/anchors.json` 去服装 12 锚点；`server/setting.mjs` 去车棚地点词；回归测试改为断言 7/12/场景 3 不可用。发型 6「已下架」占位与 `avatar()` 回退保留。`docs/daily-art-agent.md` 已换为新画风指令（多层染色与 13 动作服装体系），并清理了行尾空白。
- 通过的检查：`npm test` 22/22 通过；`npm run build` 通过；`git diff --check` 通过。

## 2026-12-08 · 新画风首批：古风江湖·江边茶棚

- **场景 river-3「江边茶棚」（古风江湖）**：`public/art/river-3.webp`，1024×508。黄昏江边的木头茶棚，冒着热气的茶壶与亮着的纸灯笼，参照 `public/art/river-2.webp`。`shared/catalog.mjs` 古风江湖场景追加「江边茶棚」；`server/setting.mjs` 地点词追加「茶棚」「江边茶棚」「喝茶的地方」「茶摊」。
- **工具与提示词**：Muse 图像生成（图生图，参照同题材成品），按[每日素材维护指令](daily-art-agent.md) 的场景表，设计为「古风江湖：江边茶棚、黄昏、亮着的纸灯笼和冒热气的茶壶」。生成图 2304×1008，经裁剪定尺寸为 1024×508 后入库。
- **通过的检查**：`npm test` 23/23 通过（含新增回归测试：古风江湖场景 3 可进、场景 4 越界拒绝、开场「去江边茶棚等人」匹配 river-3；素材清单测试确认 river-3 文件存在）；`npm run build` 通过；`git diff --check` 通过；合成预览（Portrait 合成逻辑复刻）验证：双人同台于江边茶棚，背景可加载、人物与台词区清晰；模拟推进一轮到江边茶棚，新地点编号正确。
- **说明**：本期按新画风指令只补场景。立绘重制系统（portraitLibraryReady、head-12/13、poseFiles）尚未落地，发型与服装暂不新增。
- **分支**：本地分支 `daily-art-2026-12-08`，已推送。合成预览见 `~/workspace/mujian-art-staging/previews/stage_river3_two.png`。
