// Fixed vocabulary shared with the Owj inspection form. Never forward private
// addresses, lead notes, phone numbers or arbitrary provider strings here.
const labels = {
  facade: { SANG: "سنگ", AJOR: "آجر", COMPOSITE: "کامپوزیت", SIMAN: "سیمان", GLASS: "شیشه" },
  flooring: { SERAMIK: "سرامیک", SANG: "سنگ", PARKET: "پارکت / لمینت", LAMINATE: "پارکت / لمینت", MOZAIK: "موزاییک" },
  cabinetMaterial: { MDF: "ام‌دی‌اف", HIGLASS: "های‌گلاس", MEMBRAN: "ممبران", WOOD: "چوب", METAL: "فلزی" },
  restroom: { IRANI: "ایرانی", FARANGI: "فرنگی", IRANI_FARANGI: "هر دو", NONE: "ندارد" },
  deedType: { TAK_BARG: "تک‌برگ", GHOLNAMEI: "قولنامه‌ای", MANGOLEDR: "دفترچه‌ای" },
  occupancy: { TAKHLIE: "تخلیه", EJARE: "مستأجرنشین" },
  buildingDirection: { NORTH: "شمالی", SOUTH: "جنوبی", EAST: "شرقی", WEST: "غربی" },
  heating: { HEATER: "بخاری", UNDERFLOOR_HEATING: "گرمایش از کف", PACKAGE: "پکیج / رادیاتور",
    CENTRAL_ENGINE_ROOM: "شوفاژ مرکزی", BOILER: "شوفاژ" },
  cooling: { SPLIT: "اسپلیت / کولر گازی", GAS_COOLER: "اسپلیت / کولر گازی", WATER_COOLER: "کولر آبی" },
};
export function assignmentPropertyFacts(raw) {
  const values = {
    facade: raw.viewMaterial, flooring: raw.flooring, cabinetMaterial: raw.cabinet,
    restroom: raw.toilet, deedType: raw.sanadState, occupancy: raw.lead?.fillState,
    buildingDirection: raw.direction, heating: raw.tasisat, cooling: raw.tasisat,
  };
  const propertyDetails = {};
  for (const [field, input] of Object.entries(values)) {
    const terms = new Set([input].flat().filter(key => typeof key === "string" && Object.hasOwn(labels[field], key))
      .map(key => labels[field][key]));
    if (terms.size) propertyDetails[field] = [...terms].join(" و ");
  }
  const amenities = {};
  const facilities = new Set(Array.isArray(raw.facilities) ? raw.facilities : []);
  for (const [key, name] of Object.entries({
    LOBI: "lobby", POOL: "pool", SAUNA: "sauna", HOME_SERAIDAR: "doorman",
    ROOF_GARDEN: "rooftop", CENTRAL_ANTENNA: "centralAntenna", GYM: "gym",
  })) {
    if (facilities.has(key)) amenities[name] = true;
  }
  return { propertyDetails, amenities };
}
