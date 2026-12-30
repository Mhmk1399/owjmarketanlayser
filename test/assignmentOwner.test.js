import test from "node:test";
import assert from "node:assert/strict";
import { kashanoOwner } from "../src/api/assignmentOwner.js";

test("owner projection normalizes mobiles, prefers a valid primary and discards all visit contacts", () => {
  const name = "مالک آزمایشی", phone = "09120000000";
  assert.deepEqual(kashanoOwner([{ tel1: "+۹۸ ۹۱۲-۰۰۰۰۰۰۰", name: " " + name + " ", tel2: "09120000001" }]), { phone, name });
  assert.deepEqual(kashanoOwner([{ tel1: "02199999999", tel2: 9120000000 }]), { phone, name: null });
  assert.deepEqual(kashanoOwner([{ name }, { tel1: "٠٩١٢٠٠٠٠٠٠٠" }]), { phone, name });
  assert.equal(kashanoOwner([{ name, tel1: "02199999999", visitTel: phone }]), null);
  assert.equal(kashanoOwner([{ name, tel1: "09*********" }]), null);
  assert.equal(kashanoOwner([]), null);
});

import { assignmentPropertyFacts } from "../src/kashano/propertyFacts.js";

test("the inspection projection maps known physical codes without free text or identity", () => {
  const values = assignmentPropertyFacts({
    lead: { fillState: "TAKHLIE", contact: { name: "private" }, dscr: ["private"] },
    address: { aPrivate: "private" }, facilities: ["LOBI", "private"], sanadState: "TAK_BARG",
    tasisat: ["WATER_COOLER", "BOILER"], viewMaterial: "SANG", cabinet: "MDF",
    flooring: "LAMINATE", direction: ["NORTH", "SOUTH"], toilet: "IRANI_FARANGI",
  });
  assert.deepEqual(values, { propertyDetails: {
    facade: "سنگ", cabinetMaterial: "ام‌دی‌اف", flooring: "پارکت / لمینت", deedType: "تک‌برگ",
    heating: "شوفاژ", cooling: "کولر آبی", buildingDirection: "شمالی و جنوبی", occupancy: "تخلیه", restroom: "هر دو",
  }, amenities: { lobby: true } });
  assert.deepEqual(assignmentPropertyFacts({ toilet: "constructor", direction: "__proto__" }), { propertyDetails: {}, amenities: {} });
});
