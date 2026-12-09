# 格致工坊立绘制作标准

男款和女款各使用一张共用底脸以及一套身体比例。游戏按性别选择模型，发型编号只负责读取前发与后发。换发型时，脸型、耳朵、五官和颈根的坐标固定。刘海可以自然遮住眉眼和额头。

- 男款以折角侧分和墨蓝短夹克组成站姿。给生图工具参考同一组全身图、底脸和服装图。[完整站姿](reference/male-standing.png) · [底脸](../public/art/rig/male-face.webp) · [站姿服装](../public/art/outfit-13.webp)
- 女款以外翘短发和灰紫短外套组成站姿。女款肩线较窄，站姿略矮，与男款共用舞台脚底线。[完整站姿](reference/female-standing.png) · [底脸](../public/art/rig/female-face.webp) · [站姿服装](../public/art/outfit-14.webp)

完整站姿都是 **400 × 940** 的无字透明图，可以直接交给生图工具。[查看男女比例对照图](reference/standing-guide.jpg)。数值以 `src/anchors.json` 为准，坐标从全身参考画布左上角起算。

| 底模 | 颈根 | 两侧肩点 | 腰线 | 两侧膝点 | 支撑脚底 |
| --- | --- | --- | --- | --- | ---: |
| 男款 | (200, 279) | (109, 339) · (285, 339) | (198, 485) | (142, 687) · (231, 687) | 919 |
| 女款 | (199, 295) | (125, 355) · (269, 355) | (194, 491) | (162, 716) · (224, 716) | 919 |

## 发型

男款和女款的头部画布都是 **360 × 340**。新发型输出同尺寸的透明无损 WebP，保持固定画布原点。后发放在角色和衣服后方，前发盖住额头和五官。脸部的耳朵、鼻子、颈部和眉眼由项目渲染。

> 以对应体型的站立底模和透明底脸为参照，绘制「[款式]」的前发与后发。站立底模约束头身比例，底脸固定发际区、单耳和侧平视角度。前发只画额头上的刘海和需要遮住脸侧的发束，后发画后脑与颈后的发束。用少量低饱和的平涂色块和清晰的折面，无勾线。请输出两个同位置的透明图层，画面里只有头发。

在 `public/art/rig/` 放置 `hair-<id>-front.webp` 和 `hair-<id>-back.webp`，再登记到 `shared/catalog.mjs` 的对应衣橱。染发会给整个头发图层上色，所有像素都应属于头发。`male-*`、`female-*` 的肤色、眉眼、嘴部与表情文件是共用资产。

## 服装与动作

男女各有十三张 **544 × 960** 的透明无衣人体底模。用同体型、同动作的底模锁定人体，再用现有成衣参考领型、剪裁与材质。底模为光头、无五官的制衣人台，包含颈根、肩肘腕、髋膝踝和支撑脚。关节使用游戏坐标，换算到 PNG 时横坐标加 32，纵坐标不变。[男款站立底模](reference/body-model/male/standing.png) · [女款站立底模](reference/body-model/female/standing.png) · [关节坐标](reference/body-model/joints.json)

底模与下表的着衣模板用同一画布。`src/anchors.json` 的 `poseTemplates` 提供游戏使用的颈根、头部角度和脚底线。服装摆动和头部锚点以同一动作底模为准。[男款底模总览](reference/body-model/male-guide.jpg) · [女款底模总览](reference/body-model/female-guide.jpg)

