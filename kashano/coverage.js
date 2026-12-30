// The list uses these flags for missing-field filters. The detail endpoint
// reads the original encrypted values for the individual poster.
function usableNumber(value) {
  if (typeof value !== "string" && typeof value !== "number") return false;
  const normalized = String(value).trim().replace(/[۰-۹]/g, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    .replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit)).replace(/[() -]/g, "");
  return /^\+?\d{7,15}$/.test(normalized) && /[1-9]/.test(normalized);
}

export function detailCoverage(detail) {
  const has = value => Array.isArray(value) ? value.some(has)
    : typeof value === "string" ? Boolean(value.trim()) : value != null;
  const { contact = detail.contact, dscr } = detail.lead ?? {};
  const address = detail.address ?? {};
  return {
    contactName: has(contact?.name),
    contactNumber: [contact, detail.contact].some(person => usableNumber(person?.tel1) || usableNumber(person?.tel2)),
    visitNumber: has(contact?.visitTel),
    address: has(address.aPrivate),
    plaque: has(address.plaq),
    unit: has(address.unitNo),
    coordinates: has(address.latitude) && has(address.longitude),
    description: has(dscr),
    images: Array.isArray(detail.images) ? detail.images.filter(has).length : 0,
    videos: Array.isArray(detail.videos) ? detail.videos.filter(has).length : 0,
    direction: has(detail.direction),
    deed: has(detail.sanadState),
    heatingCooling: has(detail.tasisat),
    flooring: has(detail.flooring),
    facade: has(detail.viewMaterial),
    cabinets: has(detail.cabinet),
    bathroom: has(detail.toilet),
    facilities: has(detail.facilities),
  };
}
