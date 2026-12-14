import React, { useState, useEffect } from "react";
import { Button } from "@astryxdesign/core/Button";
import { FaArrowLeftLong } from "../components/MedusaIcons";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { useAppContext } from "../context/context";
import AssignmentTable from "../components/AssignmentTable";
import SavedAssignments from "../components/SavedAssignments";
import usePresets from "../hooks/usePresets";
import { computeAssignmentSummary } from "../utils/assignmentUtils";
import {
  runSort,
  getExcludedBusIds,
  formatUnassignedSummary,
} from "../utils/sortEngine";
import "../styles/primer.css";
const MotionButton = motion.create(Button);


const Automation = () => {
  const navigate = useNavigate();
  const [selectedKey, setSelectedKey] = useState("");
  // Overload changed on this screen; otherwise the shift's default applies.
  const [overloads, setOverloads] = useState({});
  const [lastResult, setLastResult] = useState(null);
  const [isRunning, setIsRunning] = useState(false);
  const { presets } = usePresets();

  const {
    activeBuses,
    setActiveBuses,
    shifts,
    routesByShift,
    loadShiftData,
    assignments,
    setShiftAssignments,
  } = useAppContext();

  const shift = shifts.find((s) => String(s.id) === selectedKey) || shifts[0];
  const key = shift ? String(shift.id) : "";

  useEffect(() => {
    (async () => {
      const res = await window.api.bus.list();
      setActiveBuses((res.data || []).filter((bus) => bus.isActive === true));
      await loadShiftData();
    })().catch((err) => {
      console.error("Error fetching assignment data:", err);
      toast.error("Failed to load buses or routes");
    });
  }, [loadShiftData, setActiveBuses]);

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === "Escape") navigate("/");
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [navigate]);

  const currentOverload = overloads[key] ?? shift?.defaultOverload ?? 0;
  const currentAssignments = assignments[key] || [];

  // Buses held back by presets that have "Reserve buses" switched on
  // (only presets from other shifts hold buses back from this one).
  const getReservedBusIds = (shiftKey) =>
    getExcludedBusIds(
      presets
        .filter((p) => p.reserve && !p.shift.split("+").includes(shiftKey))
        .map((p) => p.assignments)
    );

  const handleAssign = async () => {
    if (isRunning || !shift) return;

    const routes = routesByShift[key] || [];

    if (!activeBuses || activeBuses.length === 0) {
      toast.error("No active buses loaded. Check Settings or reload the app.");
      return;
    }

    if (!routes || routes.length === 0) {
      toast.error(`No ${shift.name} shift route data loaded. Set student counts in Settings.`);
      return;
    }

    setIsRunning(true);

    try {
      const excludeBusIds = getReservedBusIds(key);

      const result = runSort({
        buses: activeBuses,
        routes,
        genderMode: shift.genderMode,
        overload: currentOverload,
        excludeBusIds,
      });

      setLastResult(result);

      if (result.error && result.assignments.length === 0) {
        toast.error(result.error);
        return;
      }

      setShiftAssignments(key, result.assignments);

      if (result.success) {
        toast.success(
          `${shift.name} shift assigned: ${result.stats.totalBuses} buses, ${result.stats.totalAssigned} students (${result.stats.utilizationRate}% fleet utilization)`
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

  const handleLoaded = (loaded) => {
    // Merged days have no tab here; they show on Home and in Manual.
    if (shifts.some((s) => String(s.id) === loaded)) setSelectedKey(loaded);
    setLastResult(null);
  };

  const reservedBusCount = new Set(getReservedBusIds(key)).size;
  const summary = computeAssignmentSummary(currentAssignments, currentOverload);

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
            {shifts.map((s) => (
              <Button label={s.name} variant="ghost" size="md"
                key={s.id}
                onClick={() => {
                  setSelectedKey(String(s.id));
                  setLastResult(null);
                }}
                className={`pb-segment-item ${key === String(s.id) ? "pb-segment-item--active" : ""}`}
              >
                {s.name}
              </Button>
            ))}
          </div>

          <MotionButton label={isRunning ? "Assigning..." : "Run Assigner"} variant="primary" size="md"
            onClick={handleAssign}
            isDisabled={isRunning || !shift}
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
                setOverloads((prev) => ({ ...prev, [key]: value }));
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

        {key && (
          <SavedAssignments
            shift={key}
            onLoaded={handleLoaded}
            showReserve
            reservedBusCount={reservedBusCount}
          />
        )}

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
          />
        </div>
      </main>
    </div>
  );
};

export default Automation;
