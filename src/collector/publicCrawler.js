import { randomUUID } from "node:crypto";
import { chromium, request as playwrightRequest } from "playwright";
import { normalizePersianText } from "../utils/persian.js";
import {
  collectListingUrls,
  createSearchDiagnostics,
  openSearchPage,
} from "./browserSearch.js";
import { crawlPublicListing } from "./publicListing.js";
import { evaluateListingEligibility } from "./listingEligibility.js";
import { fetchPublicPostDocument } from "./divarPost.js";
import { fetchApartmentAreaListings } from "./divarSearch.js";
import {
  buildApartmentAreaQueue,
  fetchTehranAreas,
  loadBundledTehranAreas,
  TEHRAN_FOCUS_AREAS,
} from "./tehranAreas.js";
import { withRetry } from "./retry.js";
import { refreshDecision, searchCompleted } from "./listingPolicy.js";
import { planAdaptivePartitions, requestAwareListingBudget, RequestBudget } from "./crawlPlanning.js";
import { cleanupOldDebugArtifacts } from "../storage/retention.js";
import { approvedNeighborhoodRelation } from "../locations/neighborhoodRelations.js";
import { runDurableCycle } from "./runDurableCycle.js";

const delay = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

export function isForbiddenContactUrl(value) {
  try {
    const url = new URL(value);
    return /\/postcontact\/|contact_info/i.test(url.pathname);
  } catch {
    return /\/postcontact\/|contact_info/i.test(String(value));
  }
}

function safePublicUrl(value) {
  try {
    const url = new URL(value);
    for (const key of [...url.searchParams.keys()]) {
      if (/auth|cookie|credential|password|phone|session|tracker|access.?token/i.test(key)) {
        url.searchParams.set(key, "[redacted]");
      }
    }
    return url.href;
  } catch {
    return "[invalid-url]";
  }
}

export function listingMatchesPartition(listing, discovered) {
  return validateListingPartition(listing, discovered).matches;
}

export function validateListingPartition(listing, discovered) {
  if (discovered?.expectedSubcategory && listing?.subcategory !== discovered.expectedSubcategory) {
    return { matches: false, reason: "subcategory-mismatch" };
  }
  const expectedNames = [discovered?.area?.name, ...(discovered?.area?.aliases || [])]
    .filter(Boolean).map(normalizePersianText);
  const name = normalizePersianText(listing?.neighborhood);
  if (expectedNames.length && expectedNames.includes(name)) return { matches: true, reason: "exact-or-alias-name" };
  if (expectedNames.some((expected) => approvedNeighborhoodRelation(expected, name))) {
    return { matches: true, reason: "approved-neighborhood-relation" };
  }
  const slug = String(listing?.sourceNeighborhoodSlug || "").toLowerCase();
  const expectedSlugs = [discovered?.area?.slug, ...(discovered?.area?.secondSlugs || [])]
    .filter(Boolean).map((value) => String(value).toLowerCase());
  if (slug && expectedSlugs.includes(slug)) return { matches: true, reason: "exact-or-alias-slug" };
  return { matches: !expectedNames.length && !expectedSlugs.length, reason: "neighborhood-mismatch" };
}

export class PublicCrawler {
  constructor({ config, store, analytics, logger, liveScoring = null }) {
    this.config = config;
    this.store = store;
    this.analytics = analytics;
    this.logger = logger;
    this.liveScoring = liveScoring;
    this.browser = null;
    this.context = null;
    this.publicPostRequest = null;
    this.stopRequested = false;
    this.currentPromise = null;
    this.currentRunKind = null;
    this.currentAreaJob = null;
    this.areaJobs = new Map();
    this.priorityAreaJobIds = [];
    this.activePriorityAreaJob = null;
    this.requestSchedule = Promise.resolve();
    this.stateWriteQueue = Promise.resolve();
    this.lastPublicRequestAt = 0;
    this.planning = { areaOffset: 0, nextAreaOffset: 0 };
    this.requestBudget = null;
    this.cooldownUntil = null;
    this.workerId = randomUUID();
    this.durableCycle = null;
    this.requestedArea = null;
    this.cycleReady = null;
    this.leaseHeartbeat = null;
    this.state = {
      status: "idle",
      runId: null,
      startedAt: null,
      endedAt: null,
      partition: null,
      area: null,
      areasTotal: 0,
      areasCompleted: 0,
      discovered: 0,
      queued: 0,
      processed: 0,
      successful: 0,
      failed: 0,
      filtered: 0,
      recovered: 0,
      retries: 0,
      skippedFresh: 0,
      newListings: 0,
      refreshedListings: 0,
      scoringReady: 0,
      historyOnly: 0,
      lifecycle: {},
      changed: 0,
      contactEndpointAttempts: 0,
      httpWarnings: {},
      lastListingToken: null,
      error: null,
    };
  }

  snapshot() {
    const requestBudget = this.requestBudget?.snapshot() || this.state.requestBudget || {};
    const running = ["starting", "discovering", "processing"].includes(this.state.status);
    const completeness = running ? {
      ...(this.state.completeness || {}),
      status: "running",
      areaCoverage: this.state.areasTotal
        ? Number((this.state.areasCompleted / this.state.areasTotal * 100).toFixed(2)) : 0,
      detailCoverage: this.state.queued
        ? Number((this.state.successful / this.state.queued * 100).toFixed(2)) : 0,
      failedDetails: this.state.failed,
      stopRequested: this.stopRequested,
    } : this.state.completeness;
    return { ...this.state, requestBudget, completeness };
  }

  async persistState() {
    const state = {
      schemaVersion: "1.0.0",
      updatedAt: new Date().toISOString(),
      crawl: this.snapshot(),
      planning: { ...this.planning },
    };
    const write = this.stateWriteQueue.catch(() => {}).then(() => this.store.saveServiceState(state));
    this.stateWriteQueue = write;
    await write;
  }

  start() {
    if (this.currentPromise) return {
      started: false,
      reason: this.currentRunKind === "targeted-area" ? "targeted-area-job-running" : "crawl-already-running",
      state: this.snapshot(),
      areaJob: this.areaJobSnapshot(),
    };
    if (this.cooldownUntil && Date.now() < Date.parse(this.cooldownUntil)) {
      return { started: false, reason: "platform-cooldown", cooldownUntil: this.cooldownUntil, state: this.snapshot() };
    }
    this.stopRequested = false;
    this.currentRunKind = "full";
    this.currentPromise = this.run()
      .catch(async (error) => {
        this.cycleReady?.reject(error);
        this.cycleReady = null;
        this.state.status = "failed";
        this.state.endedAt = new Date().toISOString();
        this.state.error = error.message;
        this.state.completeness = {
          ...(this.state.completeness || {}),
          status: "failed",
          failedDetails: this.state.failed || 0,
          stopRequested: this.stopRequested,
        };
        if (!this.store.crawlQueue || this.durableCycle) await this.persistState().catch((persistError) => {
          this.logger.error("crawl.failure-state.persist", "Could not persist failed crawl state", {
            runId: this.state.runId,
            error: persistError.message,
          });
        });
        this.logger.error("crawl.unhandled", "Crawl failed", { error: error.stack || error.message });
      })
      .finally(() => {
        this.currentPromise = null;
        this.currentRunKind = null;
      });
    return { started: true, state: this.snapshot() };
  }

  areaJobSnapshot(job = this.currentAreaJob) {
    return job ? JSON.parse(JSON.stringify(job)) : null;
  }

  getAreaJob(jobId) {
    if (this.store.crawlQueue) return this.store.crawlQueue.get(String(jobId));
    return this.areaJobSnapshot(this.areaJobs.get(String(jobId)) || null);
  }

