# 格致工坊立绘制作标准

男款和女款各使用一张共用底脸以及一套身体比例。现有七款发型共用这两个头部模型。游戏按性别选择模型，发型编号只负责读取前发与后发。换发型时，脸型、耳朵、五官和颈根的坐标固定。刘海可以自然遮住眉眼和额头。

- 男款以折角侧分和墨蓝短夹克组成站姿。给生图工具参考同一组全身图、底脸和服装图。[完整站姿](reference/male-standing.png) · [底脸](../public/art/rig/male-face.webp) · [站姿服装](../public/art/outfit-13.webp)
- 女款以外翘短发和灰紫短外套组成站姿。女款肩线较窄，站姿略矮，与男款共用舞台脚底线。[完整站姿](reference/female-standing.png) · [底脸](../public/art/rig/female-face.webp) · [站姿服装](../public/art/outfit-14.webp)

完整站姿都是 **400 × 940** 的无字透明图，可以直接交给生图工具。[查看男女比例对照图](reference/standing-guide.jpg)。数值以 `src/anchors.json` 为准，坐标从全身参考画布左上角起算。

| 底模 | 颈根 | 两侧肩点 | 腰线 | 两侧膝点 | 支撑脚底 |
| --- | --- | --- | --- | --- | ---: |
| 男款 | (200, 279) | (109, 339) · (285, 339) | (198, 485) | (142, 687) · (231, 687) | 919 |
| 女款 | (199, 295) | (125, 355) · (269, 355) | (194, 491) | (162, 716) · (224, 716) | 919 |

## 发型

男款和女款的头部画布都是 **360 × 340**。新发型输出同尺寸的透明无损 WebP，保持固定画布原点。后发放在角色和衣服后方，前发盖住额头和五官。脸部的耳朵、鼻子、颈部和眉眼由项目渲染。

> 以所给的格致工坊完整立绘与透明底脸为参照，绘制「[款式]」的前发与后发。沿用底脸的颅骨、发际区、单耳和侧平视角度。前发只画额头上的刘海和需要遮住脸侧的发束，后发画后脑与颈后的发束。用少量低饱和的平涂色块和清晰的折面，无勾线。请输出两个同位置的透明图层，画面里只有头发。

在 `public/art/rig/` 放置 `hair-<id>-front.webp` 和 `hair-<id>-back.webp`，再登记到 `shared/catalog.mjs` 的对应衣橱。染发会给整个头发图层上色，所有像素都应属于头发。`male-*`、`female-*` 的肤色、眉眼、嘴部与表情文件是共用资产。

## 服装与动作

男女底模各有十三张 **544 × 960** 的透明全身模板。单个动作使用同体型、同动作的图做参照。每张图含头、手、双脚，模板图左上角对应 `src/anchors.json` 中 `poseReference.origin` 的 `(-32, 0)`。`poseTemplates` 保存每格的颈根、头部角度、手部、双脚和支撑脚底坐标。[男款动作总览](reference/poses/male-guide.jpg) · [女款动作总览](reference/poses/female-guide.jpg)

| 动作 | 男款 | 女款 |
| --- | --- | --- |
| 站立 | [模板](reference/poses/male/standing.png) | [模板](reference/poses/female/standing.png) |
| 招手 | [模板](reference/poses/male/wave.png) | [模板](reference/poses/female/wave.png) |
| 摊手 | [模板](reference/poses/male/explain.png) | [模板](reference/poses/female/explain.png) |
| 指向 | [模板](reference/poses/male/point.png) | [模板](reference/poses/female/point.png) |
| 抱臂 | [模板](reference/poses/male/folded.png) | [模板](reference/poses/female/folded.png) |
| 叉腰 | [模板](reference/poses/male/hips.png) | [模板](reference/poses/female/hips.png) |
| 后撤 | [模板](reference/poses/male/step.png) | [模板](reference/poses/female/step.png) |
| 按胸 | [模板](reference/poses/male/chest.png) | [模板](reference/poses/female/chest.png) |
| 托腮 | [模板](reference/poses/male/think.png) | [模板](reference/poses/female/think.png) |
| 掩口 | [模板](reference/poses/male/cover.png) | [模板](reference/poses/female/cover.png) |
| 背手 | [模板](reference/poses/male/behind.png) | [模板](reference/poses/female/behind.png) |
| 握拳 | [模板](reference/poses/male/fist.png) | [模板](reference/poses/female/fist.png) |
| 合掌 | [模板](reference/poses/male/palms.png) | [模板](reference/poses/female/palms.png) |

> 在提供的「[男款或女款] · [动作名]」透明全身模板上换装。衣服款式为「[已确认的站姿成品]」。沿用这一格的头颈、肩肘腕、手指方向、髋膝和双脚着地位置，保持原画布与侧平视角度。画出完整领口到鞋底和露出的手脚。沿用已确认服装的剪裁、领型、衣长、配色和鞋。低饱和、平涂、透明背景。交付时导出无头服装图层。

先确认站姿，再为每一个动作提供单张同姿势参考。袖口跟随手腕，手掌朝向与模板一致。掩口的手覆盖嘴部，托腮的手指到下颌，后撤时一只脚持续支撑。保留衣料自身的轮廓和厚度。

在 `outfitFrames[服装ID][动作键]` 登记裁剪后图内的 `collar: [x, y]` 和 `soleY`，游戏把两点对齐到该动作共用的颈根和脚底线。每帧的 `-dyes.webp` 与服装图同尺寸，蓝通道标记露肤，红通道标记会遮住脸的手。托腮和掩口还要填写包住红色区域的 `foreground: [x, y, width, height]`。衣领附近的露肤用同一肤色试穿。用高饱和自选瞳色和深棕肤色检查表情，重点看虹膜上沿、眼白和眉间。

## 验收

在人物设定中看同头换装的全身对照，以及两款发型搭同一衣领的近景。新发型试一次深浅发色、瞳色、肤色、表情和说话。新服装试遍十三个动作，观察脚是否跳高、颈根是否脱离领口、抬起的手有没有到目标位置。最后在舞台上实际显示，保存并重开一次。运行 `npm test` 和 `npm run build`，把预览与可选入口记录到 [素材更新记录](art-updates.md)。
