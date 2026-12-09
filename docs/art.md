# 格致工坊的美术素材

## 舞台图标与档案簿

舞台图标和档案簿由 ImageGen 绘制。图鉴使用角色立绘作为详情入口。背包在书页上排印实际持有的物品名与数量，点选后列出公开属性与已知用途。

<details><summary>查看图标和档案簿的生成提示词</summary>

Original game interface sprite atlas, square canvas, four separated icons in an exact 2x2 equal-cell grid, each centered in its quadrant, large equal visual size, generous empty margins, fully TRANSPARENT background. TOP LEFT: a charming angular chibi HUMAN HEAD with two or three bold sweeping short locks, blank faceless cheek, one ear, no eyes nose or mouth, no torso. TOP RIGHT: a CLOSED bound journal seen in slight perspective with folded bookmark and page block. BOTTOM LEFT: a compact adventure BACKPACK clearly front on with top loop, flap and two small straps and pocket. BOTTOM RIGHT: a simple eight-tooth mechanical gear with circular transparent central hole. Art direction: bespoke luxury Japanese visual novel HUD glyphs, flat cut-paper silhouettes; EXACTLY pure white, light neutral gray, medium neutral gray facets only, opaque high contrast shapes. No colored tones. No strokes, no lettering, no shadows, no containers or tiles or backgrounds. Simplified silhouettes readable at 36px.

Wide landscape 3:2 image, overhead orthographic perfectly frontal hand-painted graphic game UI asset, a SINGLE OPEN ARCHIVIST'S CASEBOOK laid flat, fills canvas edge to edge, two entirely blank pages both suitable for overlaying real game text. Restrained premium visual novel key art, flat cut paper style, deep midnight blue cloth covering narrow perimeter, cool pale dove gray ivory paper, subtle paper grain. Left page exactly 41% width, right page 59%. Understated central binding fold near 41%, a few layered edges at outside corners, fine blue thread stitch, one small dull silver page clip on outer top left and a narrow slate-blue cloth bookmark emerging at bottom near spine. PRODUCTION BACKPLATE: central 90% of BOTH pages is entirely empty and light ivory, no art or markings there. Book parallel to exact image edges, no perspective, no tilt. No lettering, no lines of writing, no icons, no people, no illustrative vignette, no fancy flourishes. Minimal soft studio shadows at seam and corners only. Fully opaque.


</details>

## 授权

项目随附的原创 AI 游戏素材位于 `public/art/`。在贡献者拥有相关权利的范围内，这些图像以 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供，允许复制、修改、组合和再分发。玩家自行导入的 Prompt、立绘和故事的权利归原权利人。

## 背景

首批使用内置 ImageGen 生成六张三景图集，按各自的真实分界裁出 18 个独立场景，统一降低饱和度并转为 WebP。文件名末尾的 0、1、2 对应上、中、下三个场景。第 19 张是 Muse 生成的「江边茶棚」（`river-3.webp`）。书架、开场和游戏舞台复用同一张图。

共用提示词：

> One elegant environmental atlas in 2:3 portrait format, three panoramic illustrations stacked edge-to-edge vertically with EXACT EQUAL HEIGHT, no gaps, no borders. Flat modern Japanese travel poster illustrations. Each illustration formed from only a few large solid color shapes. 6 inks: slate navy, petrol teal, celadon, ivory, muted coral and ochre, switch dominant colors by setting. Clean large silhouettes, stylish economical composition. NO texture, NO sketching, NO gradients, NO busy details, NO typography, NO people. No highlights other than simple flat color shapes. Beautiful simple highly legible graphic indie game scenery, not a painting.

各题材按 `UPPER THIRD / MIDDLE THIRD / LOWER THIRD` 次序附加：

- **rail** — suburban platform with long coral-red commuter train at RIGHT with lit windows, little ivory moon, inky teal night sky, angular station canopy over left / empty train carriage interior / station desk microphone in a quiet office
- **school** — sunlit classroom green chalkboard and a few desks / cozy art club studio with easel / sunset school crossing with leafy tree silhouettes
- **city** — warm urban apartment with an armchair / mint late night convenience shop / rainy city street lit by a single coral shopfront
- **river** — Chinese river town inn with red lanterns / ancient Chinese mountain gate and soft mountain silhouettes / traditional ferry at a bamboo-lined river
- **fantasy** — medieval inn with huge fireplace / guild hall with hanging pennants / ruined forest arch framed by mossy trees
- **future** — underground bunker shelter / retro sci-fi control room / abandoned city with ruined towers and distant sun

## 角色