  rememberAreaJob(job) {
    this.areaJobs.set(job.jobId, job);
    while (this.areaJobs.size > 20) this.areaJobs.delete(this.areaJobs.keys().next().value);
  }

  createAreaJob(area, status = "starting") {
    return {
      jobId: randomUUID(),
      area: { id: area.id, name: area.name, slug: area.slug },
      status,
      requestedAt: new Date().toISOString(),
      startedAt: null,
      endedAt: null,
      discovered: 0,
      processed: 0,
      successful: 0,
      failed: 0,
      newListings: 0,
      error: null,
    };
  }

  takePriorityAreaJob() {
    while (this.priorityAreaJobIds.length) {
      const job = this.areaJobs.get(this.priorityAreaJobIds.shift());
      if (job?.status === "queued") {
        this.activePriorityAreaJob = job;
        return job;
      }
    }
    return null;
  }

  finishPendingPriorityJobs(status, error = null) {
    if (this.activePriorityAreaJob && !["completed", "failed", "stopped"].includes(this.activePriorityAreaJob.status)) {
      this.activePriorityAreaJob.status = status;
      this.activePriorityAreaJob.error = error;
      this.activePriorityAreaJob.endedAt = new Date().toISOString();
    }
    this.activePriorityAreaJob = null;
    for (const jobId of this.priorityAreaJobIds.splice(0)) {
      const job = this.areaJobs.get(jobId);
      if (!job || job.status !== "queued") continue;
      job.status = status;
      job.error = error;
      job.endedAt = new Date().toISOString();
    }
  }

  startAreaJob(areaId) {
    if (this.store.crawlQueue) return this.startDurableAreaJob(areaId);
    const area = TEHRAN_FOCUS_AREAS.find((item) => Number(item.id) === Number(areaId));
    if (!area) return { started: false, reason: "area-not-found" };
    if (this.currentPromise) {
      if (this.currentRunKind === "targeted-area" && Number(this.currentAreaJob?.area?.id) === Number(area.id)) {
        return { started: false, deduplicated: true, reason: "area-job-already-running", job: this.areaJobSnapshot() };
      }
      const pending = [...this.areaJobs.values()].find((job) => (
        Number(job.area?.id) === Number(area.id)
        && ["queued", "discovering", "processing"].includes(job.status)
      ));
      if (pending) {
        return { started: false, queued: pending.status === "queued", deduplicated: true, reason: "area-job-already-running", job: this.areaJobSnapshot(pending) };
      }
      if (this.currentRunKind === "full") {
        if (this.priorityAreaJobIds.length >= (this.config.crawl.targetedQueueLimit || 10)) {
          return { started: false, reason: "area-job-queue-full", state: this.snapshot() };
        }
        const job = this.createAreaJob(area, "queued");
        this.rememberAreaJob(job);
        this.priorityAreaJobIds.push(job.jobId);
        this.logger.info("crawl.area-job.prioritized", "Area job added to the active full crawl", {
          jobId: job.jobId, area: job.area, queueDepth: this.priorityAreaJobIds.length,
        });
        return { started: false, queued: true, accepted: true, reason: "prioritized-in-full-crawl", job: this.areaJobSnapshot(job) };
      }
      return {
        started: false,
        reason: "crawler-busy",
        state: this.snapshot(),
        job: this.areaJobSnapshot(),
      };
    }
    if (this.cooldownUntil && Date.now() < Date.parse(this.cooldownUntil)) {
      return { started: false, reason: "platform-cooldown", cooldownUntil: this.cooldownUntil };
    }
    const recent = [...this.areaJobs.values()].reverse().find((job) => (
      Number(job.area?.id) === Number(area.id)
      && job.status === "completed"
      && Date.now() - Date.parse(job.endedAt) < this.config.crawl.targetedCooldownMs
    ));
    if (recent) return {
      started: false,
      deduplicated: true,
      reason: "area-job-cooldown",
      retryAt: new Date(Date.parse(recent.endedAt) + this.config.crawl.targetedCooldownMs).toISOString(),
      job: this.areaJobSnapshot(recent),
    };

    const job = this.createAreaJob(area);
    this.currentAreaJob = job;
    this.rememberAreaJob(job);
    this.stopRequested = false;
    this.currentRunKind = "targeted-area";
    this.currentPromise = this.runTargetedArea(area, job)
      .catch((error) => {
        job.status = "failed";
        job.error = error.message;
        job.endedAt = new Date().toISOString();
        this.logger.error("crawl.area-job.unhandled", "Targeted area job failed", {
          jobId: job.jobId, area: job.area, error: error.stack || error.message,
        });
      })
      .finally(() => {
        this.currentPromise = null;
        this.currentRunKind = null;
        this.currentAreaJob = null;
      });
    return { started: true, job: this.areaJobSnapshot(job) };
  }

  async startDurableAreaJob(areaId) {
    const area = TEHRAN_FOCUS_AREAS.find((item) => item.id === Number(areaId));
    if (!area) return { started: false, reason: "area-not-found" };
    const prioritized = await this.store.crawlQueue.prioritize(area.id);
    if (prioritized) return {
      started: false, accepted: true, queued: prioritized.status === "queued",
      reason: "prioritized-in-full-crawl", job: prioritized,
    };
    const latest = await this.store.crawlQueue.latest(area.id);
    const activeCycle = await this.store.crawlQueue.active();
    if (activeCycle) return {
      started: false,
      reason: latest?.cycleId === activeCycle.cycleId && latest.status === "completed"
        ? "area-already-covered-in-cycle" : "crawler-busy",
      job: latest,
    };
    if (latest?.status === "completed" && Date.now() - Date.parse(latest.endedAt) < this.config.crawl.targetedCooldownMs) {
      return { started: false, reason: "area-job-cooldown", job: latest };
    }
    if (this.currentPromise) return { started: false, reason: "crawler-busy", state: this.snapshot() };
    this.requestedArea = area;
    const ready = new Promise((resolve, reject) => { this.cycleReady = { resolve, reject }; });
    const result = this.start();
    if (!result.started) {
      this.requestedArea = null;
      this.cycleReady = null;
      // No waiter is used when the lock/cooldown rejected the request.
      return result;
    }
    this.currentRunKind = "targeted-area";
    await ready;
    const job = await this.store.crawlQueue.prioritize(area.id) || await this.store.crawlQueue.latest(area.id);
    return job ? { started: true, accepted: true, job } : { started: false, reason: "crawler-busy" };
  }

  async refetchListing(token) {
    const existing = this.store.loadListing ? await this.store.loadListing(token) : this.store.getListing(token);
    if (!existing || (existing.source && existing.source.provider !== "divar")) return null;
    const requestContext = await playwrightRequest.newContext();
    const discovered = {
      token,
      url: existing.url,
      category: existing.crawlPartition?.category ?? null,
      expectedSubcategory: existing.crawlPartition?.expectedSubcategory ?? existing.subcategory,
      area: existing.crawlPartition?.area ?? null,
    };
    try {
      const listing = await crawlPublicListing(null, discovered, existing, {
        logger: this.logger,
        apiRequestContext: requestContext,
        apiFetcher: fetchPublicPostDocument,
      });
      const runId = `manual-refetch-${randomUUID()}`;
      const result = await this.store.upsertListing(listing, runId);
      if (result.listing.quality?.outcome === "scoring-ready") await this.analytics.ingest(result.listing);
      if (result.changed) this.liveScoring?.requestUpdate("listing-manually-refetched");
      this.logger.info("crawl.listing.manual-refetch", "Public listing detail manually refreshed", {
        token, changed: result.changed, runId,
      });
      return { ...result, runId };
    } finally {
      await requestContext.dispose();
    }
  }

