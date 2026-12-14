// Helpers for days when the school runs two shifts together.

export const MERGE_PAIRS = [
  ["morning", "day"],
  ["morning", "college"],
  ["day", "college"],
];

const SHIFT_NAMES = { morning: "Morning", day: "Day", college: "College" };
const SHIFT_ORDER = Object.keys(SHIFT_NAMES);

export const getMergeKey = (shifts) =>
  [...shifts].sort((a, b) => SHIFT_ORDER.indexOf(a) - SHIFT_ORDER.indexOf(b)).join("+");

/** Label for a single shift ("day") or a merged pair ("day+college"). */
export const getShiftLabel = (key) =>
  key.split("+").map((shift) => SHIFT_NAMES[shift]).join(" + ");

/** The morning sheet has one total per stand, so merges with it cannot separate boys and girls. */
export const mergeHasGender = (key) => !key.split("+").includes("morning");

export const getStandKey = (name) => String(name || "").trim().toLowerCase();

/**
 * Add two shifts' routes together. A stand in both shifts appears once with the
 * counts added. Without gender, each stand's whole total is carried in `boys`.
 */
export function mergeRoutes(routeLists, { hasGender }) {
  const routes = new Map();
  const stands = new Map();

  for (const list of routeLists) {
    for (const route of list || []) {
      for (const stand of route.stands || []) {
        const standKey = getStandKey(stand.name);
        let merged = stands.get(standKey);
        if (!merged) {
          const routeKey = getStandKey(route.name);
          if (!routes.has(routeKey)) routes.set(routeKey, { name: route.name, stands: [] });
          merged = { name: stand.name, boys: 0, girls: 0 };
          stands.set(standKey, merged);
          routes.get(routeKey).stands.push(merged);
        }
        const boys = Number(stand.boys || 0);
        const girls = Number(stand.girls || 0);
        merged.boys += hasGender ? boys : boys + girls;
        merged.girls += hasGender ? girls : 0;
      }
    }
  }

  return [...routes.values()];
}

/** Merged plans that have buses assigned, ready to show, export or announce. */
export const getMergedPlans = (mergePlans) =>
  MERGE_PAIRS.map(getMergeKey)
    .filter((key) => mergePlans[key]?.assignments?.length)
    .map((key) => ({ key, shift: getShiftLabel(key), buses: mergePlans[key].assignments }));
