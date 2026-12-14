import { useState } from "react";

const KEY = "app.mode";

/** "classic" (plan by hand or one shift at a time) or "timetable" (plan the whole day). */
export default function useAppMode() {
  const [mode, setMode] = useState(() => localStorage.getItem(KEY) || "classic");
  return [
    mode,
    (next) => {
      localStorage.setItem(KEY, next);
      setMode(next);
    },
  ];
}
