import { getBusId, getBusNumber } from "./busUtils";
import {
  splitStandByGender,
  splitStandIfNeeded,
  validateSortInputs,
  computeAssignmentSummary,
  createUnassignedEntry,
} from "./assignmentUtils";
import { planRoutes, busLimit } from "./routePlanner";

const compareText = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });

// Same threshold as the source app: AUTO separates a route only when both
// genders have more than this many students on it.
const AUTO_MIN_PER_GENDER = 5;

const separates = (route, genderMode) => {
  if (genderMode !== "AUTO") return genderMode === "SEPARATED";
  const total = (field) => (route.stands || []).reduce((s, x) => s + Number(x[field] || 0), 0);
  return total("boys") > AUTO_MIN_PER_GENDER && total("girls") > AUTO_MIN_PER_GENDER;
};

/**
 * Turn routes into packing groups: one per route, or one per route and gender
 * when boys and girls ride separate buses. A bus only ever serves one group.
 */
const buildGroups = (routes, genderMode, maxCapacity) => {
  const groups = [];
  const sortedRoutes = [...routes]
    .filter((r) => r?.name)
    .sort((a, b) => compareText(a.name, b.name));

  for (const route of sortedRoutes) {
    if (!separates(route, genderMode)) {
      const entries = (route.stands || []).flatMap((s) =>
        splitStandIfNeeded(s, maxCapacity, route.name)
      );
      groups.push({ route: route.name, gender: null, entries });
    } else {
      const entries = (route.stands || []).flatMap((s) =>
        splitStandByGender(s, maxCapacity, route.name)
      );
      for (const gender of ["boys", "girls"]) {
        groups.push({
          route: route.name,
          gender,
          entries: entries.filter((e) => e.gender === gender),
        });
      }
    }
  }

  return groups.filter((g) => g.entries.length > 0);
};

const buildAssignment = (bus, group, stands) => {
  return {
    id: getBusId(bus),
    number: getBusNumber(bus),
    capacity: Number(bus.capacity || 0),
    assigned: stands.reduce((s, e) => s + e.total, 0),
    boys: stands.reduce((s, e) => s + e.boys, 0),
    girls: stands.reduce((s, e) => s + e.girls, 0),
    stands,
    route: group.route,
    ...(group.gender && { gender: group.gender }),
  };
};

/**
 * Run the bus sorting algorithm for a given shift.
 *
 * Rules: one route per bus; separated boys and girls use separate buses;
 * a stand stays on one bus unless it is bigger than any bus (then it is split).
 * Stops are taken in route order; see routePlanner.js for the goals. The result
 * depends only on the data (not on the order buses or routes are listed in).
 *
 * @param {Object} options
 * @param {Array} options.buses - Active fleet
 * @param {Array} options.routes - Route/stand data for the shift
 * @param {string} options.genderMode - 'COMBINED' | 'SEPARATED' | 'AUTO'
 * @param {number} options.overload - Extra students allowed on the largest bus
 * @param {Set|Array} [options.excludeBusIds] - Bus IDs reserved by other shifts
 * @returns {Object} Sort result with assignments, unassigned, stats, success flag
 */
