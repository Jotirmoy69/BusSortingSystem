/**
 * Bus packing core.
 *
 * Problem: place items (stands, or parts of stands) onto buses so that
 *   - every bus only carries items of ONE group (a route, or a route + gender),
 *   - no bus carries more than its capacity,
 * minimizing, in this order:
 *   1. students left without a bus,
 *   2. number of buses used,
 *   3. total seats of the buses used (keeps the big buses free),
 *   4. (tie-breaker) prefer full buses over many half-empty ones.
 *
 * Method: a greedy best-fit plan, then a seeded simulated-annealing search that
 * moves/swaps items and swaps whole buses. The seed is fixed and the input is
 * put in a canonical order first, so the same data always gives the same answer.
 */

// "True" cost: used to pick the best plan. Strict priority: students, then buses, then seats.
const UNPLACED_WEIGHT = 1_000_000;
const BUS_WEIGHT = 10_000;
const FILL_WEIGHT = 0.001;

// Search cost: smoother, so the search can trade stands in and out early on.
// The price of leaving a student out starts low and rises as the search cools.
const SEARCH_BUS_WEIGHT = 150;
const SEARCH_SEAT_WEIGHT = 0.3;
const SEARCH_FILL_WEIGHT = 0.01;
const START_TEMP = 400;
const END_TEMP = 2;
const START_UNPLACED_WEIGHT = 40;
const END_UNPLACED_WEIGHT = 500;
const RESTARTS = 3;

// Small, fast, seedable PRNG (mulberry32).
const createRandom = (seed) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const compareKeys = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * @param {Object} options
 * @param {Array<{key: string, group: number, size: number}>} options.items
 * @param {Array<{key: string, cap: number}>} options.buses  cap = seats incl. allowed overload
 * @param {number} [options.seed]
 * @param {number} [options.iterations]
 * @returns {{ placements: Array<{bus: string, items: string[]}>, unplaced: string[] }}
 */