男款和女款各共用一张底脸。前发和后发分别保存，在同一个头部坐标空间内合成。服装按同体型的全身底模配齐 `shared/catalog.mjs` 中的十三个姿态。站立以 `outfit-<编号>.webp` 保存，其余动作存为 `outfit-<编号>-<姿态>.webp`。在 `src/anchors.json` 登记每帧图内的领口、鞋底和前置手区域，演出使用动作模板中的头部角度。服装蒙版的蓝通道标记露肤，红通道标记前置手，绿通道标记高领后沿。[男女底模与制作标准](portrait-standard.md)

表情复用 `public/art/rig/` 下的男女眉眼和嘴部底色，再合成 `face/expression-*.webp` 的口部图。说话时用 `face/voice-*.webp` 的四张发音口型。前发盖在表情和口型上。衣橱发布清单与动作后缀见 `shared/catalog.mjs`。[Codex 立绘制作标准](portrait-standard.md) · [Muse 场景背景交接](daily-art-agent.md)

题材的男女推荐造型和常用外貌叫法在 `server/wardrobe.mjs` 登记。导入或编排时采用实际匹配的开场背景，回合中新增角色采用目的地背景。写明在公开外貌里的现有款名优先，模型有明确素材选择时可跨题材。角色资料一旦保存，后续转场继续沿用已有造型。[六题材新增款式](art-updates.md)

### 初版的五官生成提示词

以下旧版部件已退役，提示词仅供追溯。

- 在六款原始头部图集上编辑，保留三列两行、六款发型、脸部轮廓、颈部对齐位置和角度。移除眉毛、眼睛、鼻与嘴。脸部保留连续肤色色块，耳部与颈部保留原有阴影，输出透明背景。
- 创建三列四行透明五官图集。第一行分别是平眉、细挑眉、浓眉，第二行是自然眼、细长眼、圆杏眼，第三行是小巧鼻、挺直鼻、短翘鼻，第四行是自然、上扬与薄唇。眉和眼成对，近侧较大，视线水平朝画面右方。哑光炭灰、米白与暖灰，纯色平涂，部件之间留下透明间距。
- 创建三列四行透明嘴形图集。三列保留三种唇形，四行分别描绘微笑、忧虑、惊讶张口和坚定抿唇。保持相同视角，唇部用低饱和暖棕色块表示。

### 编辑器插画

人物和剧本页的封面由内置 ImageGen 绘制，存放在 `public/art/ui/workspace-people.webp` 和 `public/art/ui/workspace-scripts.webp`。两张图使用相同的提示词「宽幅纸张拼贴，用低饱和石板蓝、象牙白和少量陶棕画出清晰的大色块。人物页画纸夹固定的两张侧身档案照，剧本页画站窗旁的空白笔记本和铅笔。轻微纸张纤维，无文字和界面元素。」

试衣间使用空舞台裁衣工坊插画。浅色屏风居中，远处衣架、布帘和人台由灰蓝、亚麻白与低饱和青灰色块拼接。章节插画采用横向三联构图，分别绘制山间河谷、裁衣人台与案上的旧信，拆分成三张可独立裁切的配图。

四格总览插画使用以下提示词创作，四幅成品存放在 `public/art/ui/cover-*.webp`。

> 绘制四幅无字横向插画，低饱和灰蓝、炭黑、石绿与亚麻白，用大块平涂和克制的纸张颗粒统一画面。左上为并肩的两位角色，右上为群山之间的铁路桥，左下为钥匙与怀表的静物，右下为空白笔记本与笔。四格独立构图，无边框、标号或界面元素。

### 发型与头部

> Original angular CHIBI visual novel paper doll sprite atlas. 3 columns by 2 rows, six separately isolated complete sprites on transparent background, equal cell grid, clear margins. Low saturation, charcoal, dusty sage, slate, stone cream. Modern stylish Japanese graphic novel, clean graphic flat colors with no outlines and one hard-edged cel shadow. Characterful angular shapes, NOT rounded mascots or babies, not puffy. The shared body proportions are 3.6 heads tall, broad graphic head with a tapered jawline, crisp shoulder and sleeve shapes, compact hands and feet. Eye-level, mild 15-degree turn to screen right, gaze horizontally forward to the side, no raised chin, pupils aligned horizontally. No glow, no halo, no ground, no frames, text or annotations.Exactly six HEAD AND SHORT NECK pieces ONLY with six hairstyles, no clothes or shoulders. Make each individual visually recognizable in silhouette. All hair medium/dark NEUTRAL CHARCOAL gray (player recolors). Use angular blade-like flat hair clumps, no fluffy circles. Design 1 cropped pixie, sharper upturned alert eyes; 2 clean side part, narrow observant eyes, square jaw; 3 straight asymmetric chin bob, composed almond eyes; 4 short jagged tousled fringe, mischievous eyebrows; 5 angular folded twin knots, focused eyes; 6 angular low ponytail, long reserved gaze. All eyes SIMPLE graphic upper lid, matte flat dark iris and ivory white, no highlights or iris texture. Nose is a flat small wedge, mouth a confident short mark. Unique faces but all neutral, listening. Show only one ear, both eyes clearly visible. Keep heads upright and both eye lines level. Short skin neck stubs centered beneath head for attachment.

