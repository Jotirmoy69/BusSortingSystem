/**
 * Plans a whole day: every shift's trip to school and home again, with one fleet.
 *
 * A shift gets one table (the same students travel both ways). A bus can only
 * take a route if it is free for each of the shift's trips still to come: away
 * for the route's round trip, then `turnaround` minutes before it leaves again.
 * When students are left over, buses may make a second trip.
 */
import { runSort } from "./sortEngine";

export const DEFAULT_ROUND_TRIP = 40;
export const DEFAULT_TURNAROUND = 5;

// the app knows a bus by its number; the sorter calls that its id
const busKey = (bus) => String(bus.id ?? bus.number);

/** "07:45" as minutes after midnight, or null. */
export const toMinutes = (time) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time || "");
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};

export const toTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** The two trips of a shift. `deadline` is when buses must be back at school. */
export const shiftTrips = (shift) =>
  [
    {
      direction: "in",
      at: toMinutes(shift.inboundDepartSchool),
      deadline: toMinutes(shift.inboundArriveSchool) ?? toMinutes(shift.schoolStartTime),
    },
    { direction: "home", at: toMinutes(shift.outboundDepartSchool) ?? toMinutes(shift.schoolEndTime), deadline: null },
  ].filter((trip) => trip.at !== null);

const roundTrip = (minutes, route, direction) => {
  const record = minutes[route] || {};
  const own = direction === "in" ? record.inboundMinutes : record.outboundMinutes;
  return own || record.inboundMinutes || record.outboundMinutes || DEFAULT_ROUND_TRIP;
};

const isFree = (bookings, start, end) => (bookings || []).every(([from, to]) => end <= from || start >= to);

// What is still unseated, as routes the sorter can read.
const leftovers = (unassigned) => {
  const routes = new Map();
  for (const item of unassigned) {
    if (!routes.has(item.route)) routes.set(item.route, new Map());
    const stands = routes.get(item.route);
    const stand = stands.get(item.stand) || { name: item.stand, boys: 0, girls: 0 };
    stand[item.gender === "girls" ? "girls" : "boys"] += item.students;
    stands.set(item.stand, stand);
  }
  return [...routes].map(([name, stands]) => ({ name, stands: [...stands.values()] }));
};

/**
 * @param {Object} options
 * @param {Array} options.shifts
 * @param {Object} options.routesByShift  shift id to the sorter's route shape
 * @param {Array} options.buses           active buses
 * @param {Object} options.minutes        route name to {inboundMinutes, outboundMinutes}
 * @param {number} [options.now]          minutes after midnight; earlier trips have left
 * @param {Object} [options.previous]     the plan being redone, to keep finished shifts
 * @param {string[]} [options.broken]     ids of buses out of use today
 */
export const planDay = ({
  shifts,
  routesByShift,
  buses,
  minutes,
  now = 0,
  previous,
  broken = [],
  secondTrips = true,
  turnaround = DEFAULT_TURNAROUND,
}) => {
  const usable = buses.filter((bus) => !broken.includes(busKey(bus)));
  const bookings = new Map();
  const book = (busId, start, end) => bookings.set(busId, [...(bookings.get(busId) || []), [start, end]]);
  const planned = {};

  const order = shifts
    .map((shift) => ({ shift, key: String(shift.id), trips: shiftTrips(shift) }))
    .filter((item) => item.trips.length && (routesByShift[item.key] || []).length)
    .sort((a, b) => a.trips[0].at - b.trips[0].at);

  // Shifts that have fully left keep their table and keep their buses busy.
  for (const { key, trips } of order) {
    const old = previous?.shifts?.[key];
    if (!old || trips.some((trip) => trip.at >= now)) continue;
    planned[key] = old;
    for (const bus of old.assignments) {
      for (const trip of trips) {
        const start = trip.at + (bus.trip === 2 ? bus.after : 0);
        book(String(bus.id), start, start + roundTrip(minutes, bus.route, trip.direction) + turnaround);
      }
    }
  }

  for (const { shift, key, trips } of order) {
    if (planned[key]) continue;
    const ahead = trips.filter((trip) => trip.at >= now);
    if (!ahead.length) continue;

    const options = { genderMode: shift.genderMode, overload: shift.defaultOverload };
    const first = runSort({
      ...options,
      buses: usable,
      routes: routesByShift[key],
      canServe: (bus, route) =>
        ahead.every((trip) =>
          isFree(bookings.get(busKey(bus)), trip.at, trip.at + roundTrip(minutes, route, trip.direction) + turnaround)
        ),
    });

    const assignments = first.assignments;
    let unassigned = first.stats ? first.unassigned : [];
    for (const bus of assignments) {
      for (const trip of ahead) {
        book(String(bus.id), trip.at, trip.at + roundTrip(minutes, bus.route, trip.direction) + turnaround);
      }
    }

    if (secondTrips && unassigned.length && assignments.length) {
      const firstRoute = new Map(assignments.map((bus) => [String(bus.id), bus.route]));
      // minutes after the first departure at which the bus can leave again
      const after = (busId, direction) => roundTrip(minutes, firstRoute.get(busId), direction) + turnaround;
      const second = runSort({
        ...options,
        buses: usable.filter((bus) => firstRoute.has(busKey(bus))),
        routes: leftovers(unassigned),
        canServe: (bus, route) =>
          ahead.every((trip) => {
            const id = busKey(bus);
            const start = trip.at + after(id, trip.direction);
            const back = start + roundTrip(minutes, route, trip.direction);
            // to school: in time for class; home: any time the bus is free
            if (trip.direction === "in" && (trip.deadline === null || back > trip.deadline)) return false;
            return isFree(bookings.get(id), start, back + turnaround);
          }),
      });
      if (second.assignments.length) {
        for (const bus of second.assignments) {
          const gap = Math.max(...ahead.map((trip) => after(String(bus.id), trip.direction)));
          assignments.push({ ...bus, trip: 2, after: gap });
          for (const trip of ahead) {
            const start = trip.at + gap;
            book(String(bus.id), start, start + roundTrip(minutes, bus.route, trip.direction) + turnaround);
          }
        }
        unassigned = second.unassigned;
      }
    }

    planned[key] = {
      name: shift.name,
      assignments,
      unassigned,
      error: first.stats ? null : first.error,
    };
  }

  return { shifts: planned, broken, secondTrips };
};

/** Every departure of the day in time order. */
export const departures = (shifts) =>
  shifts
    .flatMap((shift) =>
      shiftTrips(shift).map((trip) => ({ ...trip, key: String(shift.id), name: shift.name }))
    )
    .sort((a, b) => a.at - b.at);
