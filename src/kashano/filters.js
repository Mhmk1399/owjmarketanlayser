import { createHash } from "node:crypto";

// Kashano's two endpoints use the same parent IDs in different orders.
export const filters = Object.freeze({
  areas: "596,578,585,583,423,413,408,404,394,381,375,363,227,222,220,218,213,210,202,201,200,194,175,167,419,429,589,610,617",
  sources: "kashano,mine",
  archiveLabel: "LABEL_ACTIVE",
  eTypes: "APARTMENT",
  dTypes: "SALE_OR_EXCHANGE,ADVANCE_SALE",
});
export const mapAreas = filters.areas.split(",").map(Number).sort((a, b) => a - b).join(",");
export const feedReferer = "https://www.kashano.ir/leads/?eType=APARTMENT&dType=SALE&areas=" + filters.areas + "&kashano=1";
export const feedKey = createHash("sha256").update(JSON.stringify(filters)).digest("hex");