const sortOnce = ({
  buses,
  routes,
  genderMode,
  overload = 0,
  excludeBusIds = [],
  canServe,
}) => {
  const validation = validateSortInputs(buses, routes);
  if (!validation.valid) {
    return { success: false, error: validation.error, assignments: [], unassigned: [], stats: null };
  }

  const excludeSet = new Set((excludeBusIds || []).map((id) => String(id)).filter(Boolean));
  const availableBuses = validation.validBuses.filter((b) => !excludeSet.has(getBusId(b)));

  if (availableBuses.length === 0) {
    return {
      success: false,
      error: "All buses are reserved by other shifts. Disable cross-shift reservation or clear other assignments.",
      assignments: [],
      unassigned: [],
      stats: null,
    };
  }

  const maxBusCapacity = Math.max(...availableBuses.map((b) => Number(b.capacity)));
  const maxCapacity = busLimit(maxBusCapacity, overload, maxBusCapacity);

  const groups = buildGroups(routes, genderMode, maxCapacity);
  // where a stop sits on its route, for tables that list stops in order
  for (const group of groups) {
    group.entries = group.entries.map((entry) => ({
      ...entry,
      order: (routes.find((r) => r.name === group.route).stands || []).findIndex(
        (s) => s.name === entry.originalName
      ),
    }));
  }

  const busById = new Map(availableBuses.map((b) => [getBusId(b), b]));
  const { runs } = planRoutes({
    groups: groups.map((group) => ({
      sizes: group.entries.map((e) => e.total),
      names: group.entries.map((e) => e.originalName),
      pair:
        group.gender === "girls"
          ? groups.findIndex((g) => g.route === group.route && g.gender === "boys")
          : -1,
    })),
    buses: [...availableBuses]
      .sort((a, b) => compareText(getBusNumber(a), getBusNumber(b)))
      .map((b) => ({ key: getBusId(b), cap: Number(b.capacity) })),
    overload,
    canServe: canServe && ((key, g) => canServe(busById.get(key), groups[g].route)),
  });
  const placements = runs.map((r) => ({
    bus: r.bus,
    group: groups[r.group],
    entries: r.stops.map((i) => groups[r.group].entries[i]),
  }));
  const placed = new Set(placements.flatMap((p) => p.entries));
  const unplaced = groups.flatMap((g) => g.entries).filter((e) => !placed.has(e));

  // Buses with the same seat count are interchangeable, so hand out the
  // lowest-numbered ones first (keeps results tidy and easy to read).
  const relabelled = new Map();
  const seatCounts = [...new Set(placements.map((p) => Number(busById.get(p.bus).capacity)))];
  // with a timetable, buses of one size are not interchangeable
  if (canServe) placements.forEach((p) => relabelled.set(p, p.bus));
  for (const seats of canServe ? [] : seatCounts) {
    const used = placements
      .filter((p) => Number(busById.get(p.bus).capacity) === seats)
      .sort(
        (a, b) =>
          compareText(a.group.route, b.group.route) ||
          compareText(a.group.gender || "", b.group.gender || "") ||
          a.entries[0].order - b.entries[0].order
      );
    const lowestFirst = availableBuses
      .filter((b) => Number(b.capacity) === seats)
      .sort((a, b) => compareText(getBusNumber(a), getBusNumber(b)))
      .map((b) => getBusId(b));
    used.forEach((p, k) => relabelled.set(p, lowestFirst[k]));
  }

  const assignments = placements
    .map((p) => buildAssignment(busById.get(relabelled.get(p)), p.group, p.entries))
    .sort(
      (a, b) =>
        compareText(a.route, b.route) ||
        compareText(a.gender || "", b.gender || "") ||
        a.stands[0].order - b.stands[0].order
    );

  const reason = groups.some((g) => g.gender)
    ? "No free bus left (each route and gender needs its own bus)"
    : "No free bus left (each route needs its own bus)";
  const allUnassigned = unplaced
    .map((entry) => createUnassignedEntry(entry, entry.route, reason))
    .sort((a, b) => compareText(a.route, b.route) || compareText(a.stand, b.stand));

  // Fewest buses any plan could use: every group needs at least this many.
  const minBusesNeeded = groups.reduce(
    (sum, g) => sum + Math.ceil(g.entries.reduce((s, e) => s + e.total, 0) / maxCapacity),
    0
  );

  const stats = computeAssignmentSummary(assignments, overload);
  const totalStudents = groups.reduce(
    (sum, g) => sum + g.entries.reduce((s, e) => s + e.total, 0),
    0
  );

  let error = null;
  if (allUnassigned.length > 0) {
    const left = totalStudents - stats.totalAssigned;
    error = `${allUnassigned.length} stand(s), ${left} student(s), could not be assigned. These routes need at least ${minBusesNeeded} buses but only ${availableBuses.length} are available.`;
  }

  return {
    success: allUnassigned.length === 0,
    error,
    assignments,
    unassigned: allUnassigned,
    stats: {
      ...stats,
      totalStudents,
      unassignedCount: allUnassigned.length,
      busesAvailable: availableBuses.length,
      busesExcluded: excludeSet.size,
      minBusesNeeded,
    },
  };
};

/** AUTO gives up on separating when that would leave more students without a bus. */
export const runSort = ({ genderMode = "COMBINED", ...options }) => {
  const result = sortOnce({ ...options, genderMode });
  if (genderMode !== "AUTO" || !result.unassigned.length) return result;
  const combined = sortOnce({ ...options, genderMode: "COMBINED" });
  const left = (r) => r.unassigned.reduce((s, u) => s + u.students, 0);
  return left(combined) < left(result) ? combined : result;
};

export const getExcludedBusIds = (otherShiftAssignments) => {
  const ids = [];
  for (const shiftList of otherShiftAssignments) {
    for (const bus of shiftList || []) {
      const id = getBusId(bus);
      if (id) ids.push(id);
    }
  }
  return ids;
};

export const formatUnassignedSummary = (unassigned, maxItems = 5) => {
  if (!unassigned || unassigned.length === 0) return "";

  const lines = unassigned.slice(0, maxItems).map(
    (u) => `${u.route} / ${u.stand}${u.gender ? ` (${u.gender})` : ""}: ${u.students} students`
  );

  if (unassigned.length > maxItems) {
    lines.push(`...and ${unassigned.length - maxItems} more`);
  }

  return lines.join("\n");
};
