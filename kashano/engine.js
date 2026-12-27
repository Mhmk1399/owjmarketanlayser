// backend/kashano/engine.js
const kashanoService = require('./services/kashanoService');
const KashanoLead = require('./models/KashanoLead');
const config = require('./config');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const getRandomDelay = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;
const isAuthError = (err) => [401, 403].includes(err?.response?.status);

/**
 * Safely converts Persian/Arabic numbers or strings to a JS Number.
 * Returns null if invalid or NaN (never returns NaN to avoid Mongoose CastErrors).
 */
function cleanNumber(val) {
  if (val === null || val === undefined || val === '') return null;
  if (Array.isArray(val)) return cleanNumber(val[0]);
  if (typeof val === 'number') return isNaN(val) ? null : val;

  if (typeof val === 'string') {
    const normalized = val
      .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
      .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/[,\s،تومانریال]/g, '')
      .trim();

    const parsed = parseFloat(normalized);
    return isNaN(parsed) ? null : parsed;
  }

  return null;
}

/**
 * Normalizes Persian/Arabic digits and strips non-numeric characters from phone numbers.
 */
function cleanPhone(val) {
  if (!val) return null;
  const cleaned = String(val)
    .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[^\d+]/g, '')
    .trim();
  return cleaned.length >= 8 ? cleaned : null;
}

/**
 * Removes null, undefined, and empty array keys so that list-feed updates
 * do not overwrite already-hydrated details (like phone numbers).
 */
function compactForUpdate(obj) {
  const out = {};
  for (const [key, val] of Object.entries(obj)) {
    if (val === null || val === undefined || val === '') continue;
    if (Array.isArray(val) && val.length === 0) continue;
    if (key === 'location' && (val.latitude == null || val.longitude == null)) continue;
    out[key] = val;
  }
  return out;
}

/**
 * Calculates current Jalali (Shamsi) year dynamically.
 */
function getCurrentJalaliYear() {
  try {
    const y = new Intl.DateTimeFormat('en-US-u-ca-persian', { year: 'numeric' }).format(new Date());
    return parseInt(y, 10) || 1404;
  } catch {
    return 1404;
  }
}

class KashanoEngine {
  constructor() {
    this.isRunning = false;
  }

