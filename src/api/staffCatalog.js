import { listingText } from "../../dashboard/src/listingLabels.js";
import { catalogId, isCatalogId } from "../storage/combinedCatalog.js";
import { privateRecords, privateSettings } from "../kashano/privateRecords.js";

const keyPattern = /^[A-Za-z0-9_-]{1,200}$/;
const protectedLabel = /\b(?:divar|kashano)(?:cdn)?\b|کاشانو|(?:سایت|پلتفرم|اپلیکیشن|آگهی در)\s+د[یي]وار/gi;
const clean = value => typeof value === "string"
  ? listingText(value).replace(protectedLabel, " ").trim() : value;

// Older score snapshots include nested comparison URLs, and older catalog
// rows can carry source metadata in several places. Do not mutate the cache.
export function neutralMarketData(value) {
  if (typeof value === "string")
    return /divar|kashano|د[یي]وار|کاشانو/i.test(value) ? clean(value) : value;
  if (Array.isArray(value)) return value.map(neutralMarketData);
  if (!value || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype) return value;
  return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => {
    if (/^(?:externalId|provider|sourceNeighborhoodSlug|locationProvenance|extraction|contactPhone|contact)$/i.test(key) ||
        /kashano|divar/i.test(key) || (key === "source" && (typeof item === "string" || item?.provider)) ||
        (/url$/i.test(key) && typeof item === "string" && /^https?:/i.test(item))) return [];
    return [[key, neutralMarketData(item)]];
  }));
}

export function staffScoreDetail(detail, token) {
  return neutralMarketData({ ...detail, listing: { ...detail.listing, token } });
}

// A catalog row has already passed the listing projection. Keep provider
// provenance, collection IDs and direct CDN addresses out of staff responses.
export function staffListing(row, { admin = false, summary = false } = {}) {
  const { _id, token, source, url, images, advertiserSignals, publication, lifecycle, quality, coordinates,
    media, marketScore, listingEvidence, extraction, ...fields } = row;
  const provider = source?.provider ?? "divar";
  const id = admin ? token : catalogId(row);
  const count = provider === "kashano" ? Math.min(100, row.imageCount || 0) : (images?.length || 0);
  const photos = Array.from({ length: summary ? Math.min(1, count) : count }, (_, index) => {
    const path = "/api/catalog/" + encodeURIComponent(id) + "/photos/" + index;
    return { url: path, thumbnailUrl: path + "?thumb=1", isPrimary: !index };
  });
  const result = {
    ...fields, token: id, title: clean(row.title), description: clean(row.description),
    images: photos, imageCount: row.imageCount ?? count,
    quality: quality && { outcome: quality.outcome, score: quality.score },
    coordinates: coordinates && { latitude: coordinates.latitude, longitude: coordinates.longitude, accuracy: coordinates.accuracy },
    publication: publication && { at: publication.at, text: clean(publication.text),
      firstSeenFallback: publication.source === "first-seen-fallback" },
    lifecycle: lifecycle && { status: lifecycle.status, detailFetchedAt: lifecycle.detailFetchedAt,
      lastContentChangedAt: lifecycle.lastContentChangedAt, lastDiscoveredAt: lifecycle.lastDiscoveredAt },
    listingEvidence: listingEvidence && {
      ...listingEvidence,
      run: { completeness: listingEvidence.run?.completeness, failedDetails: listingEvidence.run?.failedDetails },
      score: { ...listingEvidence.score, explanations: listingEvidence.score?.explanations?.map(clean) },
    },
  };
  if (marketScore) result.marketScore = { ...marketScore, token: id };
  if (admin) return { ...result, source: { provider }, url, advertiserSignals, extraction };
  return neutralMarketData(result);
}

// Never accept a URL from a browser. Resolve the requested image index from
// the stored listing, then fetch only a known image host without redirects.
export function catalogPhotoUrl(value, kashano) {
  try {
    const url = new URL(value);
    const allowed = kashano ? url.hostname === "pics.kashano.ir" : /(^|\.)divarcdn\.(com|ir)$/i.test(url.hostname);
    if (!allowed || url.username || url.password || url.port || !["http:", "https:"].includes(url.protocol)) return null;
    url.protocol = "https:";
    url.search = "";
    url.hash = "";
    return url;
  } catch { return null; }
}

export async function catalogPhoto(row, index, thumb, connection, principal, response, fetchImpl = fetch) {
  const kashano = row.source?.provider === "kashano";
  if (index >= (row.imageCount ?? row.images?.length ?? 0)) return false;
  let photos = row.images;
  if (kashano) {
    const config = privateSettings(connection.db.databaseName, process.env);
    photos = await privateRecords(connection, config).readImages(row.token.slice("kashano_".length), principal);
  }
  const image = photos?.[index];
  const url = catalogPhotoUrl((thumb && image?.thumbnailUrl) || image?.url || image, kashano);
  if (!url) return false;
  const file = await fetchImpl(url, { signal: AbortSignal.timeout(8000), redirect: "error", headers: { accept: "image/*" } });
  const type = file.headers.get("content-type")?.split(";")[0].trim();
  const maxBytes = 8 * 1024 * 1024;
  if (!file.ok || !/^image\/(?:jpeg|png|webp|avif)$/i.test(type) || Number(file.headers.get("content-length")) > maxBytes) {
    await file.body?.cancel();
    return false;
  }
  const parts = [];
  let size = 0;
  for await (const chunk of file.body) {
    size += chunk.length;
    if (size > maxBytes) return false;
    parts.push(chunk);
  }
  if (!size) return false;
  response.writeHead(200, {
    "Content-Type": type, "Content-Length": size, "Cache-Control": "private, max-age=300",
    "Cross-Origin-Resource-Policy": "same-origin", "X-Content-Type-Options": "nosniff",
  });
  response.end(Buffer.concat(parts));
  return true;
}

export function parseCatalogRequest(url) {
  const path = url.pathname.slice("/api/catalog".length);
  if (path === "") return { mode: "list" };
  if (path === "/districts" || path === "/facets") return { mode: path.slice(1) };
  const [, token, action, index, extra] = path.split("/");
  if (!keyPattern.test(token ?? "") || extra !== undefined) return null;
  if (!action && index === undefined) return { mode: "detail", token };
  if (action === "matches" && index === undefined) return { mode: "matches", token };
  if (action === "photos" && /^(?:0|[1-9]\d?)$/.test(index)) return { mode: "photos", token, index: Number(index) };
  return null;
}

export async function assignmentKeys(store, rawTokens) {
  // Keep old Divar keys stable for Web. Use the same neutral reference for
  // a Kashano poster whether the assignee saw the staff or admin card.
  const selected = rawTokens.filter(t => isCatalogId(t) || t.startsWith("kashano_"));
  const records = selected.length ? await store.catalogRows(selected, { identity: true }) : new Map();
  return rawTokens.map(token => {
    const row = records.get(token);
    if (!row) return selected.includes(token) ? null : token;
    return row.token.startsWith("kashano_") ? catalogId(row) : row.token;
  });
}
