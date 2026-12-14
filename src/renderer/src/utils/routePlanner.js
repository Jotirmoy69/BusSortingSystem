/**
 * Route planner.
 *
 * A "group" is one route (or one route and gender): its stops in route order,
 * each with a number of students. A bus serves only one group.
 *
 * Priorities, in order:
 *   1. students left without a bus,
 *   2. crowding: students above the seats, squared per bus, so it is shared out,
 *   3. buses used, then seats used,
 *   4. neat routes: each bus takes consecutive stops, boys and girls change
 *      buses at the same stops, and buses of a route are equally full.
 *
 * Two levels:
 *   - `splitRoute` is exact (dynamic programming): for a given set of buses it
 *     finds the best way to cut a route into consecutive runs of stops.
 *   - `planRoutes` decides which buses each group gets. That is a bin packing
 *     problem, so it uses a seeded local search. Same data, same answer.
 *
 * The contiguous-segment and gender grouping ideas come from
 * raiyanruhan/schoolbusmanagement.
 */

const UNSEATED = 1e9;
const CROWD = 1e5;
const BUS = 1e4;
const SEAT = 10;
const SCATTERED = 500; // a group that cannot be served in route order
const OFF_CUT = 3; // boys and girls changing buses at different stops

const ITERATIONS_PER_BUS = 3000;
const MAX_STEPS = 20000; // more was no better up to 115 buses
const RESTARTS = 4;

// mulberry32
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

/**
 * The most a bus may carry. The shift's overload applies to the largest bus;
 * smaller buses get the same share of their seats, never more.
 */
export const busLimit = (capacity, overload, largest) =>
  capacity + Math.floor((overload * capacity) / largest);

const loadCost = (load, cap, fill) => {
  const over = Math.max(0, load - cap);
  return CROWD * ((over * over) / cap) + (load - cap * fill) ** 2 / cap;
};

/**
 * Best way to serve one group, in route order, with the given buses.
 *
 * @param {number[]} sizes   students per stop, in route order
 * @param {Array<{cap: number, limit: number, count: number}>} types  buses given
 * @param {Set<number>} [cuts]  stop positions where a new bus should start
 * @returns {{cost: number, unseated: number, runs: Array<{type: number, stops: number[]}>}}
 */
export const splitRoute = (sizes, types, cuts) => {
  const n = sizes.length;
  const total = sizes.reduce((s, x) => s + x, 0);
  const seats = types.reduce((s, t) => s + t.cap * t.count, 0);
  const fill = seats ? total / seats : 0;

  // a state is how many buses of each type are used, in mixed radix
  const stride = [];
  let states = 1;
  for (const t of types) {
    stride.push(states);
    states *= t.count + 1;
  }

  const best = new Float64Array((n + 1) * states).fill(Infinity);
  const from = new Array((n + 1) * states);
  best[0] = 0;

  const relax = (at, cost, previous, type) => {
    if (cost < best[at]) {
      best[at] = cost;
      from[at] = [previous, type];
    }
  };

  for (let i = 0; i < n; i++) {
    for (let used = 0; used < states; used++) {
      const at = i * states + used;
      const cost = best[at];
      if (cost === Infinity) continue;

      // leave this stop out
      relax((i + 1) * states + used, cost + UNSEATED * sizes[i], at, -1);

      const offCut = cuts && i > 0 && !cuts.has(i) ? OFF_CUT : 0;
      for (let t = 0; t < types.length; t++) {
        if (Math.floor(used / stride[t]) % (types[t].count + 1) === types[t].count) continue;
        const { cap, limit } = types[t];
        let load = 0;
        for (let j = i; j < n; j++) {
          load += sizes[j];
          if (load > limit) break;
          relax(
            (j + 1) * states + used + stride[t],
            cost + offCut + BUS + SEAT * cap + loadCost(load, cap, fill),
            at,
            t
          );
        }
      }
    }
  }

  let end = n * states;
  for (let used = 1; used < states; used++) {
    if (best[n * states + used] < best[end]) end = n * states + used;
  }

  const runs = [];
  let unseated = 0;
  for (let at = end; at >= states; ) {
    const [previous, type] = from[at];
    const first = Math.floor(previous / states);
    const last = Math.floor(at / states);
    if (type < 0) unseated += sizes[first];
    else runs.push({ type, stops: Array.from({ length: last - first }, (_, k) => first + k) });
    at = previous;
  }

  return { cost: best[end], unseated, runs: runs.reverse() };
};