### 分性别衣橱与平视素材

发型和服装以稳定的编号保存。首批男女各有三款可选发型，新增款式见[素材更新记录](art-updates.md)。已下架的高束发髻在旧存档中回退为侧分短发。虹膜使用独立着色区域，换瞳色时保留原图的眼形、眼线和眼白。

- `face/eyes-0.webp` 的自然眼取自首版程渡的立绘原图，保留炭黑上眼线、上缘被遮住的深色瞳仁和米白眼白。圆杏眼取自同一套首版立绘里眼裂较高的短发角色。细长眼由内置 ImageGen 参照程渡原稿生成，提示词为「轻微侧脸，视线平稳，上缘较平、外眼角收尖，上眼睑遮住块状瞳仁上沿。哑光平涂，无高光」。三个编号保持不变。
- 每张眼形图和对应的 `face/iris-<编号>.webp` 都使用 528 × 168 透明底板。后者用透明度标记可换色的瞳仁。左右眼分别对齐各自的脸部坐标，保留原画宽高比。
- `ui/cover-roles.webp`。沿用原始四格插画的左上格。女孩抬眼望向站务员，站务员低头回望；这张封面独立于舞台的视线设定。

### 现代服装

> Original angular CHIBI visual novel paper doll sprite atlas. 3 columns by 2 rows, six separately isolated complete sprites on transparent background, equal cell grid, clear margins. Low saturation, charcoal, dusty sage, slate, stone cream. Modern stylish Japanese graphic novel, clean graphic flat colors with no outlines and one hard-edged cel shadow. Characterful angular shapes, NOT rounded mascots or babies, not puffy. The shared body proportions are 3.6 heads tall, broad graphic head with a tapered jawline, crisp shoulder and sleeve shapes, compact hands and feet. Eye-level, mild 15-degree turn to screen right, gaze horizontally forward to the side, no raised chin, pupils aligned horizontally. No glow, no halo, no ground, no frames, text or annotations.Six costumed bodies ONLY, costume from collar opening to both shoes. No head, no bare neck above collar. Compact stylish angular 2.6-head-length bodies to fit a large head. Short limbs, angular shoulders, appealing silhouette, BOTH arms hang naturally, both hands visible relaxed at thighs, weight on one leg, other foot slightly forward. Neck opening at midline. Top row: charcoal school cardigan and pleated skirt; structured ivory blazer with slacks; belted charcoal-taupe detective trenchcoat. Bottom row: sage convenience shop apron and dark slacks; short crisp slate railway jacket with copper insignia and trousers; charcoal travel parka with dull mauve scarf. Wide spacing, no props.

### 古风、奇幻与科幻服装

> Original angular CHIBI visual novel paper doll sprite atlas. 3 columns by 2 rows, six separately isolated complete sprites on transparent background, equal cell grid, clear margins. Low saturation, charcoal, dusty sage, slate, stone cream. Modern stylish Japanese graphic novel, clean graphic flat colors with no outlines and one hard-edged cel shadow. Characterful angular shapes, NOT rounded mascots or babies, not puffy. The shared body proportions are 3.6 heads tall, broad graphic head with a tapered jawline, crisp shoulder and sleeve shapes, compact hands and feet. Eye-level, mild 15-degree turn to screen right, gaze horizontally forward to the side, no raised chin, pupils aligned horizontally. No glow, no halo, no ground, no frames, text or annotations.Six costumed bodies ONLY, costume from collar opening to both shoes. No head, no bare neck above collar. Compact stylish angular 2.6-head-length bodies for interchangeable large head. Short limbs, clean angular shoulders, BOTH arms hang naturally with both hands visible at sides, weight on one leg and other foot slightly forward. Top row: sage Chinese scholar hanfu and sash; dark terracotta swordsman robe with structured shoulders; dusty lilac traveling apothecary cloak with small herb satchel. Bottom row: moss-green ranger tunic and sturdy boots; gray-blue mechanic coverall with muted rust toolbelt; stone ivory futuristic courier armor with charcoal boots. Clean silhouettes and generous empty space between.

姿势设计时参照了视觉小说中人物并排对话的呈现方式，最终素材由上述提示词原创生成。参考资料见[《魔法使之夜》官方角色页](https://mahoyo-en.com/character/)。
