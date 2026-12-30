// Only this approximate point may leave the encrypted Kashano address.
// The same precision is used for the map and for shared walking distances.
export function kashanoMapPoint(address) {
  const coordinate = value => {
    if (typeof value === "number") return value;
    if (typeof value !== "string" || !value.trim()) return NaN;
    return Number(value.trim().replace(/[۰-۹]/g, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
      .replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit)).replace("٫", "."));
  };
  const latitude = coordinate(address?.latitude);
  const longitude = coordinate(address?.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || !latitude || !longitude ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return {
    latitude: Number(latitude.toFixed(3)), longitude: Number(longitude.toFixed(3)),
    accuracy: "approximate",
  };
}
