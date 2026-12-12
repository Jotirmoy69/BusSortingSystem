import { toast } from "sonner";
import { useAppContext } from "../context/context";
import usePresets from "../hooks/usePresets";
import { getBusId } from "../utils/busUtils";
import { getShiftLabel } from "../utils/mergeShifts";
import PresetPanel from "./PresetPanel";

/**
 * Save the open shift's assignment and load saved ones back.
 * `shift` is "morning", "day", "college" or a merged key such as "day+college".
 */
export default function SavedAssignments({ shift, onLoaded, showReserve = false, reservedBusCount = 0 }) {
  const {
    activeBuses,
    assignedBuses,
    setAssignedBuses,
    assignedBusesDay,
    setAssignedBusesDay,
    assignedBusesCollege,
    setAssignedBusesCollege,
    mergePlans,
    setMergePlans,
  } = useAppContext();
  const { presets, savePreset, renamePreset, setReserve, deletePreset, restorePreset } = usePresets();

  const singleShifts = {
    morning: [assignedBuses, setAssignedBuses],
    day: [assignedBusesDay, setAssignedBusesDay],
    college: [assignedBusesCollege, setAssignedBusesCollege],
  };

  const getPlan = (key) => {
    if (singleShifts[key]) return { assignments: singleShifts[key][0] || [] };
    return { assignments: [], counts: {}, ...mergePlans[key] };
  };

  const setPlan = (key, plan) => {
    if (singleShifts[key]) singleShifts[key][1](plan.assignments);
    else setMergePlans((prev) => ({ ...prev, [key]: plan }));
  };

  const current = getPlan(shift);
  const label = getShiftLabel(shift);

  const handleSave = () => {
    if (savePreset({ shift, assignments: current.assignments, counts: current.counts })) {
      toast.success(`${label} assignment saved. Click its name to rename it.`);
    } else {
      toast.error("Could not save the assignment on this computer.");
    }
  };

  const handleLoad = (preset) => {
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
      ...(!singleShifts[preset.shift] && { counts: { ...preset.counts } }),
    });
    onLoaded?.(preset.shift);

    const action = previous.assignments.length
      ? { label: "Undo", onClick: () => setPlan(preset.shift, previous) }
      : undefined;
    if (missing > 0) {
      toast.warning(`Loaded "${preset.name}", but ${missing} bus(es) are not active and were skipped.`, { action });
    } else {
      toast.success(`Loaded "${preset.name}" into ${getShiftLabel(preset.shift)}`, { action });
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
