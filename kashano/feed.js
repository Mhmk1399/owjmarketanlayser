import snapshot from "./areas.json" with { type: "json" };
import { filters, mapAreas } from "../src/kashano/filters.js";
export { filters, mapAreas, feedReferer, feedKey } from "../src/kashano/filters.js";

// Keep provider IDs separate from the Analytics/Divar location hierarchy.
// Several streets are children of more than one selected parent.
export function areaIndex(roots) {
  if (!Array.isArray(roots) || roots.map(r => Number(r?.areaID)).sort((a,b) => a-b).join(",") !== mapAreas) return null;
  const names = new Map();
  function add(row) {
    const id = Number(row?.areaID);
    const name = typeof row?.name === "string" && row.name.trim();
    if (!Number.isSafeInteger(id) || id <= 0 || !name || name.length > 120 ||
        /[\x00-\x1f<>@]|[0-9۰-۹٠-٩]{7}/u.test(name) || (names.has(id) && names.get(id) !== name)) return false;
    names.set(id, name);
    return true;
  }
  for (const root of roots) {
    if (!add(root) || !Array.isArray(root.children) || !root.children.every(add)) return null;
  }
  return names;
}

export const defaultAreas = areaIndex(snapshot);
if (!defaultAreas) throw new Error("Invalid Kashano area snapshot");

const dealTypes = new Set(filters.dTypes.split(","));

// Details can be sparse. Only inherit missing fields from a filtered list row.
export function inFeed(row, areas, summary = {}) {
  const address = row?.address;
  const id = address?.areaID ?? address?.area?.areaID ?? row?.areaID ?? summary.kashanoAreaId;
  const type = row?.eType ?? (summary.type === "apartment" ? "APARTMENT" : null);
  const deal = row?.lead?.dType ?? row?.dealType ?? summary.deal;
  return type === filters.eTypes && dealTypes.has(deal) && areas.has(Number(id)) &&
    (row?.lead?.state == null || row.lead.state === "LEAD_STATE_ACTIVE") &&
    (row?.archiveLabel == null || row.archiveLabel === filters.archiveLabel);
}
