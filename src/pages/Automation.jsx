import React, { useState, useEffect, useMemo } from "react";
import { Button } from "@astryxdesign/core/Button";
import { FaArrowLeftLong } from "../components/MedusaIcons";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAppContext } from "../context/context";
import AssignmentTable from "../components/AssignmentTable";
import PresetPanel from "../components/PresetPanel";
import usePresets from "../hooks/usePresets";
import { computeAssignmentSummary } from "../utils/assignmentUtils";
import {
  runSort,
  getExcludedBusIds,
  formatUnassignedSummary,
  SHIFT_TYPES,
} from "../utils/sortEngine";
import { getBusId } from "../utils/busUtils";
import "../styles/primer.css";
const MotionButton = motion.create(Button);


const SHIFT_CONFIG = {
  5: {
    type: SHIFT_TYPES.MORNING,
    label: "Morning",
    routesKey: "stands2",
    assignmentsKey: "assignedBuses",
    setterKey: "setAssignedBuses",
    overloadKey: "morningOverload",
    overloadDefault: 27,
  },
  2: {
    type: SHIFT_TYPES.DAY,
    label: "Day",
    routesKey: "stands",
    assignmentsKey: "assignedBusesDay",
    setterKey: "setAssignedBusesDay",
    overloadKey: "dayOverload",
    overloadDefault: 10,
  },
  3: {
    type: SHIFT_TYPES.COLLEGE,
    label: "College",
    routesKey: "stands3",
    assignmentsKey: "assignedBusesCollege",
    setterKey: "setAssignedBusesCollege",
    overloadKey: "collegeOverload",
    overloadDefault: 10,
  },
};

