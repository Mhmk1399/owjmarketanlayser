// Do not let an omitted provider stub send SMS or use a live subscription.
const original = globalThis.fetch;
globalThis.fetch = (input, options) => {
  const url = new URL(input instanceof Request ? input.url : input);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
    throw new Error("External fetch disabled in unit tests");
  }
  return original(input, { ...options, redirect: "manual" });
};
