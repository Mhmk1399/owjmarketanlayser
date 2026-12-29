const tokenPattern = /^[A-Za-z0-9_-]{1,200}$/;
export const divarScope = { "source.provider": { $in: [null, "divar"] } };

export function divarSource(token) {
  if (typeof token !== "string" || !tokenPattern.test(token) || token.startsWith("kashano_")) throw new Error("Invalid or reserved Divar token");
  return { provider: "divar", externalId: token };
}

export function assertIdentity(listing, existing) {
  const { token, source } = listing;
  if (typeof token !== "string" || !tokenPattern.test(token) ||
      typeof source?.externalId !== "string" || !tokenPattern.test(source.externalId)) {
    throw new Error("Invalid listing identity");
  }
  const matchesDivar = source.provider === "divar" && divarSource(token).externalId === source.externalId;
  const matchesKashano = source.provider === "kashano" && token === "kashano_" + source.externalId;
  if (!matchesDivar && !matchesKashano) throw new Error("Invalid listing identity");
  if (existing) {
    const previous = existing.source ?? divarSource(existing.token);
    if (previous.provider !== source.provider || previous.externalId !== source.externalId) {
      throw new Error("Listing source conflict");
    }
  }
}

export function identityFilter({ token, source }) {
  const exact = { "source.provider": source.provider, "source.externalId": source.externalId };
  return source.provider === "divar"
    ? { token, $or: [exact, { source: null }] }
    : { token, ...exact };
}
