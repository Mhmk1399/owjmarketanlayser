const subjectPattern = /^[a-f0-9]{24}$/;

// The Web identity service resolves reporting lines for this request. A
// scenario assigned to a consultant follows that person across team changes.
export function scenarioScope(authorization) {
  const subject = subjectPattern.test(authorization?.principal) ? authorization.principal : null;
  const admin = Boolean(subject && authorization.scopes?.includes("analytics:admin"));
  const manage = Boolean(subject && authorization.scopes?.includes("analytics:operate"));
  const roster = new Map();
  if (subject) roster.set(subject, { id: subject, name: "خودم", active: true });
  if (manage && Array.isArray(authorization.scenarioMembers)) {
    for (const member of authorization.scenarioMembers) {
      if (!member || typeof member.id !== "string" || !subjectPattern.test(member.id)) continue;
      roster.set(member.id, {
        id: member.id, name: String(member.name || "").trim().slice(0, 100),
        roleLabel: String(member.roleLabel || "").slice(0, 40), active: member.active === true,
      });
    }
  }
  // Existing shared filters without an assignee stay available. They may
  // only be changed by the superadmin (or a legacy non-Web operator).
  const filter = { active: true, ...(!admin && { assignedTo: { $in: [null, ...roster.keys()] } }) };
  const editable = scenario => !subject || admin || (manage && roster.has(scenario.assignedTo));
  return {
    filter, editable, members: manage ? [...roster.values()] : [],
    assignment(body, existing) {
      if (!subject) return {};
      if (existing && !editable(existing)) {
        throw Object.assign(new Error("Cannot revise this scenario"), { status: 403, code: "forbidden" });
      }
      const target = body?.assignedTo === undefined
        ? (existing ? existing.assignedTo : subject)
        : body.assignedTo;
      // Preserve deleted/inactive assignees on edit, never assign new
      // scenarios to them or silently publish a personal scenario to all.
      if (!(existing && target === existing.assignedTo) && !roster.get(target)?.active) {
        throw Object.assign(new Error("Invalid scenario assignee"), { status: 403, code: "forbidden" });
      }
      return { createdBy: existing?.createdBy ?? (existing ? undefined : subject), assignedTo: target };
    },
  };
}

export function scenarioMembershipRequest(market, method, scenario) {
  if (!market) return undefined;
  if (market.path === "/scoring-scenarios" && method === "GET") return "roster";
  if (market.path === "/ai/voice/catalog-filters") return "scope";
  if (market.path === "/scoring-scenarios/preview") return undefined;
  if (market.path.startsWith("/scoring-scenarios") || market.path.endsWith("/scenario-scores") ||
      (market.path.startsWith("/catalog") && scenario && scenario !== "all")) {
    return method === "GET" ? "scope" : "roster";
  }
}