const Automation = () => {
  const navigate = useNavigate();
  const [button, setButton] = useState(5);
  const [morningOverload, setMorningOverload] = useState(27);
  const [dayOverload, setDayOverload] = useState(10);
  const [collegeOverload, setCollegeOverload] = useState(10);
  const [lastResult, setLastResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const { presets, savePreset, renamePreset, setReserve, deletePreset, restorePreset } = usePresets();

  const {
    activeBuses,
    stands3,
    stands2,
    stands,
    assignedBuses,
    setAssignedBuses,
    assignedBusesDay,
    assignedBusesCollege,
    setAssignedBusesCollege,
    setAssignedBusesDay,
  } = useAppContext();

  const overloadValues = { morningOverload, dayOverload, collegeOverload };
  const overloadSetters = {
    morningOverload: setMorningOverload,
    dayOverload: setDayOverload,
    collegeOverload: setCollegeOverload,
  };

  const routesMap = useMemo(
    () => ({ stands2, stands, stands3 }),
    [stands2, stands, stands3]
  );

  const assignmentsMap = useMemo(
    () => ({ assignedBuses, assignedBusesDay, assignedBusesCollege }),
    [assignedBuses, assignedBusesDay, assignedBusesCollege]
  );

  const settersMap = useMemo(
    () => ({ setAssignedBuses, setAssignedBusesDay, setAssignedBusesCollege }),
    [setAssignedBuses, setAssignedBusesDay, setAssignedBusesCollege]
  );

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === "Escape") navigate("/");
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [navigate]);

  const getShiftConfig = () => SHIFT_CONFIG[button];

  const getCurrentOverload = () => {
    const config = getShiftConfig();
    return overloadValues[config.overloadKey] ?? config.overloadDefault;
  };

  const getCurrentRoutes = () => {
    const config = getShiftConfig();
    return routesMap[config.routesKey] || [];
  };

  const getCurrentAssignments = () => {
    const config = getShiftConfig();
    return assignmentsMap[config.assignmentsKey] || [];
  };

  // Buses held back by presets that have "Reserve buses" switched on
  // (only presets from other shifts hold buses back from this one).
  const getReservedBusIds = (shiftType) =>
    getExcludedBusIds(
      presets.filter((p) => p.reserve && p.shift !== shiftType).map((p) => p.assignments)
    );

  const handleAssign = async () => {
    if (isRunning) return;

    const config = getShiftConfig();
    const routes = getCurrentRoutes();
    const overload = getCurrentOverload();

    if (!activeBuses || activeBuses.length === 0) {
      toast.error("No active buses loaded. Check Settings or reload the app.");
      return;
    }

    if (!routes || routes.length === 0) {
      toast.error(`No ${config.label} shift route data loaded. Import stands in Settings.`);
      return;
    }

    setIsRunning(true);

    try {
      const excludeBusIds = getReservedBusIds(config.type);

      const result = runSort({
        buses: activeBuses,
        routes,
        shiftType: config.type,
        overload,
        excludeBusIds,
      });

      setLastResult(result);

      if (result.error && result.assignments.length === 0) {
        toast.error(result.error);
        return;
      }

      const setter = settersMap[config.setterKey];
      if (setter) {
        setter(result.assignments);
      }

      if (result.success) {
        toast.success(
          `${config.label} shift assigned: ${result.stats.totalBuses} buses, ${result.stats.totalAssigned} students (${result.stats.utilizationRate}% fleet utilization)`
        );
      } else {
        const detail = formatUnassignedSummary(result.unassigned, 3);
        toast.warning(result.error, {
          description: detail || undefined,
          duration: 8000,
        });
      }
    } catch (err) {
      console.error("Assignment failed:", err);
      toast.error(`Assignment failed: ${err.message || "Unknown error"}`);
      setLastResult(null);
    } finally {
      setIsRunning(false);
    }
  };

  const handleRemove = (busOrId) => {
    const busId = String(typeof busOrId === "object" ? getBusId(busOrId) : busOrId);
    const config = getShiftConfig();
    const setter = settersMap[config.setterKey];

    if (setter) {
      setter((prev) => (prev || []).filter((b) => getBusId(b) !== busId));
      toast.success("Assignment removed");
    }
  };

  const handleSavePreset = () => {
    const assignments = getCurrentAssignments();
    if (assignments.length === 0) {
      toast.error(`Nothing to save yet. Run the assigner for ${getShiftConfig().label} first.`);
      return;
    }
    savePreset({ shift: getShiftConfig().type, assignments });
    toast.success(`${getShiftConfig().label} assignment saved as a preset. Click its name to rename it.`);
  };

  const handleLoadPreset = (preset) => {
    const entry = Object.entries(SHIFT_CONFIG).find(([, c]) => c.type === preset.shift);
    if (!entry) return;
    const [shiftId, shiftConfig] = entry;

    const knownIds = new Set((activeBuses || []).map((b) => getBusId(b)));
    const usable = preset.assignments.filter((a) => knownIds.has(String(a.id)));
    const missing = preset.assignments.length - usable.length;

    settersMap[shiftConfig.setterKey](JSON.parse(JSON.stringify(usable)));
    setButton(Number(shiftId));
    setLastResult(null);

    if (missing > 0) {
      toast.warning(`Loaded "${preset.name}", but ${missing} bus(es) no longer exist and were skipped.`);
    } else {
      toast.success(`Loaded "${preset.name}" into ${shiftConfig.label}`);
    }
  };

  const handleDeletePreset = (preset) => {
    const index = presets.findIndex((p) => p.id === preset.id);
    deletePreset(preset.id);
    toast(`Deleted "${preset.name}"`, {
      action: { label: "Undo", onClick: () => restorePreset(preset, index) },
    });
  };

  const reservedBusCount = new Set(getReservedBusIds(getShiftConfig().type)).size;

  const currentAssignments = getCurrentAssignments();
  const currentOverload = getCurrentOverload();
  const summary = computeAssignmentSummary(currentAssignments, currentOverload);
  const config = getShiftConfig();

  return (
    <div className="pb pb-page min-h-screen" data-color-mode="light">
      <nav className="pb-topbar fixed top-0 left-0 right-0 z-50 h-14 px-4 md:px-6 flex justify-between items-center">
        <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
          <Button label="Back" variant="ghost" size="md" icon={<FaArrowLeftLong size={18} className="sm:w-5 sm:h-5" />} isIconOnly
            onClick={() => navigate("/")}
            className="pb-btn pb-btn-icon"
          />
          <div>
            <h1 className="text-base font-semibold">
              Auto <span className="">Assigner</span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
          <div className="pb-segment">
            {[
              { id: 5, label: "Morning" },
              { id: 2, label: "Day" },
              { id: 3, label: "College" },
            ].map((shift) => (
              <Button label={shift.label} variant="ghost" size="md"
                key={shift.id}
                onClick={() => {
                  setButton(shift.id);
                  setLastResult(null);
                }}
                className={`pb-segment-item ${button === shift.id ? "pb-segment-item--active" : ""}`}
              >
                {shift.label}
              </Button>
            ))}
          </div>

          <MotionButton label={isRunning ? "Assigning..." : "Run Assigner"} variant="primary" size="md"
            onClick={handleAssign}
            isDisabled={isRunning}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
            className="pb-btn pb-btn-primary"
          >
            {isRunning ? "Assigning..." : "Run Assigner"}
          </MotionButton>
        </div>
      </nav>

      <main className="pt-20 pb-10 px-3 sm:px-4 md:px-6 max-w-7xl mx-auto">
        <div className="pb-box p-4 mb-4 flex flex-wrap items-center gap-6">
          <div className="flex-1 flex items-center gap-6">
            <div className="space-y-1 min-w-[140px]">
              <p className="pb-muted text-xs font-semibold">Overload Limit</p>
              <p className="pb-stat">
                {currentOverload}
                <span className="pb-muted text-xs ml-1">Pax</span>
              </p>
            </div>
            <input
              type="range"
              min="0"
              max="50"
              step="1"
              value={currentOverload}
              onChange={(e) => {
                const value = Number(e.target.value);
                const setter = overloadSetters[config.overloadKey];
                if (setter) setter(value);
              }}
              className="flex-1 cursor-pointer"
            />
          </div>

          <div className="hidden"></div>
          <div className="hidden"></div>

          <div className="flex gap-8">
            <div className="space-y-1">
              <p className="pb-muted text-xs font-semibold text-right">Fleet Capacity</p>
              <p className="pb-stat text-right">{summary.totalCapacity}</p>
            </div>
            <div className="space-y-1">
              <p className="pb-muted text-xs font-semibold text-right">Total Assigned</p>
              <p className="pb-stat text-right">{summary.totalAssigned}</p>
            </div>
          </div>
        </div>

        <PresetPanel
          shiftLabel={config.label}
          canSave={currentAssignments.length > 0}
          presets={presets}
          reservedBusCount={reservedBusCount}
          onSave={handleSavePreset}
          onLoad={handleLoadPreset}
          onRename={renamePreset}
          onDelete={handleDeletePreset}
          onToggleReserve={setReserve}
        />

        {lastResult && lastResult.unassigned.length > 0 && (
          <div className="pb-flash-warn p-4 mb-4">
            <p className="text-sm font-semibold mb-2">
              Unassigned Stands ({lastResult.unassigned.length})
            </p>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {lastResult.unassigned.map((item, idx) => (
                <p key={idx} className="text-sm">
                  <span className="font-semibold">{item.route}</span>
                  {" / "}
                  {item.stand}
                  {item.gender ? ` (${item.gender})` : ""}
                  {" - "}
                  {item.students} students
                  <span className="text-xs ml-1">({item.reason})</span>
                </p>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="pb-box p-4">
            <p className="pb-muted text-xs font-semibold mb-1">Total Buses</p>
            <p className="pb-stat">{summary.totalBuses}</p>
          </div>

          <div className="pb-box p-4">
            <p className="pb-muted text-xs font-semibold mb-1">Utilization</p>
            <p className="pb-stat">{summary.utilizationRate}%</p>
          </div>

          <div className="pb-box p-4">
            <p className="pb-muted text-xs font-semibold mb-1">Underfilled Units</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {summary.underfilledBuses.length > 0 ? (
                summary.underfilledBuses.map((b) => (
                  <span
                    key={b.id}
                    className="pb-counter"
                  >
                    #{b.id || b.number} (-{Number(b.capacity) - Number(b.assigned)})
                  </span>
                ))
              ) : (
                <span className="pb-muted text-sm">None found</span>
              )}
            </div>
          </div>

          <div className="pb-box p-4">
            <p className="pb-muted text-xs font-semibold mb-1">Critical Overloads</p>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {summary.overloadedBuses.length > 0 ? (
                summary.overloadedBuses.map((b) => (
                  <span
                    key={b.id}
                    className="pb-counter pb-text-danger"
                  >
                    #{b.id || b.number} (+{Number(b.assigned) - Number(b.capacity) - currentOverload})
                  </span>
                ))
              ) : summary.withinOverloadBuses?.length > 0 ? (
                <span className="pb-muted text-sm">
                  {summary.withinOverloadBuses.length} within allowed overload
                </span>
              ) : (
                <span className="pb-muted text-sm">None found</span>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <div className="">
            <h2 className="pb-card-title">Assignment Map</h2>
            <div className="hidden"></div>
          </div>

          <AssignmentTable
            assignedBuses={currentAssignments}
            mode="automation"
            onRemove={handleRemove}
          />
        </div>
      </main>
    </div>
  );
};

export default Automation;
