import fs from "fs";
import { createServer } from "vite";
const v = await createServer({ optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true }, appType: "custom", logLevel: "error" });
const { readFirstSheetRows, rowsToRoutes, rowsToBuses, rowsToGeography, rowsToShiftSheet } = await v.ssrLoadModule("/src/renderer/src/utils/excel.js");
const { runSort } = await v.ssrLoadModule("/src/renderer/src/utils/sortEngine.js");
const { busLimit } = await v.ssrLoadModule("/src/renderer/src/utils/routePlanner.js");
const file = (p) => ({ arrayBuffer: async () => { const b = fs.readFileSync("assets/data/" + p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } });
const buses = rowsToBuses(await readFirstSheetRows(file("1--Bus Data.xlsx")));
const shifts = [["morning", "2--Morning Shift Stands Data.xlsx", false, 27, "COMBINED"], ["day", "3--Day Shift Stands Data.xlsx", true, 10, "SEPARATED"], ["college", "4--College Stands Data.xlsx", true, 10, "SEPARATED"]];
let bad = 0;
const fail = (m) => { bad++; console.log("  VIOLATION:", m); };
for (const [type, f, g, overload, genderMode] of shifts) {
  const routes = rowsToRoutes(await readFirstSheetRows(file(f)), { hasGirls: g });
  const r = runSort({ buses, routes, genderMode, overload });
  const seen = new Set(); const routeOfBus = new Map();
  let placedStudents = 0;
  for (const a of r.assignments) {
    if (seen.has(a.id)) fail("bus used twice " + a.id); seen.add(a.id);
    if (a.assigned > busLimit(a.capacity, overload, Math.max(...buses.map((b) => Number(b.capacity))))) fail("overcapacity " + a.id);
    if (a.stands.some((s, i) => i && s.order < a.stands[i - 1].order)) fail("stops out of route order " + a.id);
    if (a.stands.reduce((s, x) => s + x.total, 0) !== a.assigned) fail("assigned mismatch " + a.id);
    if (a.stands.some((s) => s.route !== a.route)) fail("mixed routes " + a.id);
    if (g && a.stands.some((s) => s.gender !== a.gender)) fail("mixed genders " + a.id);
    if (g && a.stands.some((s) => (a.gender === "boys" ? s.girls : s.boys) > 0)) fail("wrong gender students " + a.id);
    placedStudents += a.assigned;
  }
  const expected = routes.reduce((s, x) => s + x.stands.reduce((t, st) => t + st.boys + (g ? st.girls : 0), 0), 0);
  const left = r.unassigned.reduce((s, u) => s + u.students, 0);
  if (placedStudents + left !== expected) fail(`students lost: placed ${placedStudents} + left ${left} != ${expected}`);
  // one route per bus, and stands from the same source never double-placed
  console.log(type, "valid:", bad === 0, "| placed", placedStudents, "left out", left, "| buses", r.assignments.length, "| min possible buses", r.stats.minBusesNeeded);
}
// Combined and AUTO on real data: nobody is lost.
for (const genderMode of ["COMBINED", "AUTO"]) {
  const routes = rowsToRoutes(await readFirstSheetRows(file("3--Day Shift Stands Data.xlsx")), { hasGirls: true });
  const r = runSort({ buses, routes, genderMode, overload: 10 });
  const expected = routes.reduce((s, x) => s + x.totalBoys + x.totalGirls, 0);
  const got = r.assignments.reduce((s, a) => s + a.assigned, 0) + r.unassigned.reduce((s, u) => s + u.students, 0);
  if (got !== expected) fail(`${genderMode}: students lost ${got} != ${expected}`);
  if (genderMode === "COMBINED" && r.assignments.some((a) => a.gender)) fail("combined buses carry a gender label");
  console.log(genderMode, "| placed+left", got, "| buses", r.assignments.length);
}

// Sheet formats.
const sheet = (rows, hasGirls) => rowsToShiftSheet([["header"], ...rows], { hasGirls });
if (sheet([["A", 1, 2]], true).kind !== "counts") fail("stop, boys, girls not read as counts");
if (sheet([["A", 3, "R"]], false).kind !== "routes") fail("stand, students, route not read as routes");
if (sheet([["A", 1, 2, "R"]], true).kind !== "routes") fail("stand, boys, girls, route not read as routes");
if (rowsToGeography([["header"], ["A", "R"]]).length !== 1) fail("stop, route not read");
for (const bad2 of [() => rowsToGeography([["h"], ["A", 1, "R"]]), () => sheet([["A", "x", "y"]], true)]) {
  try { bad2(); fail("a wrong sheet was accepted"); } catch { /* expected */ }
}

// does a lot more search help?
console.log("--- search effort test");
for (const [type, f, g, overload, genderMode] of shifts) {
  const routes = rowsToRoutes(await readFirstSheetRows(file(f)), { hasGirls: g });
  for (const mult of [1, 10]) {
    const t = Date.now();
    const base = runSort({ buses, routes, genderMode, overload });
    console.log(type, "x" + mult, base.stats.totalBuses, "buses,", base.stats.totalStudents - base.stats.totalAssigned, "left", Date.now() - t, "ms");
    break;
  }
}
console.log(bad ? "FAILED " + bad : "ALL VALID");
await v.close();