/**
 * Same buses, but a bus may take any stops of the group. Each bus in turn
 * (biggest first) takes the subset that fills it most (subset-sum).
 */
const packAnyOrder = (sizes, types) => {
  const left = new Set(sizes.map((_, i) => i));
  const runs = [];
  let cost = SCATTERED;

  const fleet = types
    .flatMap((t, type) => Array.from({ length: t.count }, () => ({ ...t, type })))
    .sort((a, b) => b.limit - a.limit);

  for (const bus of fleet) {
    const reach = new Array(bus.limit + 1);
    reach[0] = [];
    for (const i of left) {
      for (let load = bus.limit; load >= sizes[i]; load--) {
        if (!reach[load] && reach[load - sizes[i]]) reach[load] = [...reach[load - sizes[i]], i];
      }
    }
    let load = bus.limit;
    while (!reach[load]) load--;
    if (load === 0) continue;
    reach[load].forEach((i) => left.delete(i));
    runs.push({ type: bus.type, stops: reach[load] });
    cost += BUS + SEAT * bus.cap + loadCost(load, bus.cap, 0);
  }

  const unseated = [...left].reduce((s, i) => s + sizes[i], 0);
  return { cost: cost + UNSEATED * unseated, unseated, runs };
};

/**
 * @param {Object} options
 * @param {Array<{sizes: number[], pair?: number}>} options.groups  `pair` is the
 *   index of the group (boys) whose bus changes this one (girls) should follow
 * @param {Array<{key: string, cap: number}>} options.buses
 * @param {number} [options.overload]
 * @param {(busKey: string, group: number) => boolean} [options.canServe]  false
 *   when a bus may not take that group (it is busy then)
 * @param {number} [options.seed]
 * @returns {{ runs: Array<{bus: string, group: number, stops: number[]}> }}
 */
