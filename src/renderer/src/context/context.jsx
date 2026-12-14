import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { dateKey, readPlans, saveTables, tablesOf } from "../components/timetable/plans";

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [activeBuses, setActiveBuses] = useState([]);
  // Active shifts from the database, in their sort order. A shift's key is String(id).
  const [shifts, setShifts] = useState([]);
  const [routesByShift, setRoutesByShift] = useState({});
  // Classic and Timetable mode share these tables. They belong to one date.
  const [planDate, setPlanDate] = useState(() => dateKey());
  const [assignments, setAssignments] = useState(() => tablesOf(readPlans()[dateKey()]));
  // Merged-shift days, keyed by pair ("2+3"): { assignments, counts }
  const [mergePlans, setMergePlans] = useState({});

  const loadShiftData = useCallback(async () => {
    const res = await window.api.shift.list();
    if (!res.success) throw new Error(res.error);
    const active = res.data.filter((shift) => shift.isActive);
    const routes = await Promise.all(active.map(async (shift) => {
      const result = await window.api.shift.routes(shift.id);
      if (!result.success) throw new Error(result.error);
      return [String(shift.id), result.data];
    }));
    setRoutesByShift(Object.fromEntries(routes));
    setShifts(active);
  }, []);

  const setShiftAssignments = useCallback((key, next) => {
    setAssignments((prev) => ({ ...prev, [key]: typeof next === "function" ? next(prev[key] || []) : next }));
  }, []);

  useEffect(() => {
    saveTables(planDate, assignments);
  }, [planDate, assignments]);

  const showDay = useCallback((date) => {
    setPlanDate(date);
    setAssignments(tablesOf(readPlans()[date]));
  }, []);

  return (
    <AppContext.Provider
      value={{
        activeBuses,
        setActiveBuses,
        shifts,
        routesByShift,
        loadShiftData,
        planDate,
        showDay,
        assignments,
        setAssignments,
        setShiftAssignments,
        mergePlans,
        setMergePlans,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => useContext(AppContext);
