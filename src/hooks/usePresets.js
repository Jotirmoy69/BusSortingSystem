import { useSyncExternalStore } from "react";
import { getShiftLabel } from "../utils/mergeShifts";

const STORAGE_KEY = "bus-assignment-presets-v1";
const EVENT = "bus-assignment-presets-change";

// One shared list, so every panel and the display picker stay in step.
let cachedRaw;
let cachedPresets = [];

const read = () => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed = JSON.parse(raw);
      cachedPresets = Array.isArray(parsed) ? parsed : [];
    } catch {
      cachedPresets = [];
    }
  }
  return cachedPresets;
};

const subscribe = (onChange) => {
  window.addEventListener("storage", onChange);
  window.addEventListener(EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(EVENT, onChange);
  };
};

const write = (change) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(change(read())));
    window.dispatchEvent(new Event(EVENT));
    return true;
  } catch (err) {
    console.error("Could not save presets:", err);
    return false;
  }
};

const copy = (value) => JSON.parse(JSON.stringify(value));

const makeId = () =>
  globalThis.crypto?.randomUUID?.() ?? `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const nextDefaultName = (presets, shift) => {
  const taken = new Set(presets.map((p) => p.name));
  const base = `${getShiftLabel(shift)} ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
  let name = base;
  for (let n = 2; taken.has(name); n += 1) name = `${base} (${n})`;
  return name;
};

const savePreset = ({ shift, assignments, counts }) =>
  write((prev) => [
    ...prev,
    {
      id: makeId(),
      name: nextDefaultName(prev, shift),
      shift,
      reserve: false,
      savedAt: new Date().toISOString(),
      assignments: copy(assignments),
      ...(counts && { counts: copy(counts) }),
    },
  ]);

const renamePreset = (id, name) => {
  const trimmed = String(name || "").trim();
  if (!trimmed) return;
  write((prev) => prev.map((p) => (p.id === id ? { ...p, name: trimmed } : p)));
};

const setReserve = (id, reserve) =>
  write((prev) => prev.map((p) => (p.id === id ? { ...p, reserve } : p)));

const deletePreset = (id) => write((prev) => prev.filter((p) => p.id !== id));

const restorePreset = (preset, index) =>
  write((prev) => {
    if (prev.some((p) => p.id === preset.id)) return prev;
    const next = [...prev];
    next.splice(Math.min(index, next.length), 0, preset);
    return next;
  });

/**
 * Saved bus assignments ("presets"), kept on this computer between sessions.
 * Each preset belongs to one shift ("morning" | "day" | "college") or a merged
 * pair such as "day+college".
 * `reserve` = hold this preset's buses back when auto-assigning other shifts.
 */
export default function usePresets() {
  const presets = useSyncExternalStore(subscribe, read);
  return { presets, savePreset, renamePreset, setReserve, deletePreset, restorePreset };
}