| 动作 | 男款底模与着衣参考 | 女款底模与着衣参考 |
| --- | --- | --- |
| 站立 | [底模](reference/body-model/male/standing.png) · [着衣](reference/poses/male/standing.png) | [底模](reference/body-model/female/standing.png) · [着衣](reference/poses/female/standing.png) |
| 招手 | [底模](reference/body-model/male/wave.png) · [着衣](reference/poses/male/wave.png) | [底模](reference/body-model/female/wave.png) · [着衣](reference/poses/female/wave.png) |
| 摊手 | [底模](reference/body-model/male/explain.png) · [着衣](reference/poses/male/explain.png) | [底模](reference/body-model/female/explain.png) · [着衣](reference/poses/female/explain.png) |
| 指向 | [底模](reference/body-model/male/point.png) · [着衣](reference/poses/male/point.png) | [底模](reference/body-model/female/point.png) · [着衣](reference/poses/female/point.png) |
| 抱臂 | [底模](reference/body-model/male/folded.png) · [着衣](reference/poses/male/folded.png) | [底模](reference/body-model/female/folded.png) · [着衣](reference/poses/female/folded.png) |
| 叉腰 | [底模](reference/body-model/male/hips.png) · [着衣](reference/poses/male/hips.png) | [底模](reference/body-model/female/hips.png) · [着衣](reference/poses/female/hips.png) |
| 后撤 | [底模](reference/body-model/male/step.png) · [着衣](reference/poses/male/step.png) | [底模](reference/body-model/female/step.png) · [着衣](reference/poses/female/step.png) |
| 按胸 | [底模](reference/body-model/male/chest.png) · [着衣](reference/poses/male/chest.png) | [底模](reference/body-model/female/chest.png) · [着衣](reference/poses/female/chest.png) |
| 托腮 | [底模](reference/body-model/male/think.png) · [着衣](reference/poses/male/think.png) | [底模](reference/body-model/female/think.png) · [着衣](reference/poses/female/think.png) |
| 掩口 | [底模](reference/body-model/male/cover.png) · [着衣](reference/poses/male/cover.png) | [底模](reference/body-model/female/cover.png) · [着衣](reference/poses/female/cover.png) |
| 背手 | [底模](reference/body-model/male/behind.png) · [着衣](reference/poses/male/behind.png) | [底模](reference/body-model/female/behind.png) · [着衣](reference/poses/female/behind.png) |
| 握拳 | [底模](reference/body-model/male/fist.png) · [着衣](reference/poses/male/fist.png) | [底模](reference/body-model/female/fist.png) · [着衣](reference/poses/female/fist.png) |
| 合掌 | [底模](reference/body-model/male/palms.png) · [着衣](reference/poses/male/palms.png) | [底模](reference/body-model/female/palms.png) · [着衣](reference/poses/female/palms.png) |

> 图 1 是「[体型] · [动作名]」无衣人体底模，锁定这张图的头颈、肩肘腕、髋膝和双脚位置。图 2 是已确认的成衣，沿用它的剪裁、领型、衣长、配色和鞋。让袖子沿手臂从肩连到袖口，在裸模原有手掌位置保留露出的手。保留原画布和侧平视角度。输出领口到鞋底的透明无头服装。掩口时手指和袖口可以高于领口，手掌遮住嘴部。

先确认站姿，再为每一个动作提供单张同姿势参考。袖口跟随手腕，手掌朝向与模板一致。掩口的手覆盖嘴部，托腮的手指到下颌，后撤时一只脚持续支撑。保留衣料自身的轮廓和厚度。

在 `outfitFrames[服装ID][动作键]` 登记裁剪后图内的 `collar: [x, y]` 和 `soleY`，游戏把两点对齐到该动作共用的颈根和脚底线。每帧的 `-dyes.webp` 与服装图同尺寸。蓝通道标记露肤，红通道标记遮住脸的手，绿通道标记高领后沿及内衬。托腮和掩口填写包住红色区域的 `foreground: [x, y, width, height]`。带高领内衬的帧填写绿区外接框 `rearCollar`，使颈部压在领口后沿前方并仍由领口前沿挡住。用深棕肤色检查露肤接缝，用高饱和自选瞳色检查虹膜上沿和眼白。

## 验收

在人物设定中看同头换装的全身对照，以及两款发型搭同一衣领的近景。新发型试一次深浅发色、瞳色、肤色、表情和说话。新服装试遍十三个动作，观察脚是否跳高、颈根是否脱离领口、抬起的手有没有到目标位置。最后在舞台上实际显示，保存并重开一次。运行 `npm test` 和 `npm run build`，把预览与可选入口记录到 [素材更新记录](art-updates.md)。
