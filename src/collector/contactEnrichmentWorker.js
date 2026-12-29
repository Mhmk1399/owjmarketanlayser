import { divarScope } from "../collector/listingSource.js";
import { Listing } from "../models/listing.js";
import { lookupContactWithPool } from "./divarPoolManager.js";

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export class ContactEnrichmentWorker {
  constructor({ store, logger }) {
    this.store = store;
    this.logger = logger;
    this.running = false;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.loop().catch((err) => {
      this.logger.error("contact.worker.crash", "Contact worker crashed", { error: err.message });
    });
  }

  stop() {
    this.running = false;
  }

  async loop() {
    this.logger.info("contact.worker.started", "Background contact enrichment worker running");
    while (this.running) {
      try {
        // Find newest active listings without phone numbers
        const listing = await Listing.findOne({
          ...divarScope,
          "lifecycle.status": "active",
          contactPhone: null,
          advertiserType: "personal",
        })
          .sort({ "publication.at": -1, createdAt: -1 })
          .select({ token: 1, title: 1, advertiserType: 1 });

        if (!listing) {
          await delay(30_000);
          continue;
        }

        const result = await lookupContactWithPool(listing.token);
        if (result && result.phone) {
          await Listing.updateOne(
            { ...divarScope, token: listing.token },
            {
              $set: {
                contactPhone: result.phone,
                contactFetchedAt: new Date(),
              },
            }
          );
          this.logger.info("contact.enriched", "Phone number saved for listing", {
            token: listing.token,
          });
        }

        // Pacing delay: 15s to 25s randomized jitter
        const jitterMs = 15_000 + Math.floor(Math.random() * 10_000);
        await delay(jitterMs);
      } catch (err) {
        this.logger.warn("contact.enrich.failed", "Contact lookup skipped", { error: err.message });
        await delay(20_000);
      }
    }
  }
}