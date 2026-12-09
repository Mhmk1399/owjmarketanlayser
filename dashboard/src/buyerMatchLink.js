const numericFields = ["minPrice", "maxPrice", "minDeposit", "maxDeposit", "minRent", "maxRent", "minArea", "maxArea", "minRooms", "maxBuildingAge"];
const arrayFields = ["propertyTypes", "locations", "requiredAmenities", "optionalAmenities"];

/** Hash stays client-side; only allow known search fields, never customer data. */
export function buyerRequirementFromHash(hash, defaults) {
  if (typeof hash !== "string" || hash.length > 12000 || !hash.startsWith("#filters=")) return null;
  try {
    const source = JSON.parse(new URLSearchParams(hash.slice(1)).get("filters"));
    if (!source || typeof source !== "object" || Array.isArray(source) || !["buy", "rent"].includes(source.transactionType)) return null;
    const result = { ...defaults, transactionType: source.transactionType };
    for (const key of arrayFields) result[key] = Array.isArray(source[key]) ? [...new Set(source[key].filter(item => typeof item === "string" && item.length > 0 && item.length <= 120))].slice(0, 30) : [];
    for (const key of numericFields) result[key] = typeof source[key] === "number" && Number.isFinite(source[key]) && source[key] >= 0 ? String(source[key]) : "";
    if (["low", "normal", "high", "immediate"].includes(source.urgency)) result.urgency = source.urgency;
    if (["unknown", "ready", "needs_financing", "not_ready"].includes(source.financingStatus)) result.financingStatus = source.financingStatus;
    return result;
  } catch { return null; }
}

export function buyerSearchPayload(requirement) {
  const result = { ...requirement };
  for (const key of numericFields) result[key] = requirement[key] === "" || requirement[key] == null ? null : Number(requirement[key]);
  return result;
}
