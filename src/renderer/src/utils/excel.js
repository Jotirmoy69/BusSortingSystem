import * as XLSX from "xlsx";

/** Read the first sheet of an uploaded .xlsx file as an array of rows (header row included). */
export async function readFirstSheetRows(file) {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json(sheet, { header: 1 });
}

const isBlank = (value) => value === undefined || value === null || String(value).trim() === "";
const isCount = (value) => !isBlank(value) && Number.isInteger(Number(value)) && Number(value) >= 0;
const isName = (value) => !isBlank(value) && !Number.isFinite(Number(value));

/**
 * Group sheet rows into routes.
 * Columns: stand, boys, [girls,] route. Rows with missing values are skipped.
 * Throws if a filled row does not fit these columns (usually the wrong file).
 */
export function rowsToRoutes(rows, { hasGirls }) {
  const routeMap = {};

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const standName = row[0];
    const boysCount = row[1];
    const girlsCount = hasGirls ? row[2] : undefined;
    const routeName = hasGirls ? row[3] : row[2];

    if (isBlank(routeName) || isBlank(standName) || isBlank(boysCount)) continue;
    if (hasGirls && isBlank(girlsCount)) continue;

    if (!isName(standName) || !isName(routeName) || !isCount(boysCount) || (hasGirls && !isCount(girlsCount))) {
      const columns = hasGirls ? "stand, boys, girls, route" : "stand, students, route";
      throw new Error(`Row ${i + 1} does not match the columns ${columns}. Check that you picked the right file.`);
    }

    if (!routeMap[routeName]) {
      routeMap[routeName] = {
        name: routeName,
        stands: [],
        totalBoys: 0,
        ...(hasGirls && { totalGirls: 0 }),
      };
    }

    const route = routeMap[routeName];
    const boys = Number(boysCount);
    route.totalBoys += boys;

    if (hasGirls) {
      const girls = Number(girlsCount);
      route.stands.push({ name: standName, boys, girls });
      route.totalGirls += girls;
    } else {
      route.stands.push({ name: standName, boys });
    }
  }

  const routes = Object.values(routeMap);
  if (!routes.length) throw new Error("No stands found in that file. Check that you picked the right one.");
  return routes;
}

const dataRows = (rows) => rows.slice(1).filter((row) => row && !isBlank(row[0]) && !isBlank(row[1]));

/** Columns: stop, route. Geography only. */
export function rowsToGeography(rows) {
  const list = dataRows(rows).map((row) => {
    const [stop, route] = row;
    if (!isName(stop) || !isName(route) || !isBlank(row[2])) {
      throw new Error("That file does not have the columns stop, route. Check that you picked the right file.");
    }
    return { stop: String(stop).trim(), route: String(route).trim() };
  });
  if (!list.length) throw new Error("No stops found in that file. Check that you picked the right one.");
  return list;
}

/**
 * One shift's sheet, in either format: "stop, boys, girls" sets counts on
 * existing stops; "stand, boys, [girls,] route" also creates routes and stops.
 */
export function rowsToShiftSheet(rows, { hasGirls }) {
  const filled = dataRows(rows);
  const isCounts = filled.length > 0 && filled.every((row) => isCount(row[2]) && isBlank(row[3]));
  if (!isCounts) return { kind: "routes", routes: rowsToRoutes(rows, { hasGirls }) };
  return {
    kind: "counts",
    rows: filled.map((row, i) => {
      if (!isName(row[0]) || !isCount(row[1])) {
        throw new Error(`Row ${i + 2} does not match the columns stop, boys, girls.`);
      }
      return { stop: String(row[0]).trim(), boys: Number(row[1]), girls: Number(row[2]) };
    }),
  };
}

/** Columns: bus number, capacity. */
export function rowsToBuses(rows) {
  const buses = [];

  for (let i = 1; i < rows.length; i++) {
    const [number, capacity] = rows[i];
    if (isBlank(number) || isBlank(capacity)) continue;
    if (!/\d/.test(String(number)) || !isCount(capacity)) {
      throw new Error(`Row ${i + 1} does not match the columns bus number, seats. Check that you picked the right file.`);
    }
    buses.push({ number: String(number), capacity: Number(capacity), isActive: true });
  }

  if (!buses.length) throw new Error("No buses found in that file. Check that you picked the right one.");
  return buses;
}
