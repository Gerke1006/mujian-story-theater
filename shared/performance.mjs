export const mouthShapes = /** @type {const} */ (["small", "open", "round", "wide"]);

/** Timed mouth shapes for a displayed line. Han characters use a visual cadence. */
export function speechFrames(text) {
  const frames = [];
  let end = 0;
  let spoken = 0;
  function hold(shape, duration) {
    end += duration;
    frames.push({ shape, end });
  }
  for (const character of text.trim()) {
    if (end >= 15000) break;
    if (!/[\p{L}\p{N}]/u.test(character)) {
      hold(null, /[。！？!?…]/.test(character) ? 260 : /[，；、：,;:]/.test(character) ? 155 : 55);
      continue;
    }
    const shape = /[ou]/i.test(character) ? "round"
      : /[ae]/i.test(character) ? "wide"
      : mouthShapes[(character.codePointAt(0) + spoken) % mouthShapes.length];
    hold(shape, 95 + (spoken % 4) * 12);
    if (++spoken % 3 === 0) hold(null, 45);
  }
  return frames;
}
