import { useSyncExternalStore } from "react";

// "classic" or "primer": the look of the assignment table only.
const KEY = "tableStyle";
const EVENT = "table-style-change";

const read = () => (localStorage.getItem(KEY) === "primer" ? "primer" : "classic");

// "storage" keeps the separate display window in step with the home page switch.
const subscribe = (onChange) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
};

const setTableStyle = (style) => {
  localStorage.setItem(KEY, style);
  window.dispatchEvent(new Event(EVENT));
};

export default function useTableStyle() {
  return [useSyncExternalStore(subscribe, read), setTableStyle];
}
