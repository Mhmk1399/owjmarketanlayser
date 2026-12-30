// Imported titles and descriptions may include a source link or page suffix.
// Keep the original data and words describing an actual wall intact.
export function listingText(value) {
  if (typeof value !== "string") return "";
  return value
    .replace(/\b(?:https?:\/\/)?(?:[\w-]+\.)?(?:divar|kashano)\.ir\b(?:[/?#][^\s،؛<>)]*)?/gi, "")
    .replace(/[|｜–—-]\s*(?:د[یي]وار|divar|کاشانو|kashano)\s*$/i, "")
    .trim();
}

export function listingTitle(value) {
  return listingText(value) || "آگهی بدون عنوان";
}