  async waitForPublicRequestSlot(token) {
    const scheduled = this.requestSchedule.then(async () => {
      const elapsed = Date.now() - this.lastPublicRequestAt;
      const waitMs = Math.max(0, this.config.crawl.publicRequestIntervalMs - elapsed);
      if (waitMs > 0) {
        this.logger.debug("crawl.request.wait", "Waiting for public request slot", { token, waitMs });
        await delay(waitMs);
      }
      this.lastPublicRequestAt = Date.now();
    });
    this.requestSchedule = scheduled.catch(() => {});
    await scheduled;
  }

  async createPublicRequestContext() {
    // Keep detail API calls isolated from browser cookies and any authenticated
    // state that may exist elsewhere in this repository.
    const rawRequest = await playwrightRequest.newContext();
    this.publicPostRequest = {
      get: async (...args) => { await this.waitForPublicRequestSlot("api:get"); await this.requestBudget.acquire("api:get"); return rawRequest.get(...args); },
      post: async (...args) => { await this.waitForPublicRequestSlot("api:post"); await this.requestBudget.acquire("api:post"); return rawRequest.post(...args); },
      dispose: () => rawRequest.dispose(),
    };
  }

  async createContext() {
    await this.createPublicRequestContext();
    this.browser = await chromium.launch({ headless: this.config.browser.headless });
    this.context = await this.browser.newContext({
      viewport: { width: 1440, height: 900 },
      locale: "fa-IR",
    });
    this.context.setDefaultTimeout(this.config.browser.navigationTimeoutMs);
    this.context.setDefaultNavigationTimeout(this.config.browser.navigationTimeoutMs);

    await this.context.route("**/*", async (route) => {
      const url = route.request().url();
      if (isForbiddenContactUrl(url)) {
        this.state.contactEndpointAttempts += 1;
        this.logger.error(
          "guardrail.contact.blocked",
          "Blocked a forbidden contact endpoint request",
          { url, token: this.state.lastListingToken },
        );
        await this.persistState();
        return route.abort("blockedbyclient");
      }
      const hostname = (() => {
        try { return new URL(url).hostname; } catch { return ""; }
      })();
      const isDivarRequest = hostname === "divar.ir" || hostname.endsWith(".divar.ir");
      if (isDivarRequest && ["document", "xhr", "fetch"].includes(route.request().resourceType())) {
        try { await this.requestBudget.acquire(`browser:${route.request().resourceType()}`); }
        catch (error) {
          this.stopRequested = true;
          this.logger.warn("crawl.request-budget.stop", error.message, { code: error.code, budget: this.requestBudget.snapshot() });
          return route.abort("blockedbyclient");
        }
      }
      return route.continue();
    });

    this.context.on("request", (request) => {
      if (!["document", "xhr", "fetch"].includes(request.resourceType())) return;
      this.logger.debug("crawl.http.request", "Public browser request started", {
        method: request.method(),
        resourceType: request.resourceType(),
        url: safePublicUrl(request.url()),
      });
    });

    this.context.on("response", (response) => {
      const status = response.status();
      if (status < 400) {
        if (["document", "xhr", "fetch"].includes(response.request().resourceType())) {
          this.logger.debug("crawl.http.response", "Public browser response received", {
            status,
            resourceType: response.request().resourceType(),
            url: safePublicUrl(response.url()),
          });
        }
        return;
      }
      this.state.httpWarnings[status] = (this.state.httpWarnings[status] || 0) + 1;
      const event = status === 429 || status === 403 ? "crawl.platform.backoff" : "crawl.http.warning";
      this.logger.warn(event, `Public request returned HTTP ${status}`, {
        status,
        resourceType: response.request().resourceType(),
        url: safePublicUrl(response.url()),
      });
      if (status === 429 || (status === 403 && this.state.httpWarnings[403] >= 3)) {
        this.stopRequested = true;
        this.logger.warn("crawl.guardrail.stop", "Stopping new crawl work after platform-limit signals", {
          status,
          count: this.state.httpWarnings[status],
        });
      }
    });
  }

  async retryPublicOperation(kind, operation) {
    return withRetry(operation, {
      maxAttempts: this.config.crawl.retryMaxAttempts,
      baseDelayMs: this.config.crawl.retryBaseDelayMs,
      maxDelayMs: this.config.crawl.retryMaxDelayMs,
      onRetry: async ({ attempt, nextAttempt, maxAttempts, delayMs, error }) => {
        this.state.retries += 1;
        this.logger.warn("crawl.retry.wait", "Transient public request failed; waiting before retry", {
          kind, attempt, nextAttempt, maxAttempts, delayMs,
          status: error.status ?? null, code: error.code ?? null, error: error.message,
        });
        await this.persistState();
      },
    });
  }