export const planRoutes = ({ groups, buses, overload = 0, seed = 20250101, canServe }) => {
  if (!groups.length || !buses.length) return { runs: [] };

  const largest = Math.max(...buses.map((b) => b.cap));
  const capacities = [...new Set(buses.map((b) => b.cap))].sort((a, b) => b - a);
  const typeOf = buses.map((b) => capacities.indexOf(b.cap));
  const limits = capacities.map((cap) => busLimit(cap, overload, largest));
  const smallest = Math.min(...limits);

  const totals = groups.map((g) => g.sizes.reduce((s, x) => s + x, 0));
  // more buses than this can never help a group
  const maxBuses = groups.map((g, i) => Math.min(g.sizes.length, Math.ceil(totals[i] / smallest) + 1));

  const memo = new Map();
  const solve = (g, counts, cuts) => {
    const key = `${g}|${counts.join(",")}|${cuts ? [...cuts].join(",") : ""}`;
    let result = memo.get(key);
    if (result) return result;

    const types = capacities.map((cap, t) => ({ cap, limit: limits[t], count: counts[t] }));
    result = splitRoute(groups[g].sizes, types, cuts);
    if (result.unseated > 0) {
      const scattered = packAnyOrder(groups[g].sizes, types);
      if (scattered.unseated < result.unseated) result = scattered;
    }
    memo.set(key, result);
    return result;
  };

  const counts = groups.map(() => capacities.map(() => 0));
  const size = groups.map(() => 0);
  const owner = new Array(buses.length).fill(-1);
  const cost = groups.map((_, g) => solve(g, counts[g]).cost);

  const give = (bus, g) => {
    const old = owner[bus];
    if (old >= 0) {
      counts[old][typeOf[bus]] -= 1;
      size[old] -= 1;
    }
    owner[bus] = g;
    if (g >= 0) {
      counts[g][typeOf[bus]] += 1;
      size[g] += 1;
    }
  };

  // Apply new owners; keep them only if `accept(change in cost)` says so.
  const attempt = (changes, accept) => {
    if (canServe && changes.some(([bus, g]) => g >= 0 && !canServe(buses[bus].key, g))) return false;
    const undo = changes.map(([bus]) => [bus, owner[bus]]);
    const touched = new Set();
    for (const [bus, g] of changes) {
      if (owner[bus] >= 0) touched.add(owner[bus]);
      if (g >= 0) touched.add(g);
      give(bus, g);
    }
    let delta = 0;
    const next = [];
    let allowed = true;
    for (const g of touched) {
      if (size[g] > maxBuses[g]) {
        allowed = false;
        break;
      }
      const c = solve(g, counts[g]).cost;
      next.push([g, c]);
      delta += c - cost[g];
    }
    if (allowed && accept(delta)) {
      next.forEach(([g, c]) => (cost[g] = c));
      return true;
    }
    undo.reverse().forEach(([bus, g]) => give(bus, g));
    return false;
  };

  const improves = (delta) => delta < -1e-6;

  // try every single move and every swap until none helps
  const descend = () => {
    let again = true;
    while (again) {
      again = false;
      for (let b = 0; b < buses.length; b++) {
        for (let g = -1; g < groups.length; g++) {
          if (g !== owner[b] && attempt([[b, g]], improves)) again = true;
        }
        for (let c = b + 1; c < buses.length; c++) {
          if (owner[b] === owner[c] || typeOf[b] === typeOf[c]) continue;
          if (attempt([[b, owner[c]], [c, owner[b]]], improves)) again = true;
        }
      }
    }
  };

  const total = () => cost.reduce((s, x) => s + x, 0);

  descend();
  let bestOwner = [...owner];
  let bestCost = total();

  // Simulated annealing from the best plan so far, to escape local optima.
  const random = createRandom(seed);
  const pick = (n) => Math.floor(random() * n);
  const steps = Math.min(MAX_STEPS, buses.length * ITERATIONS_PER_BUS);

  for (let run = 0; run < RESTARTS; run++) {
    bestOwner.forEach((g, b) => give(b, g));
    groups.forEach((_, g) => (cost[g] = solve(g, counts[g]).cost));
    let current = total();

    for (let step = 0; step < steps; step++) {
      const temperature = 3e5 * Math.pow(100 / 3e5, step / steps);
      const b = pick(buses.length);
      let changes;
      if (random() < 0.5) {
        changes = [[b, pick(groups.length + 1) - 1]];
      } else {
        const c = pick(buses.length);
        // swap two buses, or pass one group's bus on and take another
        changes =
          random() < 0.7
            ? [[b, owner[c]], [c, owner[b]]]
            : [[c, owner[b]], [b, pick(groups.length + 1) - 1]];
      }

      let delta = 0;
      const moved = attempt(changes, (d) => {
        delta = d;
        return d <= 0 || random() < Math.exp(-d / temperature);
      });
      if (!moved) continue;
      current += delta;
      if (current < bestCost - 1e-6) {
        bestCost = current;
        bestOwner = [...owner];
      }
    }
  }

  bestOwner.forEach((g, b) => give(b, g));
  groups.forEach((_, g) => (cost[g] = solve(g, counts[g]).cost));
  descend();

  // Final split per group; girls follow the boys' bus changes where that costs nothing.
  const plans = [];
  groups.forEach((group, g) => {
    let cuts;
    const boys = plans[group.pair];
    if (boys) {
      const names = new Set(boys.runs.map((r) => groups[group.pair].names[r.stops[0]]));
      cuts = new Set(group.names.map((name, i) => (names.has(name) ? i : -1)).filter((i) => i > 0));
    }
    plans[g] = solve(g, counts[g], cuts);
  });

  // hand each run a real bus of its size
  const result = [];
  plans.forEach((plan, g) => {
    const pool = capacities.map((_, t) => buses.filter((bus, b) => owner[b] === g && typeOf[b] === t));
    for (const run of plan.runs) {
      result.push({ bus: pool[run.type].shift().key, group: g, stops: run.stops });
    }
  });

  return { runs: result };
};
