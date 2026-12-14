import { useSyncExternalStore } from "react";

const STORAGE_KEY = "bus-assignment-presets-v1";
const EVENT = "bus-assignment-presets-change";

// One shared list, so every panel and the display picker stay in step.
let cachedRaw;
let cachedPresets = [];

// Presets saved before shifts moved to the database named the three seeded ones.
const LEGACY_KEYS = { morning: "1", day: "2", college: "3" };
const toShiftKey = (shift) => String(shift).split("+").map((part) => LEGACY_KEYS[part] ?? part).join("+");

const read = () => {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    try {
      const parsed = JSON.parse(raw);
      cachedPresets = Array.isArray(parsed)
        ? parsed.map((preset) => ({ ...preset, shift: toShiftKey(preset.shift) }))
        : [];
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

const nextDefaultName = (presets, label) => {
  const taken = new Set(presets.map((p) => p.name));
  const base = `${label} ${new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
  let name = base;
  for (let n = 2; taken.has(name); n += 1) name = `${base} (${n})`;
  return name;
};

const savePreset = ({ shift, label, assignments, counts }) =>
  write((prev) => [
    ...prev,
    {
      id: makeId(),
      name: nextDefaultName(prev, label),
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

/** Saved assignments of a shift go with it when the shift is deleted. */
export const deletePresetsOfShift = (key) =>
  write((prev) => prev.filter((p) => !p.shift.split("+").includes(key)));

const restorePreset = (preset, index) =>
  write((prev) => {
    if (prev.some((p) => p.id === preset.id)) return prev;
    const next = [...prev];
    next.splice(Math.min(index, next.length), 0, preset);
    return next;
  });

/**
 * Saved bus assignments ("presets"), kept on this computer between sessions.
 * Each preset belongs to one shift (its key, such as "2") or a merged pair
 * such as "2+3".
 * `reserve` = hold this preset's buses back when auto-assigning other shifts.
 */
export default function usePresets() {
  const presets = useSyncExternalStore(subscribe, read);
  return { presets, savePreset, renamePreset, setReserve, deletePreset, restorePreset };
}
