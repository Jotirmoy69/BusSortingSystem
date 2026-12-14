// Day plans, one per date, kept on this computer (part of "Export all data").
const KEY = "timetable.plans";
const KEPT_DAYS = 60;

export const dateKey = (offset = 0) => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};

export const nowMinutes = () => {
  const date = new Date();
  return date.getHours() * 60 + date.getMinutes();
};

export const readPlans = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};

export const writePlan = (date, plan) => {
  const plans = { ...readPlans(), [date]: plan };
  const kept = Object.fromEntries(Object.entries(plans).sort().slice(-KEPT_DAYS));
  localStorage.setItem(KEY, JSON.stringify(kept));
  return kept;
};

/** The bus tables of a plan, as Classic mode holds them: shift key to buses. */
export const tablesOf = (plan) =>
  Object.fromEntries(Object.entries(plan?.shifts || {}).map(([key, shift]) => [key, shift.assignments]));

/** Writes tables edited in either mode back into the plan of that date. */
export const saveTables = (date, tables) => {
  const plan = readPlans()[date] || { shifts: {}, broken: [], secondTrips: true };
  const shifts = { ...plan.shifts };
  let changed = false;

  for (const key of new Set([...Object.keys(shifts), ...Object.keys(tables)])) {
    const next = tables[key] || [];
    const old = shifts[key]?.assignments || [];
    if (JSON.stringify(next) === JSON.stringify(old)) continue;
    changed = true;
    if (next.length) shifts[key] = { ...shifts[key], assignments: next, unassigned: [], error: null };
    else delete shifts[key];
  }

  if (changed) writePlan(date, { ...plan, shifts });
};

export const removePlan = (date) => {
  const plans = readPlans();
  delete plans[date];
  localStorage.setItem(KEY, JSON.stringify(plans));
  return plans;
};
