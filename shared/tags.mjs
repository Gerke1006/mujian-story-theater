/** Keep user spelling and order. Tags describe the story independently of its background art. */
export function storyTags(values) {
  if (!Array.isArray(values)) return [];
  return [...new Set(values.filter(v=>typeof v==="string").map(v=>v.trim()).filter(Boolean))];
}
