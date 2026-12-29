import { userInfo } from "node:os";
import { feedKey } from "./feed.js";
import { detailCoverage } from "./coverage.js";

// One bounded, resumable pass over records saved before coverage was recorded.
export async function backfillCoverage(db, limit = 100) {
  const jobs = await db.jobs.find({ feedKey, privateCapturedAt: { $type: "date" }, coverage: { $exists: false } },
    { projection: { privateCapturedAt: 1 } }).limit(limit).toArray();
  let updated = 0;
  for (const job of jobs) {
    const record = await db.records.read(job._id, userInfo().username).catch(error => {
      if (error.message !== "private-record-unavailable") throw error;
    });
    const coverage = record?.detail && +record.detailAt === +job.privateCapturedAt
      ? detailCoverage(record.detail) : null;
    const result = await db.jobs.updateOne({ _id: job._id, feedKey, privateCapturedAt: job.privateCapturedAt,
      coverage: { $exists: false } }, { $set: { coverage } });
    if (coverage) updated += result.modifiedCount;
  }
  return { checked: jobs.length, updated };
}
