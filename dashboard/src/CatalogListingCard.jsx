import { useState } from "react";
import { ListingAssignment } from "./ListingAssignment.jsx";
import { Icon, formatMoney, formatNumber, formatYear } from "./shared.jsx";
import { amenityLabels } from "./listingLabels.js";
import "./CatalogListingCard.css";
import ListingEvidence, { listingAvailabilityLabel } from "./ListingEvidence.jsx";
import { scoreExplanation } from "./scoreExplanation.js";

const readinessLabels = { "scoring-ready": "آماده امتیازدهی", "history-only": "فقط سابقه" };
const advertiserLabels = { personal: "فایل شخصی", "real-estate-business": "مشاور املاک" };

function ListingCover({ listing, href }) {
  const photo = listing.images?.[0];
  const [failedUrls, setFailedUrls] = useState([]);
  const src = [photo?.thumbnailUrl, photo?.url].find(url => url && !failedUrls.includes(url));
  const status = listing.lifecycle?.status || "unknown";
  const count = listing.imageCount ?? listing.images?.length ?? 0;
  return <div className={`file-cover${src ? " file-cover--photo" : ""}`}>
    {src && <a href={href} tabIndex={-1} aria-label={`مشاهدهٔ ${listing.title || "آگهی"}`}>
      <img src={src} alt={photo.alt || ""} loading="lazy" decoding="async"
        onError={() => setFailedUrls(previous => [...previous, src])} />
    </a>}
    <div className="file-cover__labels">
      <span className="file-status" data-status={status}>{listingAvailabilityLabel(listing.listingEvidence)}</span>
      <span className="file-photos"><Icon name="photo" size={15} />
        {count > 0 ? `${formatNumber(count)} تصویر` : "بدون تصویر"}
      </span>
    </div>
  </div>;
}

function ListingPrice({ listing }) {
  const pricing = listing.pricing || {};
  const rental = Number.isFinite(pricing.deposit) || Number.isFinite(pricing.rent) || /rent/.test(listing.subcategory || "");
  const values = rental
    ? [["ودیعه", pricing.deposit], ["اجاره", pricing.rent]]
    : [["قیمت کل", pricing.price], ["هر متر", pricing.pricePerMeter]];
  return <dl className="file-prices">{values.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{Number.isFinite(value) ? formatMoney(value) : "اعلام نشده"}</dd></div>
  )}</dl>;
}

export default function ListingCard({ listing, assignments }) {
  const href = `/listing/${encodeURIComponent(listing.token)}`;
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
  return <article className="catalog-card market-file">
    <ListingCover listing={listing} href={href} />
    <div className="file-content">
      <div className="file-heading">
        <div className="file-heading__text">
          <p className="file-location"><Icon name="location" size={16} />{location || "مکان نامشخص"}</p>
          <h2><a href={href}>{listing.title || "آگهی بدون عنوان"}</a></h2>
        </div>
        {showScore && <div className="file-score">
          <span>{listing.scenarioScore?.scenarioName || "امتیاز بازار"}</span>
          <strong>{formatNumber(score.recommendation)}</strong>
          <small>اطمینان مدل {formatNumber(scoreEvidence.confidence)}٪</small>
          {scoreEvidence.status === "stale" && <small>تحلیل قدیمی</small>}
          {Number.isFinite(score.rank) && <small>رتبهٔ {formatNumber(score.rank)}</small>}
        </div>}
      </div>
      <ListingPrice listing={listing} />
      {!showScore && <p className="file-description">{scoreEvidence?.status === "insufficient-data" ? "داده کافی برای امتیاز وجود ندارد" : scoreEvidence?.status === "not-scored" ? "هنوز برای این فایل امتیازی تولید نشده" : "اطلاعات امتیاز در دسترس نیست"}</p>}
      {showScore && <p className="file-description">{scoreExplanation(evidence?.score?.explanations?.[0]) || "دلیل امتیاز و اطلاعات مقایسه در جزئیات فایل قابل مشاهده است."}</p>}
      <ListingEvidence evidence={evidence} compact />
      <dl className="file-specs">{facts.map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      {listing.description && <p className="file-description">{listing.description}</p>}
      <div className="file-tags" aria-label="نوع و ویژگی‌های آگهی">
        {listing.propertyDetails?.propertyType && <span>{listing.propertyDetails.propertyType}</span>}
        <span>{advertiserLabels[listing.advertiserType] || "آگهی‌دهنده نامشخص"}</span>
        <span>{readinessLabels[listing.quality?.outcome] || "طبقه‌بندی‌نشده"}</span>
        {amenities.slice(0, 4).map(([key]) => <span key={key}>{amenityLabels[key] || key}</span>)}
      </div>
    </div>
    <div className="file-actions">
      <ListingAssignment token={listing.token} assignments={assignments} removed={listing.lifecycle?.status === "removed"} />
      <a className="file-detail" href={href}>مشاهده جزئیات <Icon name="back" size={17} /></a>
    </div>
  </article>;
}