  async discover(page, onDiscovered = async () => []) {
    if (this.store.crawlQueue) return this.discoverDurably(page);
    const listings = new Map();
    const failedPartitions = [];
    const diagnostics = createSearchDiagnostics();
    const confirmedTokens = new Set();
    const verifyPartitionDetails = async (discovered, newlyDiscovered, diagnostic) => {
      // Tokens shared by adjacent areas are processed once. An unresolved
      // detail must disqualify every area whose search returned that token.
      if (newlyDiscovered.length && !this.stopRequested) {
        const verified = await onDiscovered(newlyDiscovered);
        for (const token of verified ?? []) confirmedTokens.add(token);
      }
      diagnostic.detailsComplete = !this.stopRequested && discovered.every(({ token }) => confirmedTokens.has(token));
      const complete = diagnostic.detailsComplete && searchCompleted(diagnostic.stopReason, discovered.length, diagnostic.target);
      if (complete) this.state.areasCompleted += 1;
      return complete;
    };
    this.logger.info("crawl.area-queue.load", "Loading Divar Tehran area directory", {
      category: "buy-apartment",
      listingsPerArea: this.config.crawl.listingsPerArea,
      maxAreas: this.config.crawl.maxAreas || null,
    });
    let areas;
    let areaSource = "live";
    try {
      areas = await this.retryPublicOperation("places", () => fetchTehranAreas(this.publicPostRequest));
    } catch (error) {
      if ([403, 429].includes(error.status)) throw error;
      areas = loadBundledTehranAreas();
      areaSource = "local-fallback";
      this.logger.warn("crawl.area-queue.local-fallback", "Live place directory unavailable; using bundled public place tree", { error: error.message });
    }
    const basePartitions = buildApartmentAreaQueue(areas, {
      listingsPerArea: this.config.crawl.listingsPerArea,
      focusAreas: TEHRAN_FOCUS_AREAS,
    });
    const selectedAreaCount = this.config.crawl.maxAreas > 0
      ? Math.min(basePartitions.length, this.config.crawl.maxAreas)
      : basePartitions.length;
    const requestAwareBudget = requestAwareListingBudget({
      maxListings: Math.min(this.config.crawl.maxListings, basePartitions.length * this.config.crawl.listingsPerArea),
      maxRequestsPerRun: this.config.crawl.maxRequestsPerRun,
      areaCount: selectedAreaCount,
    });
    const plan = planAdaptivePartitions(basePartitions, this.store.getListings(), {
      totalBudget: Math.max(selectedAreaCount, requestAwareBudget),
      maxAreas: this.config.crawl.maxAreas,
      offset: this.planning.areaOffset,
    });
    const partitions = plan.partitions;
    this.planning.nextAreaOffset = this.planning.areaOffset;
    this.state.areasTotal = partitions.length;
    diagnostics.queue = {
      category: "buy-apartment",
      sourceAreaCount: areas.length,
      areaSource,
      configuredFocusAreaCount: TEHRAN_FOCUS_AREAS.length,
      queuedAreaCount: partitions.length,
      listingsPerArea: this.config.crawl.listingsPerArea,
      targetCandidates: plan.totalBudget,
      requestAwareBudget,
    };
    this.logger.info("crawl.area-queue.ready", "Tehran buy-apartment area queue created", {
      ...diagnostics.queue,
      safetyMaxListings: this.config.crawl.maxListings,
    });
    await this.persistState();

    for (let partitionIndex = 0; partitionIndex < partitions.length; partitionIndex += 1) {
      if (this.stopRequested || listings.size >= this.config.crawl.maxListings) break;
      const priorityJob = this.takePriorityAreaJob();
      let priorityInjected = false;
      if (priorityJob) {
        const queuedIndex = partitions.findIndex((candidate, index) => (
          index >= partitionIndex && Number(candidate.area?.id) === Number(priorityJob.area.id)
        ));
        if (queuedIndex >= partitionIndex) {
          [partitions[partitionIndex], partitions[queuedIndex]] = [partitions[queuedIndex], partitions[partitionIndex]];
        } else {
          const area = TEHRAN_FOCUS_AREAS.find((candidate) => Number(candidate.id) === Number(priorityJob.area.id));
          const targetedPartition = buildApartmentAreaQueue([area], {
            listingsPerArea: this.config.crawl.targetedListingsPerArea,
            focusAreas: [area],
          })[0];
          partitions.splice(partitionIndex, 0, targetedPartition);
          this.state.areasTotal += 1;
          priorityInjected = true;
        }
        priorityJob.status = "discovering";
        priorityJob.startedAt = new Date().toISOString();
        this.logger.info("crawl.area-job.promoted", "Prioritized area moved to the front of the active crawl", {
          jobId: priorityJob.jobId,
          area: priorityJob.area,
          afterCompletedAreas: this.state.areasCompleted,
        });
      }
      const partition = partitions[partitionIndex];
      const priorityStart = priorityJob ? {
        processed: this.state.processed,
        successful: this.state.successful,
        failed: this.state.failed,
        newListings: this.state.newListings,
      } : null;
      this.state.partition = partition.category;
      this.state.area = partition.area;
      await this.persistState();
      this.logger.info("crawl.discovery.partition.start", "Starting public search partition", {
        runId: this.state.runId,
        category: partition.category,
        area: partition.area,
        target: partition.limit,
        url: partition.url,
      });
      const partitionDiagnostic = {
        category: partition.category,
        expectedSubcategory: partition.expectedSubcategory,
        area: partition.area,
        url: partition.url,
        target: partition.limit,
        discovered: 0,
        uniqueQueued: 0,
        duplicateCount: 0,
        shortfall: 0,
      };
      diagnostics.partitions.push(partitionDiagnostic);
      const remaining = this.config.crawl.maxListings - listings.size;
      const limit = Math.min(remaining, partition.limit);
      const beforeCount = listings.size;
      const enrich = (listing) => ({
        ...listing,
        category: partition.category,
        expectedSubcategory: partition.expectedSubcategory,
        area: partition.area,
      });
      let discovered;
      try {
        const result = await this.retryPublicOperation(`search:${partition.area.slug}`, () =>
          fetchApartmentAreaListings(this.publicPostRequest, partition.area, {
            limit,
            maxPages: this.config.crawl.maxSearchIterations,
            maxStalls: this.config.crawl.maxSearchStalls,
            beforePage: async () => {},
          }));
        discovered = result.listings;
        partitionDiagnostic.source = "public-search-api";
        partitionDiagnostic.hasNextPage = result.hasNextPage;
        partitionDiagnostic.pagesFetched = result.pagesFetched;
        partitionDiagnostic.stopReason = result.stopReason;
        diagnostics.relevantSearchRequests.push({
          method: "POST",
          urlWithoutSensitiveData: "https://api.divar.ir/v8/postlist/w/search",
          status: result.status,
          category: partition.category,
          area: partition.area,
        });
        this.logger.info("crawl.discovery.api.success", "Public area search returned listing tokens", {
          category: partition.category,
          area: partition.area,
          status: result.status,
          count: discovered.length,
          target: limit,
          hasNextPage: result.hasNextPage,
          pagesFetched: result.pagesFetched,
          stopReason: result.stopReason,
        });
      } catch (apiError) {
        partitionDiagnostic.source = "html-fallback";
        partitionDiagnostic.apiError = apiError.message;
        this.logger.warn("crawl.discovery.api.fallback", "Public area search failed; using HTML fallback", {
          category: partition.category,
          area: partition.area,
          status: apiError.status ?? null,
          code: apiError.code ?? null,
          error: apiError.message,
        });
        if (apiError.status === 403 || apiError.status === 429) {
          this.state.httpWarnings[apiError.status] = (this.state.httpWarnings[apiError.status] || 0) + 1;
          this.stopRequested = true;
          this.logger.warn("crawl.guardrail.stop", "Stopping area discovery after a platform-limit signal", {
            status: apiError.status,
            count: this.state.httpWarnings[apiError.status],
            area: partition.area,
          });
          throw apiError;
        }
        try {
          await openSearchPage(page, partition.url);
          discovered = await collectListingUrls(page, {
            diagnostics,
            maxListings: limit,
            maxIterations: this.config.crawl.maxSearchIterations,
            maxStalls: this.config.crawl.maxSearchStalls,
          });
          partitionDiagnostic.stopReason = discovered.length >= limit ? "target-reached" : "html-partial";
        } catch (htmlError) {
          partitionDiagnostic.stopReason = "recovery-pending";
          partitionDiagnostic.htmlError = htmlError.message;
          failedPartitions.push({ partition, partitionDiagnostic, limit });
          this.logger.error("crawl.discovery.partition.deferred", "Area discovery failed and was queued for recovery", {
            area: partition.area, apiError: apiError.message, htmlError: htmlError.message,
          });
          if (!priorityInjected) {
            this.planning.nextAreaOffset = basePartitions.length
              ? (this.planning.nextAreaOffset + 1) % basePartitions.length : 0;
          }
          if (priorityJob) {
            priorityJob.status = "failed";
            priorityJob.error = "Area discovery failed";
            priorityJob.endedAt = new Date().toISOString();
            this.activePriorityAreaJob = null;
          }
          await this.persistState();
          continue;
        }
      }
      const newlyDiscovered = [];
      for (const listing of discovered) {
        if (!listings.has(listing.token)) {
          const enriched = enrich(listing);
          listings.set(listing.token, enriched);
          newlyDiscovered.push(enriched);
        }
      }
      const addedCount = listings.size - beforeCount;
      partitionDiagnostic.discovered = discovered.length;
      partitionDiagnostic.uniqueQueued = addedCount;
      partitionDiagnostic.duplicateCount = discovered.length - addedCount;
      partitionDiagnostic.shortfall = Math.max(0, partition.limit - discovered.length);
      this.state.discovered = listings.size;
      this.state.queued += newlyDiscovered.length;
      if (!priorityInjected) {
        this.planning.nextAreaOffset = basePartitions.length
          ? (this.planning.nextAreaOffset + 1) % basePartitions.length : 0;
      }
      this.logger.info("crawl.discovery.partition.complete", "Public search partition completed", {
        runId: this.state.runId,
        category: partition.category,
        area: partition.area,
        target: partition.limit,
        partitionCount: discovered.length,
        uniqueQueued: addedCount,
        duplicateCount: partitionDiagnostic.duplicateCount,
        shortfall: partitionDiagnostic.shortfall,
        totalUnique: listings.size,
        areasCompleted: this.state.areasCompleted,
        areasTotal: this.state.areasTotal,
      });
      await this.persistState();
      if (priorityJob) {
        priorityJob.discovered = discovered.length;
        priorityJob.status = "processing";
      }
      const areaComplete = await verifyPartitionDetails(discovered, newlyDiscovered, partitionDiagnostic);
      if (priorityJob) {
        priorityJob.processed = this.state.processed - priorityStart.processed;
        priorityJob.successful = this.state.successful - priorityStart.successful;
        priorityJob.failed = this.state.failed - priorityStart.failed;
        priorityJob.newListings = this.state.newListings - priorityStart.newListings;
        priorityJob.status = this.stopRequested ? "stopped" : areaComplete ? "completed" : "failed";
        if (!this.stopRequested && !areaComplete) priorityJob.error = "Area search or detail coverage was incomplete";
        priorityJob.endedAt = new Date().toISOString();
        this.activePriorityAreaJob = null;
        this.logger.info("crawl.area-job.complete", "Prioritized area completed inside the full crawl", this.areaJobSnapshot(priorityJob));
      }
    }
    for (const item of failedPartitions.slice(0, this.config.crawl.recoveryMaxItems)) {
      if (this.stopRequested || listings.size >= this.config.crawl.maxListings) break;
      const beforeCount = listings.size;
      try {
        const result = await this.retryPublicOperation(`search-recovery:${item.partition.area.slug}`, () =>
          fetchApartmentAreaListings(this.publicPostRequest, item.partition.area, {
            limit: Math.min(item.limit, this.config.crawl.maxListings - listings.size),
            maxPages: this.config.crawl.maxSearchIterations,
            maxStalls: this.config.crawl.maxSearchStalls,
          }));
        const newlyDiscovered = [];
        for (const listing of result.listings) {
          if (!listings.has(listing.token)) {
            const enriched = {
              ...listing,
              category: item.partition.category,
              expectedSubcategory: item.partition.expectedSubcategory,
              area: item.partition.area,
            };
            listings.set(listing.token, enriched);
            newlyDiscovered.push(enriched);
          }
        }
        item.partitionDiagnostic.source = "public-search-api-recovery";
        item.partitionDiagnostic.stopReason = result.stopReason;
        item.partitionDiagnostic.pagesFetched = result.pagesFetched;
        item.partitionDiagnostic.discovered = result.listings.length;
        item.partitionDiagnostic.uniqueQueued = listings.size - beforeCount;
        item.partitionDiagnostic.duplicateCount = result.listings.length - item.partitionDiagnostic.uniqueQueued;
        item.partitionDiagnostic.shortfall = Math.max(0, item.partition.limit - result.listings.length);
        this.state.discovered = listings.size;
        this.state.queued += newlyDiscovered.length;
        this.logger.info("crawl.discovery.partition.recovered", "Deferred area discovery recovered", {
          area: item.partition.area, count: result.listings.length,
        });
        await verifyPartitionDetails(result.listings, newlyDiscovered, item.partitionDiagnostic);
      } catch (error) {
        item.partitionDiagnostic.stopReason = "recovery-failed";
        item.partitionDiagnostic.finalError = error.message;
        if ([403, 429].includes(error.status)) {
          this.stopRequested = true;
          throw error;
        }
        this.logger.error("crawl.discovery.partition.final-failure", "Area discovery recovery failed", {
          area: item.partition.area, error: error.message,
        });
      }
    }
    diagnostics.endedAt = new Date().toISOString();
    diagnostics.totalUniqueTokens = listings.size;
    const lifecycleAreaIds = new Set(diagnostics.partitions.map((partition) => partition.area.id));
    for (const partition of diagnostics.partitions) {
      if (partition.stopReason !== "source-exhausted" || !partition.detailsComplete) {
        lifecycleAreaIds.delete(partition.area.id);
      }
    }
    return { listings: [...listings.values()], diagnostics, lifecycleAreaIds: [...lifecycleAreaIds] };
  }

