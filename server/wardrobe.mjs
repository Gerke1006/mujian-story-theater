import { hairs, outfits, portraitWardrobeFor, themes, wardrobeFor } from "../shared/catalog.mjs";

// Order reflects how typical each silhouette is for the setting. Alternatives are
// available to the director regardless of theme, including looks for visiting NPCs.
const recommendations = {
  rail: { male: { hair: [27, 14, 12], outfit: [13, 19, 26] }, female: { hair: [29, 26, 16], outfit: [28, 18, 25] } },
  school: { male: { hair: [30, 20, 19], outfit: [29, 20, 15] }, female: { hair: [16, 23, 28], outfit: [27, 14, 16] } },
  city: { male: { hair: [21, 18, 27], outfit: [19, 17, 26] }, female: { hair: [31, 24, 13], outfit: [30, 25, 18] } },
  river: { male: { hair: [32, 22, 14], outfit: [31, 21] }, female: { hair: [26, 28, 29], outfit: [24, 25] } },
  fantasy: { male: { hair: [22, 18, 32], outfit: [21, 26, 31] }, female: { hair: [33, 24, 26], outfit: [32, 23, 25] } },
  future: { male: { hair: [34, 19, 15], outfit: [33, 22, 26] }, female: { hair: [25, 31, 17], outfit: [18, 16, 30] } },
};

const names = { hair: hairs, outfit: outfits };
const aliases = {
  hair: {
    16: ["齐耳短发"], 19: ["短寸"], 23: ["齐刘海"], 25: ["高马尾"], 26: ["盘发"],
    28: ["双辫"], 29: ["低髻", "职业发髻"], 30: ["逗号头", "逗号刘海"], 31: ["侧剃", "剃侧发"],
    32: ["道髻", "武人髻", "顶髻", "高束发髻"], 33: ["半束发", "编发半束"], 34: ["斜切寸头", "板寸"],
  },
  outfit: {
    13: ["墨蓝制服", "站务员", "列车员"], 15: ["运动服"], 19: ["侦探风衣"], 21: ["巡林人", "游侠斗篷"],
    22: ["维修工装", "机务服"], 24: ["交领襦裙", "交领衣", "古风女装"], 25: ["侦探风衣"], 27: ["背带裙"],
    28: ["站务制服", "站服", "站务员", "列车员", "售票员"], 29: ["针织开衫校服", "针织校服", "男生校服", "学院开衫"],
    30: ["店员围裙", "便利店围裙", "夜班店员", "收银员"], 31: ["束袖短袍", "青色长衫", "江湖短袍", "渡口船夫"],
    32: ["炼金外套", "炼金术士", "坎肩斗篷", "见习药师", "紫色斗篷"], 33: ["巡检护具", "废土护具", "外勤防护服", "橙边检修服"],
  },
};

export const storyWardrobe = (theme, gender) => recommendations[theme]?.[portraitWardrobeFor(gender).model];

const genders = ["男", "女"];
const parts = ["hair", "outfit"];
export const wardrobeGuide = themes.map(({id, genre}) => `${id}（${genre}）` + genders.map(gender => {
  const wardrobe = storyWardrobe(id, gender);
  return `${gender}hair[${wardrobe.hair.join(",")}] outfit[${wardrobe.outfit.join(",")}]`;
}).join("；")).join("\n");

function longestMatch(description, candidates, wordsFor) {
  let length = 0;
  let best;
  for (const id of candidates) {
    for (const word of wordsFor(id)) {
      if (word && word.length > length && description.includes(word)) {
        length = word.length;
        best = id;
      }
    }
  }
  return best;
}

export function generatedPortrait(input, description, theme, index = 0) {
  const look = { ...input };
  const library = portraitWardrobeFor(look.gender);
  const available = wardrobeFor(look.gender);
  const suggested = storyWardrobe(theme, look.gender);
  const text = String(description ?? "").normalize("NFKC");
  for (const part of parts) {
    const original = look[part];
    let selected = original;
    if (typeof original === "string") selected = /^\d+$/.test(original) ? Number(original) : names[part].indexOf(original);
    // A published name in the description is stronger evidence than a model's selection.
    const exact = longestMatch(text, library[part], id => [names[part][id]]);
    const candidates = suggested ? [...new Set([...suggested[part], ...library[part]])] : library[part];
    const described = longestMatch(text, candidates, id => aliases[part][id] ?? []);
    // Keep valid historical inputs so the existing gender/legacy conversion still applies.
    const specified = Number.isInteger(selected) && names[part][selected] ? selected : undefined;
    const fit = exact ?? specified ?? described
      ?? longestMatch(text, available[part], id => [names[part][id]])
      ?? (suggested && suggested[part][index % suggested[part].length]);
    if (fit !== undefined) look[part] = fit;
  }
  return look;
}
