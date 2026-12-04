import * as XLSX from "xlsx";

/** Read the first sheet of an uploaded .xlsx file as an array of rows (header row included). */
export async function readFirstSheetRows(file) {
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  return XLSX.utils.sheet_to_json(sheet, { header: 1 });
}

/**
 * Group sheet rows into routes.
 * Columns: stand, boys, [girls,] route. Rows with missing values are skipped.
 */
export function rowsToRoutes(rows, { hasGirls }) {
  const routeMap = {};

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const standName = row[0];
    const boysCount = row[1];
    const girlsCount = hasGirls ? row[2] : undefined;
    const routeName = hasGirls ? row[3] : row[2];

    if (!routeName || !standName || boysCount === undefined) continue;
    if (hasGirls && girlsCount === undefined) continue;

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

  return Object.values(routeMap);
}

/** Columns: bus number, capacity. */
export function rowsToBuses(rows) {
  const buses = [];

  for (let i = 1; i < rows.length; i++) {
    const [number, capacity] = rows[i];
    if (!number || capacity === undefined) continue;
    buses.push({ number: String(number), capacity: Number(capacity), isActive: true });
  }

  return buses;
}