  async prepareDurableCycle() {
    const queue = this.store.crawlQueue;
    const base = buildApartmentAreaQueue(this.requestedArea ? [this.requestedArea] : TEHRAN_FOCUS_AREAS, {
      listingsPerArea: this.requestedArea ? this.config.crawl.targetedListingsPerArea : this.config.crawl.listingsPerArea,
      focusAreas: TEHRAN_FOCUS_AREAS,
    });
    const selectedCount = this.requestedArea ? 1 : this.config.crawl.maxAreas > 0
      ? Math.min(base.length, this.config.crawl.maxAreas) : base.length;
    const plan = planAdaptivePartitions(base, this.store.getListings(), {
      totalBudget: Math.min(this.config.crawl.maxListings, Math.max(selectedCount, requestAwareListingBudget({
        maxListings: this.requestedArea ? this.config.crawl.targetedListingsPerArea
          : Math.min(this.config.crawl.maxListings, base.length * this.config.crawl.listingsPerArea),
        maxRequestsPerRun: this.config.crawl.maxRequestsPerRun, areaCount: selectedCount,
      }))),
      maxAreas: this.requestedArea ? 1 : this.config.crawl.maxAreas,
      offset: this.requestedArea ? 0 : this.planning.areaOffset,
    });
    // Keep the manifest within the configured run ceiling, including small
    // development budgets that cannot cover every area in one cycle.
    let remaining = this.config.crawl.maxListings;
    const partitions = plan.partitions.flatMap((partition) => {
      if (remaining <= 0) return [];
      const limit = Math.min(100, partition.limit, remaining);
      remaining -= limit;
      return [{ ...partition, limit }];
    });
    const nextAreaOffset = this.requestedArea ? this.planning.areaOffset
      : (this.planning.areaOffset + (partitions.length === base.length ? 1 : partitions.length)) % base.length;
    const cycle = await queue.open({
      partitions, mode: this.requestedArea ? "targeted" : "full",
      nextAreaOffset, owner: this.workerId,
    });
    this.durableCycle = cycle;
    this.state.runId = cycle.cycleId;
    this.state.cycleId = cycle.cycleId;
    this.state.startedAt = cycle.createdAt;
    this.planning.nextAreaOffset = cycle.nextAreaOffset;
    this.cycleReady?.resolve(cycle);
    this.cycleReady = null;
    this.leaseLost = null;
    this.cycleFinishing = false;
    this.leaseHeartbeat = setInterval(() => {
      queue.renew(cycle.cycleId, this.workerId).catch((error) => {
        if (!this.cycleFinishing) { this.leaseLost = error; this.stopRequested = true; }
      });
    }, 30_000);
    this.leaseHeartbeat.unref?.();
    this.logger.info("crawl.cycle.resume", "Durable neighborhood cycle opened or resumed", {
      cycleId: cycle.cycleId, mode: cycle.mode, areas: cycle.partitions.length,
    });
    return cycle;
  }

