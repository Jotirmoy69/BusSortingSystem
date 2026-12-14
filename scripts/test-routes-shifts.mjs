// Drives the built app in a throwaway profile: `npm run build && node scripts/test-routes-shifts.mjs`
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import assert from "node:assert/strict";

const electron = createRequire(import.meta.url)("electron");
const profile = mkdtempSync(join(tmpdir(), "bus-test-"));
const port = 9400 + (process.pid % 500);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function launch() {
  const app = spawn(electron, [".", `--user-data-dir=${profile}`, `--remote-debugging-port=${port}`], { stdio: "ignore" });
  let page;
  for (let i = 0; i < 60 && !page; i++) {
    await sleep(500);
    const list = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).catch(() => []);
    page = list.find((target) => target.type === "page");
  }
  assert(page, "the app did not open a window");
  const socket = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((done) => socket.addEventListener("open", done, { once: true }));
  let next = 0;
  const waiting = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    waiting.get(message.id)?.(message);
  });
  const send = (method, params = {}) =>
    new Promise((done) => {
      waiting.set(++next, done);
      socket.send(JSON.stringify({ id: next, method, params }));
    });
  const run = async (body) => {
    const { result } = await send("Runtime.evaluate", {
      expression: `(async () => { const api = window.api; ${body} })()`,
      awaitPromise: true,
      returnByValue: true,
    });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception.description);
    return result.result.value;
  };
  for (let i = 0; i < 40 && !(await run("return !!window.api").catch(() => false)); i++) await sleep(250);
  const close = async () => {
    const exited = new Promise((done) => app.once("exit", done));
    send("Runtime.evaluate", { expression: "window.close()" });
    await exited;
    socket.close();
  };
  return { run, close };
}

