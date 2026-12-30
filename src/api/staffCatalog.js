import { listingText } from "../utils/listingText.js";
import { catalogId, isCatalogId } from "../storage/combinedCatalog.js";
import { privateRecords, privateSettings } from "../kashano/privateRecords.js";
import { kashanoMapPoint } from "../kashano/mapPoint.js";

const keyPattern = /^[A-Za-z0-9_-]{1,200}$/;
const protectedLabel = /\b(?:divar|kashano)(?:cdn)?\b|کاشانو|(?:سایت|پلتفرم|اپلیکیشن|آگهی در)\s+د[یي]وار/gi;
const clean = value => typeof value === "string"
  ? listingText(value).replace(protectedLabel, " ").trim() : value;

// Older score snapshots include nested comparison URLs, and older catalog
// rows can carry source metadata in several places. Do not mutate the cache.
export function neutralMarketData(value) {
  if (typeof value === "string") {
    if (!/divar|kashano|د[یي]وار|کاشانو/i.test(value)) return value;
    // Historical runs can embed canonical IDs and provider codes inside
    // otherwise safe fields. A word boundary doesn't match an underscore.
    return clean(value
      .replace(/https?:\/\/[^\s]*?(?:divar(?:cdn)?|kashano)\.(?:com|ir)\b[^\s]*/gi, "")
      .replace(/\b(?:divar|kashano)_[A-Za-z0-9_-]+/gi, ""));
  }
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
  const result = neutralMarketData(detail);
  result.listing.token = token;
  return result;
}

export async function catalogMapPoint(row, connection, principal) {
  if (row.source?.provider !== "kashano") return row.coordinates;
  const point = kashanoMapPoint(row.coordinates);
  if (point || !connection?.db || !process.env.KASHANO_PRIVATE_KEY) return point;
  const config = privateSettings(connection.db.databaseName, process.env);
  return privateRecords(connection, config).readMapPoint(row.token.slice("kashano_".length), principal);
}

// The photo routes accept indices 0–99. Summary rows only carry the count.
// Full Divar rows have the actual array and may predate a reliable count.
function catalogPhotoCount(row, summary = false) {
  const count = summary || row.source?.provider === "kashano"
    ? row.imageCount ?? row.images?.length
    : row.images?.length;
  return Number.isInteger(count) && count > 0 ? Math.min(100, count) : 0;
}

// A catalog row has already passed the listing projection. Keep provider
// provenance, collection IDs and direct CDN addresses out of staff responses.
export function staffListing(row, { admin = false, summary = false, photoBase = "/api/catalog" } = {}) {
  const { _id, token, source, url, images, advertiserSignals, publication, lifecycle, quality, coordinates,
    media, marketScore, listingEvidence, extraction, ...fields } = row;
  const provider = source?.provider ?? "divar";
  const id = admin ? token : catalogId(row);
  const count = catalogPhotoCount(row, summary);
  const photos = Array.from({ length: summary ? Math.min(1, count) : count }, (_, index) => {
    const path = photoBase + "/" + encodeURIComponent(id) + "/photos/" + index;
    return { url: path, thumbnailUrl: path + "?thumb=1", isPrimary: !index };
  });
  const result = {
    ...fields, token: id, title: clean(row.title), description: clean(row.description),
    images: photos, imageCount: count,
    quality: quality && { outcome: quality.outcome, score: quality.score },
    coordinates: summary && provider === "kashano" ? undefined
      : coordinates && { latitude: coordinates.latitude, longitude: coordinates.longitude, accuracy: coordinates.accuracy },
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
    // Older photos are stored as /api/files?path=<filename>. Only this
    // endpoint needs a query, and its single value must be a flat filename.
    const file = kashano && url.hostname === "www.kashano.ir" && url.pathname === "/api/files"
      ? url.searchParams.get("path") : null;
    const validFile = file && /^[a-z\d_-]{1,160}\.(?:jpe?g|png|webp|avif)$/i.test(file);
    const allowed = kashano ? url.hostname === "pics.kashano.ir" || validFile : /(^|\.)divarcdn\.(com|ir)$/i.test(url.hostname);
    if (!allowed || url.username || url.password || url.port || !["http:", "https:"].includes(url.protocol)) return null;
    url.protocol = "https:";
    url.search = "";
    if (validFile) url.searchParams.set("path", file);
    url.hash = "";
    return url;
  } catch { return null; }
}

// Kashano's CDN serves photos as binary downloads. Infer a raster MIME type
// from the bytes only, never from a provider filename or user input.
export function rasterType(bytes) {
  if (bytes.length < 12) return null;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (bytes.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"))) return "image/png";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  if (bytes.toString("latin1", 4, 12) === "ftypavif") return "image/avif";
  return null;
}

export async function catalogPhoto(row, index, thumb, connection, principal, response, fetchImpl = fetch) {
  const kashano = row.source?.provider === "kashano";
  if (!Number.isInteger(index) || index < 0 || index >= catalogPhotoCount(row)) return false;
  let photos = row.images;
  if (kashano) {
    const config = privateSettings(connection.db.databaseName, process.env);
    photos = await privateRecords(connection, config).readImages(row.token.slice("kashano_".length), principal);
    // Coverage counts non-empty entries. Preserve that order for photo indices.
    photos = photos.filter(value => typeof value === "string" ? value.trim() : value != null);
  }
  const image = photos?.[index];
  const url = catalogPhotoUrl((thumb && image?.thumbnailUrl) || image?.url || image, kashano);
  if (!url) return false;
  const file = await fetchImpl(url, { signal: AbortSignal.timeout(8000), redirect: "error", headers: { accept: "image/*" } });
  const type = file.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  const binary = kashano && type === "application/octet-stream";
  const maxBytes = 8 * 1024 * 1024;
  if (!file.ok || (!binary && !/^image\/(?:jpeg|png|webp|avif)$/i.test(type)) || Number(file.headers.get("content-length")) > maxBytes) {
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
  const data = Buffer.concat(parts);
  const contentType = binary ? rasterType(data) : type;
  if (!contentType) return false;
  response.writeHead(200, {
    "Content-Type": contentType, "Content-Length": size, "Cache-Control": "private, max-age=300",
    "Cross-Origin-Resource-Policy": "same-origin", "X-Content-Type-Options": "nosniff",
  });
  response.end(data);
  return true;
}

export function parseCatalogRequest(url) {
  const path = url.pathname.slice("/api/catalog".length);
  if (path === "") return { mode: "list" };
  if (path === "/districts" || path === "/facets") return { mode: path.slice(1) };
  const [, token, action, index, extra] = path.split("/");
  if (!keyPattern.test(token ?? "") || extra !== undefined) return null;
  if (!action && index === undefined) return { mode: "detail", token };
  if (["matches", "history"].includes(action) && index === undefined) return { mode: action, token };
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
