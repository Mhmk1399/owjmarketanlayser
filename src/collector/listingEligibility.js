import { classifyAdvertiser, normalizeClassificationText } from "./advertiserClassifier.js";

const BLOCKED_DESCRIPTION_RULES = Object.freeze([
  {
    code: "similar-listings-available",
    label: "موارد مشابه موجود است",
    pattern: /(?:^|\s)(?:موارد|فایل(?:\s*های)?)\s+مشابه\s+موجود\s+است(?:\s|$)/u,
  },
  {
    code: "coworker-do-not-contact",
    label: "همکار تماس نگیرد",
    pattern: /(?:^|\s)همکار(?:ان)?(?:\s+(?:محترم|عزیز|لطفا)){0,3}\s+تماس\s+نگیر(?:د|ید|ند)?(?:\s|$)/u,
  },
  {
    code: "trusted-advisor",
    label: "مشاور مورد اعتماد شما",
    pattern: /(?:^|\s)مشاور\s+مورد\s+اعتماد\s+شما(?:\s|$)/u,
  },
]);

export class ListingEligibilityError extends Error {
  constructor(reason, details = {}) {
    super(`Listing is not eligible for the personal-listing feed: ${reason}`);
    this.name = "ListingEligibilityError";
    this.code = "listing-ineligible";
    this.reason = reason;
    this.details = details;
  }
}

export function blockedDescriptionMatch(description) {
  const normalized = normalizeClassificationText(description);
  if (!normalized) return null;
  const rule = BLOCKED_DESCRIPTION_RULES.find(({ pattern }) => pattern.test(normalized));
  return rule ? { code: rule.code, label: rule.label } : null;
}

export function evaluateListingEligibility(listing = {}) {
  const blockedPhrase = blockedDescriptionMatch(listing.description);
  if (blockedPhrase) {
    return {
      eligible: false,
      reason: "blocked-description-phrase",
      blockedPhrase,
      advertiser: null,
    };
  }

  const advertiserInput = listing.advertiserSignals || listing.advertiser || {
    type: listing.advertiserType,
  };
  const advertiser = classifyAdvertiser(advertiserInput, listing.description);
  if (advertiser.type !== "personal") {
    return {
      eligible: false,
      reason: advertiser.type === "real-estate-business"
        ? "real-estate-business-advertiser"
        : "unverified-personal-advertiser",
      blockedPhrase: null,
      advertiser,
    };
  }

  return { eligible: true, reason: null, blockedPhrase: null, advertiser };
}

export function assertListingEligibility(listing) {
  const result = evaluateListingEligibility(listing);
  if (!result.eligible) {
    throw new ListingEligibilityError(result.reason, {
      blockedPhrase: result.blockedPhrase,
      advertiserType: result.advertiser?.type ?? null,
      advertiserConfidence: result.advertiser?.confidence ?? null,
      classificationSource: result.advertiser?.classificationSource ?? [],
    });
  }
  return result;
}

export const _listingEligibilityRules = BLOCKED_DESCRIPTION_RULES;