const step = (name) => console.log("ok -", name);
let app = await launch();
try {
  // seed
  let shifts = await app.run("return (await api.shift.list()).data");
  assert.deepEqual(
    shifts.map((s) => [s.name, s.defaultOverload, s.countsByGender, s.genderMode]),
    [["Morning", 27, false, "COMBINED"], ["Day", 10, true, "SEPARATED"], ["College", 10, true, "SEPARATED"]],
  );
  step("three seeded shifts");

  // create + edit
  const route = { name: "North", nameBn: null, color: "blue", isActive: true, notes: null, inboundMinutes: 20, outboundMinutes: 25 };
  const a = await app.run(`return api.route.create(${JSON.stringify(route)})`);
  const b = await app.run(`return api.route.create(${JSON.stringify({ ...route, name: "South" })})`);
  assert(a.success && b.success);
  assert.equal((await app.run(`return api.route.create(${JSON.stringify({ ...route, name: "north" })})`)).success, false);
  assert((await app.run(`return api.route.update(${a.id}, ${JSON.stringify({ ...route, notes: "main road" })})`)).success);
  const stop = (name) => JSON.stringify({ name, nameBn: null, isActive: true });
  const ids = [];
  for (const name of ["WAPDA", "Market", "Gate"]) {
    ids.push((await app.run(`return api.stop.create(${a.id}, ${stop(name)})`)).id);
  }
  assert.equal((await app.run(`return api.stop.create(${a.id}, ${stop("wapda")})`)).success, false);
  const twin = (await app.run(`return api.stop.create(${b.id}, ${stop("Gate")})`)).id;
  assert((await app.run(`return api.stop.update(${ids[1]}, ${stop("Bazar Market")})`)).success);
  step("create and edit, duplicate names refused");

  // reorder
  const order = [ids[2], ids[0], ids[1]];
  assert((await app.run(`return api.stop.reorder(${a.id}, ${JSON.stringify(order)})`)).success);
  assert.equal((await app.run(`return api.stop.reorder(${a.id}, ${JSON.stringify([ids[0], ids[0], ids[1]])})`)).success, false);
  let north = (await app.run(`return api.route.get(${a.id})`)).data;
  assert.deepEqual(north.stops.map((s) => s.name), ["Gate", "WAPDA", "Bazar Market"]);
  step("reorder, bad reorder refused");

  // new shift, counts, route shape
  const evening = {
    ...shifts[1], id: undefined, name: "Evening", sortOrder: 4, genderMode: "AUTO", defaultOverload: 5,
    schoolEndTime: "18:30",
  };
  delete evening.id;
  const created = await app.run(`return api.shift.create(${JSON.stringify(evening)})`);
  assert(created.success, created.error);
  assert.equal((await app.run(`return api.shift.create(${JSON.stringify({ ...evening, name: "X", countsByGender: false })})`)).success, false);
  const config = (stopId, boys, girls, isActive = true) =>
    app.run(`return api.shift.upsertStopConfig(${JSON.stringify({ stopId, shiftId: created.id, isActive, boys, girls })})`);
  await config(ids[0], 8, 7);
  await config(ids[1], 1, 1);
  await config(ids[1], 4, 3);
  await config(ids[2], 9, 9, false);
  let shape = (await app.run(`return api.shift.routes(${created.id})`)).data;
  assert.deepEqual(shape, [{
    name: "North", totalBoys: 12, totalGirls: 10,
    stands: [{ name: "WAPDA", boys: 8, girls: 7 }, { name: "Bazar Market", boys: 4, girls: 3 }],
  }]);
  step("new shift, upsert counts, current route shape");

  // counts import: not found, ambiguous, rejected file changes nothing
  const counts = await app.run(`return api.shift.importCounts(${created.id}, [
    {stop:"wapda",boys:2,girls:2},{stop:"Gate",boys:1,girls:1},{stop:"Nowhere",boys:1,girls:1}])`);
  assert.deepEqual([counts.updated, counts.notFound, counts.ambiguous], [1, ["Nowhere"], ["Gate"]]);
  const before = await app.run(`return [await api.route.list(), await api.shift.stopConfigs(${created.id})]`);
  for (const bad of [
    `api.shift.importCounts(${created.id}, [{stop:"WAPDA",boys:50,girls:0},{stop:"WAPDA",boys:1,girls:0}])`,
    `api.shift.importRoutes(${created.id}, [{name:"Brand New",totalBoys:2,stands:[{name:"Q",boys:1},{name:"q",boys:1}]}])`,
    `api.route.import([{stop:"Z",route:"Zed"},{stop:"",route:"Zed"}])`,
  ]) {
    assert.equal((await app.run(`return ${bad}`)).success, false, bad);
  }
  assert.deepEqual(await app.run(`return [await api.route.list(), await api.shift.stopConfigs(${created.id})]`), before);
  step("rejected imports change nothing; missing and ambiguous stops reported");

  // old-format import replaces one shift only and keeps names as written
  const file = [{ name: "north", totalBoys: 5, totalGirls: 5, stands: [{ name: "New PTI mor", boys: 5, girls: 5 }] }];
  assert((await app.run(`return api.shift.importRoutes(2, ${JSON.stringify(file)})`)).success);
  assert.equal((await app.run("return (await api.shift.routes(2)).data"))[0].stands[0].name, "New PTI mor");
  assert.equal((await app.run(`return (await api.shift.stopConfigs(${created.id})).data`)).length, 3);
  assert.equal((await app.run("return (await api.route.list()).data")).length, 2);
  const geo = await app.run(`return api.route.import([{stop:"Gate",route:"South"},{stop:"Pier",route:"East"}])`);
  assert.deepEqual([geo.routesCreated, geo.stopsCreated, geo.stopsSkipped], [1, 1, 1]);
  step("old-format and geography imports");

  // inactive route leaves the shape
  await app.run(`return api.route.update(${a.id}, ${JSON.stringify({ ...route, isActive: false })})`);
  assert.deepEqual((await app.run(`return (await api.shift.routes(${created.id})).data`)), []);
  await app.run(`return api.route.update(${a.id}, ${JSON.stringify(route)})`);
  step("inactive routes are not served");

  // cascade
  const configs = async () => (await app.run(`return (await api.shift.stopConfigs(${created.id})).data`)).map((c) => c.stopId);
  await app.run(`return api.stop.remove(${ids[0]})`);
  assert(!(await configs()).includes(ids[0]));
  await app.run(`return api.route.remove(${a.id})`);
  assert.deepEqual(await configs(), []);
  await app.run(`return api.shift.upsertStopConfig({stopId:${twin},shiftId:${created.id},isActive:true,boys:6,girls:6})`);
  await app.run("return api.shift.remove(1)");
  step("deleting a stop or route removes its counts");

  // persistence
  const snapshot = `return [await api.shift.list(), await api.route.list(), await api.shift.routes(${created.id})]`;
  const saved = await app.run(snapshot);
  await app.close();
  app = await launch();
  assert.deepEqual(await app.run(snapshot), saved);
  assert(!saved[0].data.some((s) => s.name === "Morning"), "a deleted shift came back");
  step("data persists after relaunch; deleted shift stays deleted");

  await app.run(`return api.shift.remove(${created.id})`);
  assert.deepEqual((await app.run(`return (await api.shift.stopConfigs(${created.id}))`)).success, false);
  await app.run("return api.route.clear()");
  assert.deepEqual((await app.run("return (await api.route.list()).data")), []);
  await app.run("return api.data.reset()");
  shifts = await app.run("return (await api.shift.list()).data");
  assert.deepEqual(shifts.map((s) => s.name), ["Morning", "Day", "College"]);
  step("delete shift, delete all, reset");
  console.log("ALL PASSED");
} finally {
  await app.close().catch(() => {});
  await sleep(500);
  rmSync(profile, { recursive: true, force: true });
}