  async discoverDurably(searchPage) {
    const queue = this.store.crawlQueue;
    const cycle = this.durableCycle || await this.prepareDurableCycle();
    const detailPage = await this.context.newPage();
    try {
      const result = await runDurableCycle({
        queue, cycle, owner: this.workerId,
        shouldStop: () => this.stopRequested,
        maxAttempts: this.config.crawl.retryMaxAttempts,
        retryBaseMs: this.config.crawl.retryBaseDelayMs,
        freshness: {
          freshHours: this.config.crawl.freshDetailHours,
          changedHours: this.config.crawl.changedDetailHours,
          staleHours: this.config.crawl.staleDetailHours,
        },
        existing: (token) => this.store.loadListing(token),
        confirm: (token) => this.store.confirmListingSeen(token, cycle.cycleId),
        search: async (area, limit) => {
          try {
            return await this.retryPublicOperation(`search:${area.slug}`, () => fetchApartmentAreaListings(this.publicPostRequest, area, {
              limit, maxPages: this.config.crawl.maxSearchIterations, maxStalls: this.config.crawl.maxSearchStalls,
            }));
          } catch (error) {
            if ([403, 429].includes(error.status) || error.code === "request-budget-exhausted") throw error;
            const diagnostics = createSearchDiagnostics();
            const partition = buildApartmentAreaQueue([area], { listingsPerArea: limit })[0];
            await openSearchPage(searchPage, partition.url);
            const listings = await collectListingUrls(searchPage, {
              diagnostics, maxListings: limit,
              maxIterations: this.config.crawl.maxSearchIterations, maxStalls: this.config.crawl.maxSearchStalls,
            });
            return { listings, stopReason: listings.length >= limit ? "target-reached" : "html-partial" };
          }
        },
        detail: (listing) => this.processListing(detailPage, listing, "durable"),
        onProgress: async (progress, job) => {
          Object.assign(this.state, progress);
          if (job) {
            this.state.status = job.stage === "discovery" ? "discovering" : "processing";
            this.state.area = job.area;
            this.state.partition = "buy-apartment";
          }
          await this.persistState();
        },
      });
      if (this.leaseLost) throw this.leaseLost;
      this.durableResult = result;
      return {
        listings: result.observedTokens.map((token) => ({ token })),
        lifecycleAreaIds: result.lifecycleAreaIds,
        diagnostics: {
          queue: { source: "mongodb-durable", cycleId: cycle.cycleId, queuedAreaCount: result.jobs.length },
          partitions: result.jobs.map((job) => ({
            area: job.area, target: job.limit, discovered: job.candidates.length,
            stopReason: job.stopReason || job.status,
            detailsComplete: job.status === "completed" && job.candidates.every(item => !["failed", "pending"].includes(item.outcome)),
          })),
        },
      };
    } finally {
      await detailPage.close().catch(() => {});
    }
  }

  async processListing(page, discovered, workerId, { recovery = false, apiOnly = false } = {}) {
    if (discovered.token.startsWith("kashano_")) return { success: false, reason: "reserved-token" };
    this.state.lastListingToken = discovered.token;
    const startedAt = Date.now();
    this.logger.info("crawl.listing.start", "Processing public listing", {
      runId: this.state.runId,
      workerId,
      token: discovered.token,
      progress: `${this.state.processed + 1}/${this.state.queued}`,
      category: discovered.category,
      area: discovered.area,
    });
    try {
      const existing = this.store.loadListing
        ? await this.store.loadListing(discovered.token) : this.store.getListing(discovered.token);
      if (existing?.source && existing.source.provider !== "divar") return { success: false, reason: "wrong-provider" };
      const existingEligibility = existing ? evaluateListingEligibility(existing) : null;
      if (existingEligibility && !existingEligibility.eligible) {
        await this.store.excludeListing?.(
          discovered.token,
          existingEligibility.reason,
          this.state.runId,
        );
        this.state.filtered += 1;
        this.state.successful += 1;
        this.logger.info("crawl.listing.filtered", "Listing excluded by personal-listing policy", {
          runId: this.state.runId,
          workerId,
          token: discovered.token,
          reason: existingEligibility.reason,
          blockedPhrase: existingEligibility.blockedPhrase?.code ?? null,
          source: "stored-listing",
        });
        return { success: true, filtered: true };
      }
      if (!recovery) {
        const freshness = refreshDecision(existing, {
          freshHours: this.config.crawl.freshDetailHours,
          changedHours: this.config.crawl.changedDetailHours,
          staleHours: this.config.crawl.staleDetailHours,
        });
        if (!freshness.refresh) {
          await this.store.confirmListingSeen(discovered.token, this.state.runId);
          // A recovered detail may already be committed while its model and
          // queue checkpoint were interrupted. Ingest is fingerprint-idempotent.
          if (workerId === "durable" && existing.quality?.outcome === "scoring-ready") await this.analytics.ingest(existing);
          this.state.skippedFresh += 1;
          this.state.successful += 1;
          this.logger.info("crawl.listing.skipped-fresh", "Recently refreshed listing detail was not requested again", {
            runId: this.state.runId, workerId, token: discovered.token,
            ageMs: freshness.ageMs, intervalHours: freshness.intervalHours,
          });
          return { success: true, skippedFresh: true };
        }
      }
      const listing = await crawlPublicListing(page, discovered, existing, {
        logger: this.logger,
        apiRequestContext: this.publicPostRequest,
        apiFetcher: (requestContext, token) => this.retryPublicOperation(
          `detail:${token}`,
          () => fetchPublicPostDocument(requestContext, token),
        ),
        allowHtmlFallback: !apiOnly,
      });
      const partitionValidation = validateListingPartition(listing, discovered);
      if (!partitionValidation.matches) {
        throw Object.assign(new Error(
          `Listing partition mismatch: expected ${discovered.expectedSubcategory || "any"} in ${discovered.area?.name || "any area"}, got ${listing.subcategory || "unknown"} in ${listing.neighborhood || "unknown area"}`,
        ), { code: partitionValidation.reason });
      }
      const result = await this.store.upsertListing(listing, this.state.runId);
      const scoringReady = result.listing.quality?.outcome === "scoring-ready";
      const analysis = scoringReady
        ? await this.analytics.ingest(result.listing)
        : { status: "history-only", score: null };
      this.state.successful += 1;
      if (result.existed) this.state.refreshedListings += 1;
      else this.state.newListings += 1;
      if (scoringReady) this.state.scoringReady += 1;
      else this.state.historyOnly += 1;
      if (result.changed) this.state.changed += 1;
      this.logger.info("crawl.listing.success", "Public listing stored and analyzed", {
        runId: this.state.runId,
        workerId,
        token: listing.token,
        changed: result.changed,
        elapsedMs: Date.now() - startedAt,
        analysisStatus: analysis.status,
        score: analysis.score,
        category: listing.subcategory,
        requestedArea: discovered.area,
        actualNeighborhood: listing.neighborhood,
      });
      return { success: true, changed: result.changed, existed: result.existed };
    } catch (error) {
      if (error.code === "listing-ineligible") {
        await this.store.excludeListing?.(
          discovered.token,
          error.reason || "listing-ineligible",
          this.state.runId,
        );
        this.state.filtered += 1;
        this.state.successful += 1;
        this.logger.info("crawl.listing.filtered", "Listing excluded by personal-listing policy", {
          runId: this.state.runId,
          workerId,
          token: discovered.token,
          elapsedMs: Date.now() - startedAt,
          reason: error.reason || "listing-ineligible",
          blockedPhrase: error.details?.blockedPhrase?.code ?? null,
          advertiserType: error.details?.advertiserType ?? null,
          advertiserConfidence: error.details?.advertiserConfidence ?? null,
          source: "fresh-detail",
        });
        return { success: true, filtered: true };
      }
      if (!recovery) this.state.failed += 1;
      if (error.status === 403 || error.status === 429) {
        this.state.httpWarnings[error.status] = (this.state.httpWarnings[error.status] || 0) + 1;
        this.logger.warn("crawl.platform.backoff", `Public detail API returned HTTP ${error.status}`, {
          status: error.status,
          token: discovered.token,
          count: this.state.httpWarnings[error.status],
        });
        if (error.status === 429 || this.state.httpWarnings[403] >= 3) {
          this.stopRequested = true;
          this.logger.warn("crawl.guardrail.stop", "Stopping new crawl work after platform-limit signals", {
            status: error.status,
            count: this.state.httpWarnings[error.status],
          });
        }
      }
      this.logger.error("crawl.listing.failure", "Public listing failed", {
        runId: this.state.runId,
        workerId,
        token: discovered.token,
        elapsedMs: Date.now() - startedAt,
        error: error.stack || error.message,
      });
      return { success: false, error };
    } finally {
      if (!recovery) this.state.processed += 1;
      await this.persistState();
    }
  }

