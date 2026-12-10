export const themes = [
  {
    id: "rail",
    genre: "规则怪谈",
    title: "末班站台",
    scenes: ["末班站台", "列车车厢", "值班室"],
    opening: "乘车守则写着「只回答第一次报站」。广播响起了你的名字。",
    npc: "程渡",
    role: "站务员",
    look: "深色波浪背梳，墨蓝短夹克，神情安静",
    item: "黄铜钥匙",
    use: "挂牌上刻着值班室的门号。",
    rule: "列车启动后车门锁死。第二次报站不可应答。",
    secret: "当玩家在值班室查看交班簿，才可揭示程渡曾是失踪的上一任值班员。",
    outfit: 13,
    hair: 27,
  },
  {
    id: "school",
    genre: "校园日常",
    title: "给明年的信",
    scenes: ["教室", "社团活动室", "放学路口"],
    opening: "社团即将解散，今天却收到一封寄给明年新生的信。",
    npc: "夏弥",
    role: "社团副社长",
    look: "齐颌短发，石榴红背带裙",
    item: "未拆的信",
    use: "信封上的地址是社团活动室。",
    rule: "校园里的谜团都有现实原因。",
    secret: "比对社刊笔迹后可以发现寄件人是毕业的前社长。",
    outfit: 27,
    hair: 16,
  },
  {
    id: "city",
    genre: "都市悬疑",
    title: "昨日来客",
    scenes: ["公寓", "便利店", "雨夜街道"],
    opening: "便利店员退给你一串钥匙，说你昨晚来过两次。",
    npc: "闻序",
    role: "夜班店员",
    look: "深棕短卷侧梳，岩蓝旅行马甲",
    item: "备用钥匙",
    use: "其中一枚钥匙带着新的刮痕。",
    rule: "每条线索都能在城市的真实事件中得到解释。",
    secret: "查看两张收银单后才可发现两位客人使用了相同的会员号。",
    outfit: 26,
    hair: 21,
  },
  {
    id: "river",
    genre: "古风江湖",
    title: "渡口三封书",
    scenes: ["客栈", "山门", "渡口", "江边茶棚"],
    opening: "你受托送一封家书，到渡口时有三个人来认领。",
    npc: "沈汀",
    role: "渡口船夫",
    look: "束顶武人髻，靛青束袖短袍",
    item: "蜡封家书",
    use: "蜡印上留有半片柳叶。",
    rule: "轻功不能凭空渡过宽江，渡江需要船或桥。",
    secret: "将两半柳叶印合拢后才能知道真正的收信人。",
    outfit: 31,
    hair: 32,
  },
  {
    id: "fantasy",
    genre: "西式奇幻",
    title: "记忆典当行",
    scenes: ["旅店", "公会大厅", "森林遗迹"],
    opening: "队伍招募寻路人，报酬是一段被典当的记忆。",
    npc: "伊芙",
    role: "见习药师",
    look: "银色月桂半束发，雾紫炼金外套",
    item: "记忆当票",
    use: "凭当票可调查一笔典当记录。",
    rule: "每次赎回记忆都需要原主同意。",
    secret: "当原主触摸当票时才会显现真正的典当日期。",
    outfit: 32,
    hair: 33,
  },
  {
    id: "future",
    genre: "科幻末世",
    title: "第零号交班",
    scenes: ["避难所", "控制室", "废城", "信号塔"],
    opening: "停用十年的避难所发来交班请求，值班表上有你的签名。",
    npc: "陆遥",
    role: "维修技师",
    look: "深色斜切板寸，铁锈巡检护具",
    item: "检修卡",
    use: "可读取控制室的维护日志。",
    rule: "失电区域的设备需要接通备用电源才能工作。",
    secret: "恢复电源并查询日志后才可发现交班请求来自一份延时指令。",
    outfit: 33,
    hair: 34,
  },
];
export const outfits = [
  "学院针织衫",
  "米色校服",
  "侦探风衣",
  "店员围裙",
  "站务制服",
  "旅行外套",
  "青衫",
  "侠客服",
  "药师斗篷",
  "游侠装",
  "检修服",
  "防护服",
  "", // 保留已下架值日生雨衣的编号，旧存档仍可读取。
  "墨蓝短夹克",
  "灰紫短外套",
  "青灰运动夹克",
  "灰莓牛角扣外套",
  "橄榄邮差工装",
  "墨蓝短工装",
  "卡其长风衣",
  "茶褐学院马甲",
  "石绿巡林短披",
  "铅蓝机务连身服",
  "乳白针织长裙",
  "月白交领短衫",
  "墨棕侦探短斗篷",
  "岩蓝旅行马甲",
  "石榴红背带裙",
  "雾蓝站务制服",
  "燕麦开衫校服",
  "苔绿夜班围裙",
  "靛青束袖短袍",
  "雾紫炼金外套",
  "铁锈巡检护具",
];
export const hairs = [
  "利落短发",
  "侧分短发",
  "齐耳短发",
  "蓬松碎发",
  "双髻",
  "束发",
  "", "", // 已下架的高束发髻和侧编短辫。永久保留旧编号。
  "掖耳短发",
  "外翘水波发",
  "中分短发",
  "露额背梳",
  "折角侧分",
  "外翘短发",
  "清爽背梳",
  "层次碎发",
  "齐颌短发",
  "低束马尾",
  "狼尾短发",
  "短碎寸发",
  "中分帘发",
  "短卷侧梳",
  "低束半长发",
  "齐刘海垂肩发",
  "侧分波浪披发",
  "高束马尾",
  "低盘发",
  "波浪背梳",
  "贴耳双辫",
  "值班低髻",
  "蓬松逗号刘海",
  "侧剃短鲍伯",
  "束顶武人髻",
  "月桂半束发",
  "斜切板寸",
];
// IDs are permanent art references; the two wardrobes only share swatches for color and facial features.
export const portraitLibraryReady = true;
const malePortrait = { model: "male", hair: [12, 14, 15, 18, 19, 20, 21, 22, 27, 30, 32, 34], outfit: [13, 15, 17, 19, 20, 21, 22, 26, 29, 31, 33], color: "#696d7f", eyeColor: "#818083" };
const femalePortrait = { model: "female", hair: [13, 16, 17, 23, 24, 25, 26, 28, 29, 31, 33], outfit: [14, 16, 18, 23, 24, 25, 27, 28, 30, 32], color: "#80636e", eyeColor: "#878484" };
// Retired IDs remain in snapshots. These visual aliases keep similar silhouettes distinct.
const maleLegacyHair = { 0: 14, 1: 12, 3: 15, 10: 12, 11: 14 };
const femaleLegacyHair = { 2: 16, 4: 17, 5: 17, 7: 16, 8: 16, 9: 13 };
const isFemale = gender => gender === "女" || gender === "女性";
export const portraitWardrobeFor = gender => isFemale(gender) ? femalePortrait : malePortrait;
const maleWardrobe = { hair: [1, 3, 0, 10, 11, ...malePortrait.hair], outfit: [1, 3, 4, 6, 9, 10, ...malePortrait.outfit] };
const femaleWardrobe = { hair: [2, 4, 5, 8, 9, ...femalePortrait.hair], outfit: [0, 2, 5, 7, 8, 11, ...femalePortrait.outfit] };
export const wardrobeFor = gender => isFemale(gender) ? femaleWardrobe : maleWardrobe;
export function portraitParts(look, gender = look.gender, keepDyes = true) {
  const wardrobe = portraitWardrobeFor(gender);
  const fallback = isFemale(gender) ? femaleLegacyHair : maleLegacyHair;
  return {
    ...look,
    gender: isFemale(gender) ? "女" : "男",
    hair: wardrobe.hair.includes(look.hair) ? look.hair
      : (Number.isInteger(look.hair) ? fallback[look.hair] : undefined) ?? wardrobe.hair[0],
    outfit: wardrobe.outfit.includes(look.outfit) ? look.outfit : wardrobe.outfit[0],
    color: keepDyes ? look.color : wardrobe.color,
    eyeColor: keepDyes ? look.eyeColor : wardrobe.eyeColor,
  };
}
export function resolveHair(id, gender) {
  if (id === 7 && wardrobeFor(gender) === femaleWardrobe) return 8;
  return Number.isInteger(id) && hairs[id] ? id : defaultAvatar.hair;
}
export function dressForGender(look, gender) {
  const target = wardrobeFor(gender);
  const other = target === maleWardrobe ? femaleWardrobe : maleWardrobe;
  const match = (key) => target[key].includes(look[key]) ? look[key]
    : target[key][Math.min(Math.max(0,other[key].indexOf(look[key])), target[key].length - 1)];
  return { ...look, gender:target === femaleWardrobe ? "女" : "男", hair:match("hair"), outfit:match("outfit") };
}
export const faceOptions = {
  brow: ["平眉", "细挑眉", "浓眉"],
  eyes: ["自然眼", "细长眼", "圆杏眼"],
  nose: ["小巧鼻", "挺直鼻", "短翘鼻"],
  mouth: ["自然唇", "上扬唇", "薄唇"],
};
export const expressions = /** @type {const} */ ([
  "平静", "微笑", "担忧", "惊讶", "坚定", "开心", "困惑", "害羞", "生气", "失落", "紧张", "闭眼笑",
]);
export const poses = /** @type {const} */ ([
  "站立", "招手", "摊手", "指向", "抱臂", "叉腰", "后撤",
  "按胸", "托腮", "掩口", "背手", "握拳", "合掌",
]);
// The order matches the pose sprites for every published outfit.
export const poseFiles = [
  "", "-wave", "-explain", "-point", "-folded", "-hips", "-step",
  "-chest", "-think", "-cover", "-behind", "-fist", "-palms",
];
export const defaultAvatar = {
  gender: "男",
  hair: 1,
  color: "#343f48",
  eyeColor: "#636262",
  skin: 1,
  outfit: 4,
  brow: 0,
  eyes: 0,
  nose: 0,
  mouth: 0,
};
export const builtins = themes.map(t => ({
  id: t.id,
  title: t.title,
  tags: [t.genre],
  theme: t.id,
  original: "",
  world: t.rule,
  rules: t.rule,
  opening: t.opening,
  characters: t.npc + "｜" + t.role + "｜" + t.look,
  items: t.item + "｜1｜" + t.use,
  secrets: t.secret,
  conflicts: [],
  builtin: true,
  roles: [{ id: t.id + "-npc", name: t.npc, description: t.role + "，" + t.look, present: true,
    look: { ...defaultAvatar, gender: ["school", "fantasy"].includes(t.id) ? "女" : "男", outfit: t.outfit, hair: t.hair,
      color: t.id === "fantasy" ? "#b9b7bd" : t.id === "city" ? "#66544d" : "#324352" } }],
  props: [{ name: t.item, qty: 1, holder: "玩家", use: t.use, properties: "", worldLink: "", roleIds: [] }],
}));
const retiredScenes = new Map([
  ["school:3", { name: "自行车棚", backdrop: 2 }],
]);
export function sceneName(theme, scene) {
  return retiredScenes.get(theme + ":" + scene)?.name ??
    themes.find(t => t.id === theme)?.scenes[scene] ?? "未知地点";
}
export function bg(theme, scene = 0) {
  const collection = themes.find(t => t.id === theme) ?? themes[0];
  const backdrop = retiredScenes.get(theme + ":" + scene)?.backdrop ?? (collection.scenes[scene] ? scene : 0);
  return "/art/" + collection.id + "-" + backdrop + ".webp";
}

export function canStartTemplate(spec) {
  return !spec.pendingImport && !spec.conflicts?.length &&
    (!spec.draft || [spec.title, spec.world, spec.rules, spec.opening, spec.original, spec.supplement,
      spec.characters, spec.items].some(value => value?.trim()) || !!(spec.roles?.length || spec.props?.length));
}
