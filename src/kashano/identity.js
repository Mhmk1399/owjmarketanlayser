export class FeedError extends Error {
  constructor(code, waitMs = 0, httpStatus = null) {
    super(code);
    this.waitMs = waitMs;
    this.httpStatus = httpStatus;
  }
}

export function leadId(row) {
  const id = row?.lead?._id ?? row?.leadId ?? row?.lead?.id ?? row?._id ?? row?.id;
  if (!(typeof id === "string" || Number.isSafeInteger(id)) || !/^[A-Za-z0-9_-]{1,192}$/.test(id)) {
    throw new FeedError("invalid-id");
  }
  return String(id);
}