  async processDetails(listings, { append = false, concurrency = this.config.crawl.detailConcurrency, apiOnly = false } = {}) {
    if (!append) this.state.queued = listings.length;
    await this.persistState();
    let cursor = 0;
    const verified = new Set();
    const recoveryQueue = [];
    const workerCount = Math.min(concurrency, listings.length);
    const runWorker = async (workerId) => {
      const page = apiOnly ? null : await this.context.newPage();
      try {
        while (!this.stopRequested) {
          const index = cursor;
          cursor += 1;
          if (index >= listings.length) break;
          const result = await this.processListing(page, listings[index], workerId, { apiOnly });
          if (result.success) {
            verified.add(listings[index].token);
          } else if (![403, 429].includes(result.error?.status)) {
            recoveryQueue.push(listings[index]);
          }
        }
      } finally {
        await page?.close().catch(() => {});
      }
    };
    await Promise.all(Array.from({ length: workerCount }, (_, index) => runWorker(index + 1)));
    const recoveryLimit = Math.min(this.config.crawl.recoveryMaxItems, recoveryQueue.length);
    for (let attempt = 1; attempt <= this.config.crawl.recoveryAttempts && !this.stopRequested; attempt += 1) {
      const batch = recoveryQueue.splice(0, recoveryLimit);
      if (!batch.length) break;
      this.logger.info("crawl.recovery.start", "Retrying failed public listing details", {
        attempt, count: batch.length,
      });
      const page = apiOnly ? null : await this.context.newPage();
      try {
        for (const listing of batch) {
          if (this.stopRequested) break;
          const result = await this.processListing(page, listing, "recovery", { recovery: true, apiOnly });
          if (result.success) {
            verified.add(listing.token);
            this.state.recovered += 1;
            this.state.failed = Math.max(0, this.state.failed - 1);
          } else if (![403, 429].includes(result.error?.status)) recoveryQueue.push(listing);
        }
      } finally {
        await page?.close().catch(() => {});
      }
    }
    return verified;
  }

  async runTargetedArea(area, job) {
    const limit = this.config.crawl.targetedListingsPerArea;
    this.requestBudget = new RequestBudget({
      maxPerRun: this.config.crawl.targetedMaxRequests,
      maxPerMinute: this.config.crawl.maxRequestsPerMinute,
    });
    const partition = buildApartmentAreaQueue([area], {
      listingsPerArea: limit,
      focusAreas: [area],
    })[0];
    this.state = {
      ...this.state,
      status: "starting",
      runId: job.jobId,
      startedAt: new Date().toISOString(),
      endedAt: null,
      partition: partition.category,
      area: partition.area,
      areasTotal: 1,
      areasCompleted: 0,
      discovered: 0,
      queued: 0,
      processed: 0,
      successful: 0,
      failed: 0,
      filtered: 0,
      recovered: 0,
      retries: 0,
      skippedFresh: 0,
      newListings: 0,
      refreshedListings: 0,
      scoringReady: 0,
      historyOnly: 0,
      lifecycle: {},
      requestBudget: this.requestBudget.snapshot(),
      completeness: { status: "running", areaCoverage: 0, detailCoverage: 0 },
      cooldownUntil: null,
      changed: 0,
      contactEndpointAttempts: 0,
      httpWarnings: {},
      lastListingToken: null,
      error: null,
    };
    job.startedAt = this.state.startedAt;
    await this.persistState();
    this.logger.info("crawl.area-job.start", "Targeted public area job started", {
      jobId: job.jobId, area: job.area, limit,
      maxRequests: this.config.crawl.targetedMaxRequests,
      detailConcurrency: 1, browser: false,
    });

    try {
      await this.createPublicRequestContext();
      this.state.status = "discovering";
      job.status = "discovering";
      await this.persistState();
      const result = await this.retryPublicOperation(`targeted-search:${area.slug}`, () =>
        fetchApartmentAreaListings(this.publicPostRequest, partition.area, {
          limit,
          maxPages: this.config.crawl.maxSearchIterations,
          maxStalls: this.config.crawl.maxSearchStalls,
        }));
      const listings = result.listings.map((listing) => ({
        ...listing,
        category: partition.category,
        expectedSubcategory: partition.expectedSubcategory,
        area: partition.area,
      }));
      this.state.discovered = listings.length;
      this.state.queued = listings.length;
      job.discovered = listings.length;
      this.state.status = "processing";
      job.status = "processing";
      await this.processDetails(listings, { concurrency: 1, apiOnly: true });
      await this.store.flush();
      const detailsComplete = this.state.successful === this.state.queued && this.state.failed === 0;
      const areaComplete = !this.stopRequested && detailsComplete && searchCompleted(result.stopReason, listings.length, limit);
      this.state.areasCompleted = areaComplete ? 1 : 0;
      this.state.completeness = {
        status: areaComplete ? "complete" : "partial",
        areaCoverage: areaComplete ? 100 : 0,
        detailCoverage: this.state.queued
          ? Number((this.state.successful / this.state.queued * 100).toFixed(2)) : 100,
        failedDetails: this.state.failed,
        stopRequested: this.stopRequested,
      };
      this.state.status = this.stopRequested ? "stopped" : "completed";
      job.status = this.stopRequested ? "stopped" : areaComplete ? "completed" : "failed";
      if (!this.stopRequested && !areaComplete) job.error = "Area search or detail coverage was incomplete";
    } catch (error) {
      if (error.status === 429) {
        const cooldownMs = Math.max(15 * 60_000, error.retryAfterMs || 0);
        this.cooldownUntil = new Date(Date.now() + cooldownMs).toISOString();
        this.state.cooldownUntil = this.cooldownUntil;
      }
      this.state.status = this.stopRequested && [403, 429].includes(error.status) ? "stopped" : "failed";
      this.state.error = error.message;
      this.state.completeness = {
        status: this.state.status,
        areaCoverage: this.state.areasCompleted ? 100 : 0,
        detailCoverage: this.state.queued
          ? Number((this.state.successful / this.state.queued * 100).toFixed(2)) : 0,
        failedDetails: this.state.failed,
        stopRequested: this.stopRequested,
      };
      job.status = this.state.status;
      job.error = error.message;
      this.logger.error("crawl.area-job.failure", "Targeted public area job failed", {
        jobId: job.jobId, area: job.area, error: error.stack || error.message,
      });
    } finally {
      this.state.endedAt = new Date().toISOString();
      this.state.requestBudget = this.requestBudget?.snapshot() || {};
      job.endedAt = this.state.endedAt;
      job.processed = this.state.processed;
      job.successful = this.state.successful;
      job.failed = this.state.failed;
      job.newListings = this.state.newListings;
      await this.persistState();
      await this.publicPostRequest?.dispose().catch(() => {});
      this.publicPostRequest = null;
      this.logger.info("crawl.area-job.complete", "Targeted public area job ended", this.areaJobSnapshot(job));
      if (this.state.changed > 0) this.liveScoring?.requestUpdate("targeted-area-finished");
    }
  }

