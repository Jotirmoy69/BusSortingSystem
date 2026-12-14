import React, { createContext, useCallback, useContext, useState } from "react";

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [activeBuses, setActiveBuses] = useState([]);
  // Active shifts from the database, in their sort order. A shift's key is String(id).
  const [shifts, setShifts] = useState([]);
  const [routesByShift, setRoutesByShift] = useState({});
  const [assignments, setAssignments] = useState({});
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

  return (
    <AppContext.Provider
      value={{
        activeBuses,
        setActiveBuses,
        shifts,
        routesByShift,
        loadShiftData,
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
