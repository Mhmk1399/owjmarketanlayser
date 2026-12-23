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
        // Prioritize 'personal' ads (فایل شخصی) published in the last 24 hours
        const listing = await this.store.models.Listing.findOne({
          "lifecycle.status": "active",
          contactPhone: null,
          advertiserType: "personal",
        })
          .sort({ "publication.at": -1, createdAt: -1 })
          .select({ token: 1, title: 1, advertiserType: 1 });

        if (!listing) {
          // If no personal files, rest for 30s
          await delay(30_000);
          continue;
        }

        const result = await lookupContactWithPool(listing.token);

        if (result.phone) {
          await this.store.models.Listing.updateOne(
            { token: listing.token },
            {
              $set: {
                contactPhone: result.phone,
                contactFetchedAt: new Date(),
              },
            }
          );
          this.logger.info("contact.enriched", "Phone number saved for listing", {
            token: listing.token,
            phone: result.phone,
          });
        }

        // Pacing delay: 15s to 25s with randomized jitter (prevents Divar anti-bot detection)
        const jitterMs = 15_000 + Math.floor(Math.random() * 10_000);
        await delay(jitterMs);
      } catch (err) {
        this.logger.warn("contact.enrich.failed", "Contact lookup skipped", { error: err.message });
        await delay(20_000); // Backoff on error
      }
    }
  }
}