  async run() {
    this.durableCycle = null;
    this.durableResult = null;
    this.requestBudget = new RequestBudget({
      maxPerRun: this.requestedArea ? this.config.crawl.targetedMaxRequests : this.config.crawl.maxRequestsPerRun,
      maxPerMinute: this.config.crawl.maxRequestsPerMinute,
    });
    this.state = {
      status: "starting",
      runId: this.store.crawlQueue ? null : randomUUID(),
      startedAt: new Date().toISOString(),
      endedAt: null,
      partition: null,
      area: null,
      areasTotal: 0,
      areasCompleted: 0,
      discovered: 0,
      queued: 0,
      processed: 0,
      successful: 0,
      failed: 0,
      filtered: 0,
      recovered: 0,
      retries: 0,
      skippedFresh: 0,
      newListings: 0,
      refreshedListings: 0,
      scoringReady: 0,
      historyOnly: 0,
      lifecycle: {},
      requestBudget: this.requestBudget.snapshot(),
      completeness: { status: "running", areaCoverage: 0, detailCoverage: 0 },
      cooldownUntil: null,
      changed: 0,
      contactEndpointAttempts: 0,
      httpWarnings: {},
      lastListingToken: null,
      error: null,
    };
    const previousState = await this.store.readServiceState();
    this.planning = {
      areaOffset: previousState?.planning?.nextAreaOffset || 0,
      nextAreaOffset: previousState?.planning?.nextAreaOffset || 0,
    };
    this.logger.info("crawl.run.start", "Live public crawl started", {
      runId: this.state.runId,
      maxListings: this.config.crawl.maxListings,
      category: "buy-apartment",
      listingsPerArea: this.config.crawl.listingsPerArea,
      maxAreas: this.config.crawl.maxAreas || null,
      concurrency: this.config.crawl.detailConcurrency,
      requestIntervalMs: this.config.crawl.publicRequestIntervalMs,
    });

    try {
      if (this.store.crawlQueue) await this.prepareDurableCycle();
      await this.persistState();
      await this.createContext();
      this.state.status = "discovering";
      await this.persistState();
      const searchPage = await this.context.newPage();
      const { listings, diagnostics, lifecycleAreaIds } = await this.discover(searchPage,
        (newlyDiscovered) => this.processDetails(newlyDiscovered, { append: true }));
      await searchPage.close();
      this.state.lifecycle = await this.store.reconcileLifecycle({
        runId: this.state.runId,
        observedTokens: listings.map((listing) => listing.token),
        completedAreaIds: lifecycleAreaIds,
        removalThreshold: this.config.crawl.removalMissThreshold,
      });
      await this.store.flush();

      if (this.durableCycle && this.durableResult && !this.durableResult.pending && !this.stopRequested) {
        this.cycleFinishing = true;
        clearInterval(this.leaseHeartbeat);
        await this.store.crawlQueue.complete(this.durableCycle.cycleId, this.workerId);
      }

      const areasComplete = this.state.areasTotal > 0 && this.state.areasCompleted === this.state.areasTotal;
      const detailsComplete = this.state.queued === 0 || this.state.processed === this.state.queued;
      this.state.completeness = {
        status: !this.stopRequested && !this.durableResult?.pending && areasComplete && detailsComplete && this.state.failed === 0 ? "complete" : "partial",
        areaCoverage: this.state.areasTotal ? Number((this.state.areasCompleted / this.state.areasTotal * 100).toFixed(2)) : 0,
        detailCoverage: this.state.queued ? Number((this.state.successful / this.state.queued * 100).toFixed(2)) : 100,
        failedDetails: this.state.failed,
        stopRequested: this.stopRequested,
      };
      diagnostics.runId = this.state.runId;
      diagnostics.completeness = this.state.completeness;

      const analytics = {
        ...this.analytics.publicSnapshot(),
        recommendations: this.analytics.recommendations(100),
        searchDiagnostics: diagnostics,
      };
      await this.store.saveAnalytics(analytics);
      const retention = await this.store.compactHistory({
        maxObservationsPerListing: this.config.retention.maxObservationsPerListing,
      });
      const debugRetention = await cleanupOldDebugArtifacts(this.config.serviceRoot, {
        maxAgeDays: this.config.retention.debugArtifactDays,
      });
      this.logger.info("crawl.retention.complete", "Crawler storage retention applied", {
        ...retention, debugArtifactsRemoved: debugRetention.removed.length,
      });
      this.state.status = this.stopRequested ? "stopped" : "completed";
    } catch (error) {
      this.cycleReady?.reject(error);
      this.cycleReady = null;
      if ([403, 429].includes(error.status)) {
        this.stopRequested = true;
        const cooldownMs = Math.max(15 * 60_000, error.retryAfterMs || 0);
        this.cooldownUntil = new Date(Date.now() + cooldownMs).toISOString();
        this.state.cooldownUntil = this.cooldownUntil;
      }
      this.state.status = this.stopRequested && [403, 429].includes(error.status)
        ? "stopped"
        : "failed";
      this.state.error = error.message;
      this.state.completeness = {
        status: this.state.status === "stopped" ? "stopped" : "failed",
        areaCoverage: this.state.areasTotal ? Number((this.state.areasCompleted / this.state.areasTotal * 100).toFixed(2)) : 0,
        detailCoverage: this.state.queued ? Number((this.state.successful / this.state.queued * 100).toFixed(2)) : 0,
        failedDetails: this.state.failed,
        stopRequested: this.stopRequested,
      };
      this.logger.error("crawl.run.failure", "Live public crawl failed", {
        runId: this.state.runId,
        error: error.stack || error.message,
      });
    } finally {
      if (this.leaseHeartbeat) clearInterval(this.leaseHeartbeat);
      this.leaseHeartbeat = null;
      if (this.durableCycle) {
        await this.store.crawlQueue.release(this.durableCycle.cycleId, this.workerId, this.cooldownUntil).catch((error) => {
          this.logger.error("crawl.cycle.release-failed", "Cycle lease will expire for recovery", {
            cycleId: this.durableCycle.cycleId, errorCode: error.code || "database-unavailable",
          });
        });
      }
      this.requestedArea = null;
      this.finishPendingPriorityJobs(
        this.stopRequested ? "stopped" : "failed",
        this.stopRequested ? "Full crawl stopped before the prioritized area ran" : "Full crawl ended before the prioritized area ran",
      );
      this.state.endedAt = new Date().toISOString();
      this.state.requestBudget = this.requestBudget?.snapshot() || {};
      this.planning.areaOffset = this.planning.nextAreaOffset;
      this.state.partition = null;
      this.state.area = null;
      try {
        if (!this.store.crawlQueue || this.durableCycle) await this.persistState();
      } finally {
        await this.publicPostRequest?.dispose().catch(() => {});
        await this.context?.close().catch(() => {});
        await this.browser?.close().catch(() => {});
      }
      this.context = null;
      this.publicPostRequest = null;
      this.browser = null;
      this.logger.info("crawl.run.complete", "Live public crawl ended", this.snapshot());
      if (this.state.changed > 0) this.liveScoring?.requestUpdate("crawl-finished");
    }
  }

  async stop() {
    this.stopRequested = true;
    this.logger.warn("crawl.stop.requested", "Crawler stop requested", { runId: this.state.runId });
    await this.context?.close().catch(() => {});
    if (this.currentPromise) await this.currentPromise;
  }

  async waitForCompletion() {
    if (this.currentPromise) await this.currentPromise;
    return this.snapshot();
  }
}
