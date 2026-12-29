import { useState } from "react";
import { useAnalyticsSession } from "./AuthGate.jsx";
import { ListingAssignment } from "./ListingAssignment.jsx";
import { Icon, formatMoney, formatNumber, formatYear } from "./shared.jsx";
import { amenityLabels, listingPriceRows, listingText, listingTitle } from "./listingLabels.js";
import "./CatalogListingCard.css";
import ListingEvidence, { listingAvailabilityLabel } from "./ListingEvidence.jsx";
import { scoreExplanation } from "./scoreExplanation.js";

const readinessLabels = { "scoring-ready": "آماده امتیازدهی", "history-only": "فقط سابقه" };
const advertiserLabels = { personal: "فایل شخصی", "real-estate-business": "مشاور املاک" };
const providerLabels = new Map([["divar", "دیوار"], ["kashano", "کاشانو"]]);

function ListingCover({ listing, href, title }) {
  const photo = listing.images?.[0];
  const [failedUrls, setFailedUrls] = useState([]);
  const src = [photo?.thumbnailUrl, photo?.url].find(url => url && !failedUrls.includes(url));

  const count = listing.imageCount ?? listing.images?.length ?? 0;
  return <div className={`file-cover${src ? " file-cover--photo" : ""}`}>
    {src && <a href={href} tabIndex={-1} aria-label={`مشاهدهٔ ${title}`}>
      <img src={src} alt={listingText(photo.alt)} loading="lazy" decoding="async" referrerPolicy="no-referrer"
        onError={() => setFailedUrls(previous => [...previous, src])} />
    </a>}
    <span className="file-photos"><Icon name="photo" size={15} />
      {count > 0 ? `${formatNumber(count)} تصویر` : "بدون تصویر"}
    </span>
  </div>;
}

function ListingPrice({ listing }) {
  return <dl className="file-prices">{listingPriceRows(listing).map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{Number.isFinite(value) ? formatMoney(value) : "اعلام نشده"}</dd></div>
  )}</dl>;
}

export default function ListingCard({ listing, assignments }) {
  const { isSuperadmin } = useAnalyticsSession();
  const provider = isSuperadmin && providerLabels.get(listing.source?.provider);
  const href = `/listing/${encodeURIComponent(listing.token)}`;
  const title = listingTitle(listing.title);
  const description = listingText(listing.description);
  const property = listing.property || {};
  const location = [...new Set([listing.neighborhood, listing.district].filter(Boolean))].join("، ");
  const evidence = listing.listingEvidence;
  const score = listing.scenarioScore || evidence?.score;
  const scoreEvidence = listing.scenarioScore ? listing.scenarioEvidence : evidence?.score;
  const showScore = ["available", "stale"].includes(scoreEvidence?.status) && Number.isFinite(score?.recommendation);
  const amenities = Object.entries(listing.amenities || {}).filter(([, present]) => present === true);
  const facts = [
    ["متراژ", Number.isFinite(property.area) ? `${formatNumber(property.area)} متر` : "—"],
    ["اتاق", formatNumber(property.rooms)], ["طبقه", formatNumber(property.floor)], ["ساخت", formatYear(property.constructionYear)],
  ];
  const availability = listingAvailabilityLabel(evidence);
  const scoreLabel = listing.scenarioScore?.scenarioName || "امتیاز بازار";
  return <article className="catalog-card market-file">
    <div className="file-content">
      <div className="file-heading">
        <ListingCover listing={listing} href={href} title={title} />
        <div className="file-heading__text">
          <h2><a className="file-title" href={href} title={title}>{title}</a></h2>
          <p className="file-location"><Icon name="location" size={14} /><span>{location || "مکان نامشخص"}</span></p>
          <div className="file-badges">
            <span className="file-status" data-status={evidence?.availability} title={availability}>{availability}</span>
            {provider && <span className="file-source">منبع: {provider}</span>}
          </div>
        </div>
      </div>
      <ListingPrice listing={listing} />
      <dl className="file-specs">{facts.map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      <details className="file-more">
        <summary>
          {showScore ? <span className="file-score" title={scoreLabel}>
            <span>{scoreLabel}</span> <strong>{formatNumber(score.recommendation)}</strong>
            {scoreEvidence.status === "stale" && <small>تحلیل قدیمی</small>}
          </span> : <span>مشخصات و آخرین بررسی</span>}
          <span className="file-more__label"><span>بیشتر</span><span>بستن</span></span>
        </summary>
        <div className="file-extra">
          {showScore && <p className="file-description">
            {scoreLabel} · اطمینان مدل {formatNumber(scoreEvidence.confidence)}٪
            {Number.isFinite(score.rank) && <> · رتبهٔ {formatNumber(score.rank)}</>}
          </p>}
          <p className="file-description">{showScore
            ? scoreExplanation(evidence?.score?.explanations?.[0]) || "دلیل امتیاز و اطلاعات مقایسه در جزئیات فایل قابل مشاهده است."
            : scoreEvidence?.status === "insufficient-data" ? "داده کافی برای امتیاز وجود ندارد"
            : scoreEvidence?.status === "not-scored" ? "هنوز برای این فایل امتیازی تولید نشده"
            : "اطلاعات امتیاز در دسترس نیست"}</p>
          <ListingEvidence evidence={evidence} compact />
          {description && <p className="file-description">{description}</p>}
          <div className="file-tags" aria-label="نوع و ویژگی‌های آگهی">
            {listing.propertyDetails?.propertyType && <span>{listing.propertyDetails.propertyType}</span>}
            <span>{advertiserLabels[listing.advertiserType] || "آگهی‌دهنده نامشخص"}</span>
            <span>{readinessLabels[listing.quality?.outcome] || "طبقه‌بندی‌نشده"}</span>
            {amenities.slice(0, 4).map(([key]) => <span key={key}>{amenityLabels[key] || key}</span>)}
          </div>
        </div>
      </details>
    </div>
    <div className="file-actions">
      <ListingAssignment token={listing.token} assignments={assignments} removed={listing.lifecycle?.status === "removed"} />
      <a className="file-detail" href={href}>مشاهده جزئیات <Icon name="back" size={17} /></a>
    </div>
  </article>;
}
