// Helpers for days when the school runs two shifts together.
// A shift's key is String(id); a merged key joins two of them: "2+3".

export const getMergeKey = (keys) => [...keys].sort((a, b) => Number(a) - Number(b)).join("+");

/** The shifts named by a key, or null when one of them no longer exists or is switched off. */
export const getKeyShifts = (key, shifts) => {
  const ids = String(key).split("+");
  const found = shifts.filter((shift) => ids.includes(String(shift.id)));
  return found.length === ids.length ? found : null;
};

/** Label for a single shift ("Day") or a merged pair ("Day + College"). */
export const getShiftLabel = (key, shifts) =>
  getKeyShifts(key, shifts)?.map((shift) => shift.name).join(" + ") ?? "Removed shift";

/** A shift with one total per stand cannot separate boys and girls, nor can a merge with it. */
export const mergeHasGender = (key, shifts) =>
  Boolean(getKeyShifts(key, shifts)?.every((shift) => shift.countsByGender));

const normalize = (name) => String(name || "").trim().toLowerCase();

/** Two routes may each have a stop of the same name, so a stand is identified by both. */
export const getStandKey = (route, name) => `${normalize(route)}\n${normalize(name)}`;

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
        const standKey = getStandKey(route.name, stand.name);
        let merged = stands.get(standKey);
        if (!merged) {
          const routeKey = normalize(route.name);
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
export const getMergedPlans = (mergePlans, shifts) =>
  Object.keys(mergePlans)
    .filter((key) => mergePlans[key]?.assignments?.length && getKeyShifts(key, shifts))
    .map((key) => ({ key, shift: getShiftLabel(key, shifts), buses: mergePlans[key].assignments }));
