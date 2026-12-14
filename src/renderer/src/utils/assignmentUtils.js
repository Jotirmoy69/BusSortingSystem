// Helpers for the bus sorting engine (see sortEngine.js and busPacker.js).

export const createStandEntry = (name, boys, girls, gender, originalName, routeName) => {
  const boysCount = Number(boys || 0);
  const girlsCount = Number(girls || 0);
  return {
    route: routeName,
    name,
    originalName: originalName || name,
    boys: boysCount,
    girls: girlsCount,
    total: boysCount + girlsCount,
    gender,
  };
};

export const splitStandIfNeeded = (stand, maxCapacity, routeName) => {
  const stands = [];
  const boys = Number(stand.boys || 0);
  const girls = Number(stand.girls || 0);
  const total = boys + girls;

  if (total <= 0) return stands;

  if (total <= maxCapacity) {
    stands.push(createStandEntry(stand.name, boys, girls, null, stand.name, routeName));
    return stands;
  }

  let remaining = total;
  let remainingBoys = boys;
  let partNum = 1;

  while (remaining > 0) {
    const chunk = Math.min(remaining, maxCapacity);
    const boyChunk = Math.min(remainingBoys, chunk);
    const girlChunk = chunk - boyChunk;

    const partLabel = `${stand.name} (part ${partNum})`;

    stands.push(createStandEntry(
      partLabel,
      boyChunk,
      girlChunk,
      null,
      stand.name,
      routeName
    ));

    remainingBoys -= boyChunk;
    remaining -= chunk;
    partNum += 1;
  }

  return stands;
};

export const splitStandByGender = (stand, maxCapacity, routeName) => {
  const stands = [];
  const boys = Number(stand.boys || 0);
  const girls = Number(stand.girls || 0);

  if (boys > 0) {
    if (boys > maxCapacity) {
      let remaining = boys;
      let partNum = 1;
      while (remaining > 0) {
        const chunk = Math.min(remaining, maxCapacity);
        stands.push(createStandEntry(
          `${stand.name} (boys part ${partNum})`,
          chunk,
          0,
          "boys",
          stand.name,
          routeName
        ));
        remaining -= chunk;
        partNum += 1;
      }
    } else {
      stands.push(createStandEntry(stand.name, boys, 0, "boys", stand.name, routeName));
    }
  }

  if (girls > 0) {
    if (girls > maxCapacity) {
      let remaining = girls;
      let partNum = 1;
      while (remaining > 0) {
        const chunk = Math.min(remaining, maxCapacity);
        stands.push(createStandEntry(
          `${stand.name} (girls part ${partNum})`,
          0,
          chunk,
          "girls",
          stand.name,
          routeName
        ));
        remaining -= chunk;
        partNum += 1;
      }
    } else {
      stands.push(createStandEntry(stand.name, 0, girls, "girls", stand.name, routeName));
    }
  }

  return stands;
};

export const validateSortInputs = (buses, routes) => {
  if (!Array.isArray(buses) || buses.length === 0) {
    return { valid: false, error: "No active buses available for assignment." };
  }

  const validBuses = buses.filter((b) => b && Number(b.capacity) > 0);
  if (validBuses.length === 0) {
    return { valid: false, error: "All buses have zero or invalid capacity." };
  }

  if (!Array.isArray(routes) || routes.length === 0) {
    return { valid: false, error: "No route/stand data loaded for this shift." };
  }

  const hasStands = routes.some(
    (r) => Array.isArray(r.stands) && r.stands.length > 0
  );
  if (!hasStands) {
    return { valid: false, error: "Routes exist but contain no stands to assign." };
  }

  return { valid: true, validBuses };
};

export const computeAssignmentSummary = (assignments, overload = 0) => {
  const list = assignments || [];
  const totalAssigned = list.reduce((s, b) => s + Number(b.assigned || 0), 0);
  const totalCapacity = list.reduce((s, b) => s + Number(b.capacity || 0), 0);
  const effectiveCapacity = list.reduce(
    (s, b) => s + Number(b.capacity || 0) + overload,
    0
  );

  return {
    totalBuses: list.length,
    totalAssigned,
    totalCapacity,
    effectiveCapacity,
    utilizationRate: totalCapacity > 0
      ? Math.round((totalAssigned / totalCapacity) * 100)
      : 0,
    underfilledBuses: list.filter(
      (b) => Number(b.assigned) < Number(b.capacity)
    ),
    overloadedBuses: list.filter(
      (b) => Number(b.assigned) > Number(b.capacity) + overload
    ),
    withinOverloadBuses: list.filter(
      (b) =>
        Number(b.assigned) > Number(b.capacity) &&
        Number(b.assigned) <= Number(b.capacity) + overload
    ),
  };
};

export const createUnassignedEntry = (stand, routeName, reason) => ({
  route: routeName || stand.route,
  stand: stand.originalName || stand.name,
  gender: stand.gender || null,
  students: Number(stand.total || 0),
  reason,
});
