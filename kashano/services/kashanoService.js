import { FeedError, leadId } from "../../src/kashano/identity.js";
import { areaIndex, defaultAreas, filters, mapAreas } from "../feed.js";

export { leadId };

export function service(get) {
  return {
    async checkFilingStatus() {
      const status = await get("/users/me/services/filing/last");
      if (status?.state !== "SERVICE_STATE_ACTIVE") throw new FeedError("subscription-unconfirmed", 1800000);
      return Number.isFinite(status.activeDays) ? status.activeDays : null;
    },
    async fetchAreas() {
      const result = await get("/map/areas", { areas: mapAreas });
      const names = areaIndex(result);
      if (!names) throw new FeedError("invalid-area-map");
      return new Map([...defaultAreas, ...names]);
    },
    async fetchLeadsList(offset, count) {
      const result = await get("/leads", {
        ...filters, first: offset, count,
      });
      const rows = Array.isArray(result) ? result : result?.leads ?? result?.items;
      if (!Array.isArray(rows) || rows.length > count) throw new FeedError("invalid-list");
      return rows;
    },
    async fetchLeadDetail(id) {
      const detail = await get("/leads/" + encodeURIComponent(id));
      if (leadId(detail) !== id) throw new FeedError("id-mismatch");
      return detail;
    },
  };
}

export async function resolveAreas(api, logger, previous = defaultAreas) {
  try {
    return await api.fetchAreas();
  } catch (error) {
    if (!(error instanceof FeedError) || error.waitMs ||
        !["network-error", "upstream-unavailable", "invalid-area-map", "invalid-json"].includes(error.message)) throw error;
    logger?.warn("kashano.areas", "Using cached Kashano areas", { reason: error.message, areas: previous.size });
    return previous;
  }
}
