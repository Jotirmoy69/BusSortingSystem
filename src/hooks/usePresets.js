import { useCallback, useEffect, useState } from "react";

const STORAGE_KEY = "bus-assignment-presets-v1";

const readStored = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const makeId = () =>
  globalThis.crypto?.randomUUID?.() ?? `preset-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const nextDefaultName = (presets) => {
  const taken = new Set(presets.map((p) => p.name));
  let n = presets.length + 1;
  while (taken.has(`Preset ${n}`)) n += 1;
  return `Preset ${n}`;
};

/**
 * Saved bus assignments ("presets"), kept on this computer between sessions.
 * Each preset belongs to one shift ("morning" | "day" | "college").
 * `reserve` = hold this preset's buses back when assigning other shifts.
 */
export default function usePresets() {
  const [presets, setPresets] = useState(readStored);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
    } catch (err) {
      console.error("Could not save presets:", err);
    }
  }, [presets]);

  const savePreset = useCallback(({ shift, assignments }) => {
    const preset = {
      id: makeId(),
      name: "",
      shift,
      reserve: false,
      savedAt: new Date().toISOString(),
      assignments: JSON.parse(JSON.stringify(assignments)),
    };
    setPresets((prev) => [...prev, { ...preset, name: nextDefaultName(prev) }]);
    return preset.id;
  }, []);

  const renamePreset = useCallback((id, name) => {
    const trimmed = String(name || "").trim();
    if (!trimmed) return;
    setPresets((prev) => prev.map((p) => (p.id === id ? { ...p, name: trimmed } : p)));
  }, []);

  const setReserve = useCallback((id, reserve) => {
    setPresets((prev) => prev.map((p) => (p.id === id ? { ...p, reserve } : p)));
  }, []);

  const deletePreset = useCallback((id) => {
    setPresets((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const restorePreset = useCallback((preset, index) => {
    setPresets((prev) => {
      if (prev.some((p) => p.id === preset.id)) return prev;
      const next = [...prev];
      next.splice(Math.min(index, next.length), 0, preset);
      return next;
    });
  }, []);

  return { presets, savePreset, renamePreset, setReserve, deletePreset, restorePreset };
}
