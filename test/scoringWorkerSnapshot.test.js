import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { EventEmitter } from "node:events";
import { scoringResult } from "../src/scoring/liveScoring.js";
import { writeListingSnapshotFromCursor } from "../src/scoring/scoringWorker.js";

test("the scoring worker ignores watch notifications and reports its own outcome", async () => {
  const worker = new EventEmitter();
  const result = scoringResult(worker);
  worker.emit("message", { "watch:require": ["module.js"] });
  worker.emit("message", { type: "scoring.result", ok: true, scoredCount: 204 });
  assert.equal((await result).scoredCount, 204);
  const interrupted = new EventEmitter();
  const missing = scoringResult(interrupted);
  interrupted.emit("exit", 0);
  await assert.rejects(missing, /without a result/);
});

test("Mongo scoring snapshot is streamed from a cursor into valid JSON", async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "owj-score-cursor-"));
  const output = path.join(directory, "listings.json");
  async function* documents() {
    yield { _id: "one", token: "one", title: "First" };
    yield { _id: "two", token: "two", title: "Second" };
  }
  const result = await writeListingSnapshotFromCursor(output, documents());
  const snapshot = JSON.parse(await fs.readFile(output, "utf8"));
  assert.equal(result.count, 2);
  assert.equal(snapshot.derivedFrom, "mongodb");
  assert.deepEqual(snapshot.listings, [
    { token: "one", title: "First" },
    { token: "two", title: "Second" },
  ]);
});