  /**
   * Normalizes both List view and Detail view items into the standard KashanoLead schema
   */
  normalizePayload(raw) {
    const lead = raw.lead || {};
    const contact = lead.contact || raw.contact || {};
    const address = raw.address || {};
    const price = lead.price || raw.price || {};
    const facilities = Array.isArray(raw.facilities) ? raw.facilities : [];

    // Kashano stores ID in lead._id or top-level _id
    const id = lead._id || raw._id || raw.id || lead.id || raw.leadId;
    if (!id) return null;

    // Contacts
    const phone = cleanPhone(contact.tel1) || cleanPhone(contact.tel2) || cleanPhone(raw.phone);
    const secondaryPhone = cleanPhone(contact.tel2) !== phone ? cleanPhone(contact.tel2) : null;
    const ownerName = contact.name || raw.ownerName || null;

    // Descriptions: Kashano gives `lead.dscr` as an array of bullet strings
    let description = '';
    if (Array.isArray(lead.dscr)) {
      description = lead.dscr.filter(Boolean).join('\n');
    } else if (typeof lead.dscr === 'string') {
      description = lead.dscr;
    } else if (raw.description) {
      description = raw.description;
    }

    // Amenities
    const hasElevator = facilities.includes('ASANSOR');
    const hasStorage = facilities.includes('ANBARI');
    const hasBalcony = facilities.includes('BALKON');
    const parkingCount = cleanNumber(raw.parking) || (facilities.includes('PARKING') ? 1 : 0);
    const hasParking = parkingCount > 0;

    // Age / Build Year calculation (e.g. 1393)
    let buildYear = cleanNumber(raw.age);
    let calculatedAge = null;
    const currentJalaliYear = getCurrentJalaliYear();
    if (buildYear && buildYear > 1300) {
      calculatedAge = Math.max(0, currentJalaliYear - buildYear);
    } else if (buildYear && buildYear <= 100) {
      calculatedAge = buildYear;
      buildYear = currentJalaliYear - calculatedAge;
    }

    // Floor extraction: Kashano stores floor as an array (e.g., [3])
    const floor = cleanNumber(raw.floor);

    // Area: In Kashano, area is stored in `sizeSubs`
    const area = cleanNumber(raw.sizeSubs) || cleanNumber(raw.area) || cleanNumber(raw.size);

    // District
    const district = address.area?.name || (typeof address.area === 'string' ? address.area : null) || raw.district || '';

    // Title fallback
    const eTypeFarsi = raw.eType === 'APARTMENT' ? 'آپارتمان' : (raw.eType || 'ملک');
    const title = raw.title || `${eTypeFarsi} ${area ? area + ' متری' : ''} ${district ? 'در ' + district : ''}`.trim();

    return {
      kashanoId: String(id),
      code: lead.code ? String(lead.code) : null,
      phone,
      secondaryPhone,
      ownerName,
      eType: raw.eType || 'APARTMENT',
      dealType: lead.dType || raw.dealType || 'SALE',
      fillState: lead.fillState || null,
      sanadState: raw.sanadState || null,
      title,
      description,
      totalPrice: cleanNumber(price.total) || cleanNumber(raw.totalPrice),
      unitPrice: cleanNumber(price.meter) || cleanNumber(raw.unitPrice),
      depositPrice: cleanNumber(price.deposit) || cleanNumber(price.rahn) || cleanNumber(raw.depositPrice),
      monthlyRent: cleanNumber(price.rent) || cleanNumber(price.ejareh) || cleanNumber(raw.monthlyRent),
      canExchange: Boolean(price.canExchange),
      area,
      rooms: cleanNumber(raw.rooms),
      buildYear,
      age: calculatedAge,
      floor,
      floors: cleanNumber(raw.floors),
      floorUnits: cleanNumber(raw.floorUnits),
      phoneLines: cleanNumber(raw.phoneLines),
      viewMaterial: raw.viewMaterial || null,
      cabinet: raw.cabinet || null,
      toilet: raw.toilet || null,
      flooring: raw.flooring || null,
      hasElevator,
      hasParking,
      parkingCount,
      hasStorage,
      hasBalcony,
      facilities,
      tasisat: Array.isArray(raw.tasisat) ? raw.tasisat : [],
      direction: Array.isArray(raw.direction) ? raw.direction : [],
      city: address.city || 'تهران',
      state: address.state || 'تهران',
      district,
      areaID: address.areaID || address.area?.areaID || null,
      street: address.generic || null,
      plaq: address.plaq ? String(address.plaq) : null,
      unitNo: address.unitNo ? String(address.unitNo) : null,
      location: {
        latitude: cleanNumber(address.latitude),
        longitude: cleanNumber(address.longitude),
      },
      sortTime: lead.sortTime ? new Date(lead.sortTime) : null,
      isDetailFetched: Boolean(phone && area),
      rawDetailPayload: raw,
    };
  }

