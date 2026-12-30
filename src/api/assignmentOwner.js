import { privateRecords, privateSettings } from "../kashano/privateRecords.js";

// CRM deduplicates on Iranian mobile numbers. A visit coordinator and the
// account operating the crawler are never the owner of the file.
function mobile(value) {
  if (typeof value !== "string" && !Number.isSafeInteger(value)) return null;
  const phone = String(value).trim()
    .replace(/[۰-۹]/g, digit => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    .replace(/[٠-٩]/g, digit => "٠١٢٣٤٥٦٧٨٩".indexOf(digit))
    .replace(/[\s()\-\u200c-\u200f]/g, "")
    .replace(/^(?:\+98|0098|98)?(?=9\d{9}$)/, "0");
  return /^09\d{9}$/.test(phone) ? phone : null;
}

export function kashanoOwner(sources) {
  for (const contact of sources) {
    const phone = mobile(contact?.tel1) ?? mobile(contact?.tel2);
    if (!phone) continue;
    const name = [contact, ...sources].map(person => typeof person?.name === "string"
      ? person.name.trim().slice(0, 120) : "").find(Boolean);
    return { phone, name: name || null };
  }
  return null;
}

// Only the authenticated Web assignment path calls this. The token must
// already be resolved by the catalog, including the active Kashano job join.
export async function assignmentOwner(store, resolvedToken, principal) {
  if (resolvedToken.startsWith("kashano_")) {
    const connection = store.mongo.connection;
    const settings = privateSettings(connection.db.databaseName, process.env);
    const id = resolvedToken.slice("kashano_".length);
    const contacts = await privateRecords(connection, settings).readOwnerContacts(id, principal);
    return kashanoOwner(contacts);
  }
  const row = await store.listingModel.findOne({
    token: resolvedToken, "source.provider": { $in: [null, "divar"] },
  }).select({ contactPhone: 1, _id: 0 }).maxTimeMS(2000).lean();
  const phone = mobile(row?.contactPhone);
  return phone ? { phone, name: null } : null;
}