export const packItems = ({ items, buses, seed = 20250101, iterations }) => {
  // ---- canonical order: result depends only on the data, never on input order
  const itemList = [...items].sort(
    (a, b) => b.size - a.size || a.group - b.group || compareKeys(a.key, b.key)
  );
  const busList = [...buses].sort((a, b) => b.cap - a.cap || compareKeys(a.key, b.key));

  const n = itemList.length;
  const m = busList.length;
  if (n === 0) return { placements: [], unplaced: [] };

  const size = itemList.map((i) => i.size);
  const group = itemList.map((i) => i.group);
  const cap = busList.map((b) => b.cap);

  const itemBus = new Int32Array(n).fill(-1);
  const busGroup = new Int32Array(m).fill(-1);
  const busLoad = new Float64Array(m);
  const busCount = new Int32Array(m);

  // running totals for the cost
  let unplacedStudents = size.reduce((s, x) => s + x, 0);
  let busesUsed = 0;
  let seatsUsed = 0;
  let loadSquares = 0;

  const trueCost = () =>
    unplacedStudents * UNPLACED_WEIGHT +
    busesUsed * BUS_WEIGHT +
    seatsUsed -
    loadSquares * FILL_WEIGHT;

  const searchCost = (unplacedWeight) =>
    unplacedStudents * unplacedWeight +
    busesUsed * SEARCH_BUS_WEIGHT +
    seatsUsed * SEARCH_SEAT_WEIGHT -
    loadSquares * SEARCH_FILL_WEIGHT;

  const canPlace = (i, b) =>
    (busGroup[b] === -1 || busGroup[b] === group[i]) && busLoad[b] + size[i] <= cap[b];

  const detach = (i) => {
    const b = itemBus[i];
    if (b < 0) return;
    loadSquares -= busLoad[b] * busLoad[b];
    busLoad[b] -= size[i];
    busCount[b] -= 1;
    if (busCount[b] === 0) {
      busGroup[b] = -1;
      busesUsed -= 1;
      seatsUsed -= cap[b];
      busLoad[b] = 0;
    } else {
      loadSquares += busLoad[b] * busLoad[b];
    }
    itemBus[i] = -1;
    unplacedStudents += size[i];
  };

  const attach = (i, b) => {
    if (b < 0) return;
    if (busCount[b] === 0) {
      busesUsed += 1;
      seatsUsed += cap[b];
      busGroup[b] = group[i];
    } else {
      loadSquares -= busLoad[b] * busLoad[b];
    }
    busLoad[b] += size[i];
    busCount[b] += 1;
    loadSquares += busLoad[b] * busLoad[b];
    itemBus[i] = b;
    unplacedStudents -= size[i];
  };

  // ---- 1. greedy best-fit plan (largest groups first)
  const groupIds = [...new Set(group)];
  const groupTotal = new Map(groupIds.map((g) => [g, 0]));
  itemList.forEach((it) => groupTotal.set(it.group, groupTotal.get(it.group) + it.size));
  groupIds.sort((a, b) => groupTotal.get(b) - groupTotal.get(a) || a - b);

  for (const g of groupIds) {
    for (let i = 0; i < n; i++) {
      if (group[i] !== g) continue;
      let best = -1;
      let bestSpace = Infinity;
      // reuse a bus this group already has (tightest fit)
      for (let b = 0; b < m; b++) {
        if (busGroup[b] !== g || !canPlace(i, b)) continue;
        const space = cap[b] - busLoad[b] - size[i];
        if (space < bestSpace) {
          bestSpace = space;
          best = b;
        }
      }
      // otherwise open the smallest free bus that fits
      if (best < 0) {
        for (let b = m - 1; b >= 0; b--) {
          if (busCount[b] === 0 && cap[b] >= size[i]) {
            best = b;
            break;
          }
        }
      }
      if (best >= 0) attach(i, best);
    }
  }

  let bestCost = trueCost();
  let bestItemBus = Int32Array.from(itemBus);

  // ---- 2. simulated annealing
  const total = iterations ?? Math.min(200_000, 4_000 + n * m * 60);
  const log = [];

  const move = (i, b) => {
    log.push([i, itemBus[i]]);
    detach(i);
    attach(i, b);
  };
  const rollback = () => {
    for (let k = log.length - 1; k >= 0; k--) {
      const [i, prev] = log[k];
      detach(i);
      attach(i, prev);
    }
  };

  const itemsOnBus = (b) => {
    const list = [];
    for (let i = 0; i < n; i++) if (itemBus[i] === b) list.push(i);
    return list;
  };

  // Several fixed-seed restarts from the greedy plan; keep the best result seen.
  // (Single runs can stall in a local optimum; the seeds are fixed so results repeat.)
  const startState = Int32Array.from(itemBus);
  const restore = (state) => {
    for (let i = 0; i < n; i++) detach(i);
    for (let i = 0; i < n; i++) attach(i, state[i]);
  };

  for (let run = 0; run < RESTARTS; run++) {
    const random = createRandom(seed + run * 7919);
    restore(startState);

    for (let step = 0; step < total; step++) {
      const progress = step / total;
      const temp = START_TEMP * Math.pow(END_TEMP / START_TEMP, progress);
      const unplacedWeight =
        START_UNPLACED_WEIGHT * Math.pow(END_UNPLACED_WEIGHT / START_UNPLACED_WEIGHT, progress);
      const before = searchCost(unplacedWeight);
      log.length = 0;
      const kind = random();
      let valid = false;

      if (kind < 0.35) {
        // relocate one item (placed or not) to another bus
        const i = Math.floor(random() * n);
        const b = Math.floor(random() * m);
        if (b !== itemBus[i] && canPlace(i, b)) {
          move(i, b);
          valid = true;
        }
      } else if (kind < 0.55) {
        // swap two items between buses (an unplaced item can take a bus slot)
        const i = Math.floor(random() * n);
        const j = Math.floor(random() * n);
        const bi = itemBus[i];
        const bj = itemBus[j];
        if (i !== j && bi !== bj) {
          move(i, -1);
          move(j, -1);
          if (bj >= 0 && canPlace(i, bj)) move(i, bj);
          if (bi >= 0 && canPlace(j, bi)) move(j, bi);
          valid = true;
        }
      } else if (kind < 0.65) {
        // exchange the loads of two buses (lets a load move to a better-sized bus)
        const b = Math.floor(random() * m);
        const c = Math.floor(random() * m);
        if (b !== c && busCount[b] + busCount[c] > 0 && busLoad[b] <= cap[c] && busLoad[c] <= cap[b]) {
          const onB = itemsOnBus(b);
          const onC = itemsOnBus(c);
          onB.forEach((i) => move(i, -1));
          onC.forEach((i) => move(i, -1));
          onB.forEach((i) => move(i, c));
          onC.forEach((i) => move(i, b));
          valid = true;
        }
      } else {
        // hand a bus to another group: repack its load inside its own group,
        // then fill it with stands that currently have no bus
        const b = Math.floor(random() * m);
        const from = busGroup[b];
        const onB = itemsOnBus(b);
        onB.forEach((i) => move(i, -1));
        for (const i of onB) {
          let best = -1;
          let bestSpace = Infinity;
          for (let c = 0; c < m; c++) {
            if (c === b || busGroup[c] !== from || !canPlace(i, c)) continue;
            const space = cap[c] - busLoad[c] - size[i];
            if (space < bestSpace) {
              bestSpace = space;
              best = c;
            }
          }
          if (best >= 0) move(i, best);
        }
        // pick the target group from a random unplaced stand
        let pick = -1;
        const start = Math.floor(random() * n);
        for (let k = 0; k < n && pick < 0; k++) {
          const i = (start + k) % n;
          if (itemBus[i] < 0 && group[i] !== from) pick = i;
        }
        if (pick >= 0 && busCount[b] === 0) {
          const g = group[pick];
          for (let i = 0; i < n; i++) {
            if (itemBus[i] < 0 && group[i] === g && canPlace(i, b)) move(i, b);
          }
        }
        valid = log.length > 0;
      }

      if (!valid) continue;

      const delta = searchCost(unplacedWeight) - before;
      if (delta <= 0 || random() < Math.exp(-delta / temp)) {
        const now = trueCost();
        if (now < bestCost - 1e-9) {
          bestCost = now;
          bestItemBus = Int32Array.from(itemBus);
        }
      } else {
        rollback();
      }
    }
  }

  // ---- 3. build the result from the best state seen
  const byBus = new Map();
  const unplaced = [];
  bestItemBus.forEach((b, i) => {
    if (b < 0) {
      unplaced.push(itemList[i].key);
    } else {
      if (!byBus.has(b)) byBus.set(b, []);
      byBus.get(b).push(itemList[i].key);
    }
  });

  const placements = [...byBus.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([b, keys]) => ({ bus: busList[b].key, items: keys }));

  return { placements, unplaced };
};