  /**
   * Main crawl workflow (resilient against network timeouts)
   */
  async run({ maxPages = config.crawler.maxPagesPerRun, hydrateDetails = true } = {}) {
    if (this.isRunning) {
      console.log('[KashanoEngine] A crawl process is already in progress.');
      return;
    }

    this.isRunning = true;
    console.log('====================================================');
    console.log('🚀 Starting Kashano Scraping Run');
    console.log('====================================================');

    try {
      // Step 1: Check Filing Status
      console.log('[KashanoEngine] Checking user filing subscription...');
      const status = await kashanoService.checkFilingStatus();
      console.log(`[KashanoEngine] Subscription: ${status.state || 'OK'} | Remaining Active Days: ${status.activeDays ?? 'N/A'}`);

      if (status.state && status.state !== 'SERVICE_STATE_ACTIVE') {
        console.error('[KashanoEngine] Subscription is not active. Aborting.');
        return;
      }

      // Step 2: Ingest Leads (List View)
      const batchSize = config.crawler.defaultBatchSize;
      let totalSaved = 0;
      let consecutiveFailures = 0;
      const maxConsecutiveFailures = config.crawler.maxConsecutivePageFailures || 3;
      const failedPages = [];

      for (let page = 0; page < maxPages; page++) {
        const offset = page * batchSize;
        console.log(`[KashanoEngine] Fetching leads page ${page + 1} (Offset: ${offset})...`);

        let items;
        try {
          const listData = await kashanoService.fetchLeadsList(offset, batchSize);
          items = Array.isArray(listData) ? listData : (listData.leads || listData.items || []);
          consecutiveFailures = 0;
        } catch (err) {
          if (isAuthError(err)) throw err;

          consecutiveFailures++;
          failedPages.push(page + 1);
          console.warn(`[KashanoEngine] ⚠️ Page ${page + 1} failed (${err.message}). Skipping.`);

          if (consecutiveFailures >= maxConsecutiveFailures) {
            console.error(`[KashanoEngine] ${consecutiveFailures} consecutive pages failed. Aborting list ingestion.`);
            break;
          }
          await sleep(getRandomDelay(3000, 6000));
          continue;
        }

        if (!items || items.length === 0) {
          console.log('[KashanoEngine] No more leads returned from API.');
          break;
        }

        // Upsert without overwriting already-hydrated details
        const bulkOps = items
          .map((item) => this.normalizePayload(item))
          .filter(Boolean)
          .map((leadData) => {
            const { kashanoId, isDetailFetched, rawDetailPayload, ...fields } = leadData;
            const update = { $set: compactForUpdate(fields) };

            // Only mark as fetched if the feed item already included complete info
            if (isDetailFetched) {
              update.$set.isDetailFetched = true;
            } else {
              update.$setOnInsert = { isDetailFetched: false };
            }

            return {
              updateOne: {
                filter: { kashanoId },
                update,
                upsert: true,
              },
            };
          });

        if (bulkOps.length > 0) {
          const result = await KashanoLead.bulkWrite(bulkOps, { ordered: false });
          const saved = result.upsertedCount + result.modifiedCount;
          totalSaved += saved;
          console.log(`[KashanoEngine] Page ${page + 1} processed. (New: ${result.upsertedCount} | Updated: ${result.modifiedCount})`);
        }

        if (items.length < batchSize) {
          console.log('[KashanoEngine] Reached end of feed.');
          break;
        }

        await sleep(getRandomDelay(1000, 2000));
      }

      console.log(`[KashanoEngine] Ingestion complete. Total items: ${totalSaved}` +
        (failedPages.length ? ` | Skipped pages: ${failedPages.join(', ')}` : ''));

      // Step 3: Hydrate Details (Full specs + Contact phones)
      if (hydrateDetails) {
        await this.hydratePendingLeads();
      }

    } catch (error) {
      console.error('[KashanoEngine] Crawl cycle aborted due to error:', error.message);
    } finally {
      this.isRunning = false;
      console.log('🏁 Kashano Scraping Run Finished.');
    }
  }

  /**
   * Hydrates leads that are missing contact numbers or full specs
   */
  async hydratePendingLeads(batchLimit = 100) {
    const maxAttempts = config.crawler.maxDetailAttempts || 3;

    const pendingLeads = await KashanoLead.find({
      $or: [{ isDetailFetched: false }, { phone: null }],
      fetchAttempts: { $lt: maxAttempts },
    })
      .sort({ sortTime: -1, createdAt: -1 })
      .limit(batchLimit);

    console.log(`[KashanoEngine] Found ${pendingLeads.length} leads pending detail hydration.`);

    let ok = 0;
    let failed = 0;

    for (const [i, lead] of pendingLeads.entries()) {
      const tag = `[${i + 1}/${pendingLeads.length}]`;
      try {
        lead.fetchAttempts += 1;

        const detailData = await kashanoService.fetchLeadDetail(lead.kashanoId);
        const normalized = this.normalizePayload(detailData);

        if (normalized) {
          Object.assign(lead, normalized);
          lead.isDetailFetched = true;
          lead.lastFetchedAt = new Date();
          await lead.save();
          ok++;

          console.log(`[KashanoEngine] ${tag} ✔ ${lead.kashanoId} | Phone: ${lead.phone || 'N/A'} | Owner: ${lead.ownerName || 'N/A'} | Area: ${lead.area ?? '?'}m² | Price: ${lead.totalPrice ? (lead.totalPrice / 1e7).toLocaleString() + 'M T' : 'N/A'}`);
        } else {
          failed++;
          await lead.save();
          console.warn(`[KashanoEngine] ${tag} ⚠️ Unrecognized detail payload for lead: ${lead.kashanoId}`);
        }
      } catch (err) {
        failed++;
        console.error(`[KashanoEngine] ${tag} ✖ Failed lead ${lead.kashanoId}: ${err.message}`);
        await lead.save().catch(() => {});

        if (isAuthError(err)) {
          console.error('[KashanoEngine] Authentication rejected. Stopping hydration.');
          break;
        }
      }

      const delay = getRandomDelay(config.crawler.minDelayMs, config.crawler.maxDelayMs);
      await sleep(delay);
    }

    console.log(`[KashanoEngine] Hydration complete. Success: ${ok} | Failed: ${failed}`);
  }
}

module.exports = new KashanoEngine();