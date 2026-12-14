import { toast } from "sonner";
import { useAppContext } from "../context/context";
import usePresets from "../hooks/usePresets";
import { getBusId } from "../utils/busUtils";
import { getKeyShifts, getShiftLabel } from "../utils/mergeShifts";
import PresetPanel from "./PresetPanel";

/**
 * Save the open shift's assignment and load saved ones back.
 * `shift` is a shift key such as "2" or a merged key such as "2+3".
 */
export default function SavedAssignments({ shift, onLoaded, showReserve = false, reservedBusCount = 0 }) {
  const { activeBuses, shifts, assignments, setShiftAssignments, mergePlans, setMergePlans } = useAppContext();
  const { presets, savePreset, renamePreset, setReserve, deletePreset, restorePreset } = usePresets();

  const isMerged = (key) => key.includes("+");

  const getPlan = (key) => {
    if (!isMerged(key)) return { assignments: assignments[key] || [] };
    return { assignments: [], counts: {}, ...mergePlans[key] };
  };

  const setPlan = (key, plan) => {
    if (!isMerged(key)) setShiftAssignments(key, plan.assignments);
    else setMergePlans((prev) => ({ ...prev, [key]: plan }));
  };

  const current = getPlan(shift);
  const label = getShiftLabel(shift, shifts);

  const handleSave = () => {
    if (savePreset({ shift, label, assignments: current.assignments, counts: current.counts })) {
      toast.success(`${label} assignment saved. Click its name to rename it.`);
    } else {
      toast.error("Could not save the assignment on this computer.");
    }
  };

  const handleLoad = (preset) => {
    if (!getKeyShifts(preset.shift, shifts)) {
      toast.error(`Could not load "${preset.name}": its shift is switched off or removed.`);
      return;
    }
    const knownIds = new Set((activeBuses || []).map((bus) => getBusId(bus)));
    const usable = preset.assignments.filter((bus) => knownIds.has(String(bus.id)));
    const missing = preset.assignments.length - usable.length;

    if (usable.length === 0) {
      toast.error(`Could not load "${preset.name}": none of its buses are active.`);
      return;
    }

    const previous = getPlan(preset.shift);
    setPlan(preset.shift, {
      assignments: JSON.parse(JSON.stringify(usable)),
      ...(isMerged(preset.shift) && { counts: { ...preset.counts } }),
    });
    onLoaded?.(preset.shift);

    const action = previous.assignments.length
      ? { label: "Undo", onClick: () => setPlan(preset.shift, previous) }
      : undefined;
    if (missing > 0) {
      toast.warning(`Loaded "${preset.name}", but ${missing} bus(es) are not active and were skipped.`, { action });
    } else {
      toast.success(`Loaded "${preset.name}" into ${getShiftLabel(preset.shift, shifts)}`, { action });
    }
  };

  const handleDelete = (preset) => {
    const index = presets.findIndex((p) => p.id === preset.id);
    deletePreset(preset.id);
    toast(`Deleted "${preset.name}"`, {
      action: { label: "Undo", onClick: () => restorePreset(preset, index) },
    });
  };

  return (
    <PresetPanel
      shiftLabel={label}
      canSave={current.assignments.length > 0}
      presets={presets}
      showReserve={showReserve}
      reservedBusCount={reservedBusCount}
      onSave={handleSave}
      onLoad={handleLoad}
      onRename={renamePreset}
      onDelete={handleDelete}
      onToggleReserve={setReserve}
    />
  );
}
