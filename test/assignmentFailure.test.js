import assert from "node:assert/strict";
import test from "node:test";
import { assignmentFailure } from "../dashboard/src/assignmentFailure.js";

test("keeps a safe tracking ID from an unavailable assignment service", async () => {
  const error = await assignmentFailure(new Response(JSON.stringify({ requestId: "trace-123" }), { status: 503 }));
  assert.equal(error.status, 503);
  assert.equal(error.requestId, "trace-123");
  const unsafe = await assignmentFailure(new Response(JSON.stringify({ requestId: "private info!" }), { status: 503 }));
  assert.equal(unsafe.requestId, "");
});
