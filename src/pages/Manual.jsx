import React, { useEffect, useMemo, useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { useAppContext } from "../context/context";
import AssignmentTable from "../components/AssignmentTable";
import { Button } from "@astryxdesign/core/Button";
import { FaArrowLeftLong, HiOutlineTrash, HiOutlineX, HiPencil, FaPlus } from "../components/MedusaIcons";
import DropdownMenuSelect from "../components/DropdownMenuSelect";
import {
  getAvailableBuses,
  getBusId,
  normalizeStandName,
  calculateOccupancy,
  getStudentCount,
} from "../utils/busUtils";
import {
  getMergeKey,
  getShiftLabel,
  getStandKey,
  mergeHasGender,
  mergeRoutes,
} from "../utils/mergeShifts";
import SavedAssignments from "../components/SavedAssignments";
import ConfirmDeleteDialog from "../components/ConfirmDeleteDialog";
import "../styles/primer.css";
const MotionButton = motion.create(Button);


const shiftOptions = [
  { value: "day", label: "Day Shift", overload: 10, routeLabel: "Day Shift Assignment" },
  { value: "morning", label: "Morning Shift", overload: 27, routeLabel: "Manual Assignment" },
  { value: "college", label: "College Shift", overload: 10, routeLabel: "College Assignment" },
];

const separationOptions = [
  { value: true, label: "Separate Boys/Girls" },
  { value: false, label: "Combine Boys/Girls" },
];

const StandCountRow = ({ stand, hasGender, onChange }) => (
  <div className="pb-box-subtle flex items-center justify-between gap-2 px-3 py-2">
    <span className="text-sm font-semibold">{stand.name}</span>
    <div className="flex items-center gap-2">
      {(hasGender ? ["boys", "girls"] : ["boys"]).map((field) => (
        <label key={field} className="flex items-center gap-1">
          <span className="pb-muted text-xs">{hasGender ? (field === "boys" ? "Boys" : "Girls") : "Students"}</span>
          <input
            type="number"
            min={0}
            className="pb-input !w-20"
            value={stand[field]}
            onChange={(e) => onChange(stand.name, field, e.target.value)}
          />
        </label>
      ))}
    </div>
  </div>
);

const Manual = () => {
  const navigate = useNavigate();

  const {
    activeBuses,
    stands,
    stands2,
    stands3,
    assignedBuses,
    assignedBusesDay,
    assignedBusesCollege,
    setAssignedBuses,
    setAssignedBusesDay,
    setAssignedBusesCollege,
    setActiveBuses,
    setStands,
    setStands2,
    setStands3,
    mergePlans,
    setMergePlans,
  } = useAppContext();

  const [singleShift, setSingleShift] = useState("day");
  const [mergeOn, setMergeOn] = useState(false);
  const [mergePair, setMergePair] = useState(["day", "college"]);
  const [editingCounts, setEditingCounts] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  // "day", "morning", "college", or a merged key such as "day+college"
  const shift = mergeOn ? getMergeKey(mergePair) : singleShift;
  const canSeparateGender = shift !== "morning" && (!mergeOn || mergeHasGender(shift));
  const [separateGender, setSeparateGender] = useState(true);
  const [activeGender, setActiveGender] = useState("boys");
  const [selectedBus, setSelectedBus] = useState({});
  const [tempSelect, setTempSelect] = useState({ boys: [], girls: [] });
  const [overloadSize, setOverloadSize] = useState(10);
  const [saving, setSaving] = useState(false);
  const hasFetchedRef = useRef(false);

  const ipcRenderer = window.require ? window.require("electron").ipcRenderer : null;

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === "Escape") navigate("/");
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [navigate]);

  // Load data if missing (direct navigation)
  useEffect(() => {
    if (!ipcRenderer || hasFetchedRef.current) return;
    
    const needsBuses = !activeBuses || activeBuses.length === 0;
    const needsRoutes =
      (!stands || stands.length === 0) ||
      (!stands2 || stands2.length === 0) ||
      (!stands3 || stands3.length === 0);
    if (!needsBuses && !needsRoutes) {
      hasFetchedRef.current = true;
      return;
    }

    hasFetchedRef.current = true;
    const fetchAll = async () => {
      try {
        if (needsBuses) {
          const res = await ipcRenderer.invoke("fetch-buses");
          const busData = res.data || [];
          const active = busData.filter((bus) => bus.isActive === true);
          setActiveBuses(active);
        }
        if (!stands || stands.length === 0) {
          const res = await ipcRenderer.invoke("fetch-routes");
          setStands(res.data || []);
        }
        if (!stands2 || stands2.length === 0) {
          const res = await ipcRenderer.invoke("fetch-routes-morning");
          setStands2(res.data || []);
        }
        if (!stands3 || stands3.length === 0) {
          const res = await ipcRenderer.invoke("fetch-routes-college");
          setStands3(res.data || []);
        }
      } catch (err) {
        console.error("Error fetching manual data", err);
        toast.error("Failed to load buses or routes");
        hasFetchedRef.current = false;
      }
    };
    fetchAll();
  }, [ipcRenderer, activeBuses, stands, stands2, stands3]);

  // Update overload defaults when shift changes
  useEffect(() => {
    const overloads = shift
      .split("+")
      .map((value) => shiftOptions.find((s) => s.value === value)?.overload ?? 10);
    setOverloadSize(Math.max(...overloads));
    const separateByDefault = shift === "day" || shift === "day+college";
    setSeparateGender(separateByDefault);
    setTempSelect(separateByDefault ? { boys: [], girls: [] } : []);
    setEditingCounts(false);
    setSelectedBus({});
    setActiveGender("boys");
  }, [shift]);

  const [pendingGenderMode, setPendingGenderMode] = useState(null);

  const changeGenderMode = (separate) => {
    if (separate === separateGender) return;
    if (shiftConfig.assigned.length > 0) {
      setPendingGenderMode({ separate });
      return;
    }
    applyGenderMode(separate);
  };

  const applyGenderMode = (separate) => {
    setPendingGenderMode(null);
    setSeparateGender(separate);
    setTempSelect(separate ? { boys: [], girls: [] } : []);
    setActiveGender("boys");
    setSelectedBus({});
    if (shiftConfig.assigned.length > 0) {
      shiftConfig.setAssigned([]);
      toast.success("Assignments cleared due to gender mode change");
    }
  };

  // Merged days: both shifts' stands added together, then today's edited counts on top.
  const mergedBaseRoutes = useMemo(() => {
    if (!mergeOn) return [];
    const routesByShift = { morning: stands2, day: stands, college: stands3 };
    return mergeRoutes(shift.split("+").map((value) => routesByShift[value]), {
      hasGender: mergeHasGender(shift),
    });
  }, [mergeOn, shift, stands, stands2, stands3]);

  const mergedCounts = mergePlans[shift]?.counts;
  const mergedRoutes = useMemo(
    () => mergedBaseRoutes.map((route) => ({
      ...route,
      stands: route.stands.map((stand) => ({
        ...stand,
        ...mergedCounts?.[getStandKey(stand.name)],
        baseBoys: stand.boys,
        baseGirls: stand.girls,
      })),
    })),
    [mergedBaseRoutes, mergedCounts]
  );

  const updateMergePlan = (key, change) =>
    setMergePlans((prev) => {
      const plan = prev[key] || { assignments: [], counts: {} };
      return { ...prev, [key]: { ...plan, ...change(plan) } };
    });

  const handleCountChange = (standName, field, value) => {
    const count = Math.max(0, Math.floor(Number(value) || 0));
    updateMergePlan(shift, (plan) => {
      const key = getStandKey(standName);
      return { counts: { ...plan.counts, [key]: { ...plan.counts[key], [field]: count } } };
    });
  };

  const shiftConfig = useMemo(() => {
    if (mergeOn) {
      return {
        routes: mergedRoutes,
        assigned: mergePlans[shift]?.assignments || [],
        setAssigned: (next) =>
          updateMergePlan(shift, (plan) => ({
            assignments: typeof next === "function" ? next(plan.assignments) : next,
          })),
        routeLabel: `${getShiftLabel(shift)} Assignment`,
      };
    }
    if (shift === "day") {
      return {
        routes: stands || [],
        assigned: assignedBusesDay || [],
        setAssigned: setAssignedBusesDay,
        routeLabel: "Day Shift Assignment",
      };
    }
    if (shift === "morning") {
      return {
        routes: stands2 || [],
        assigned: assignedBuses || [],
        setAssigned: setAssignedBuses,
        routeLabel: "Manual Assignment",
      };
    }
    return {
      routes: stands3 || [],
      assigned: assignedBusesCollege || [],
      setAssigned: setAssignedBusesCollege,
      routeLabel: "College Assignment",
    };
  }, [
    mergeOn,
    mergedRoutes,
    mergePlans,
    shift,
    stands,
    stands2,
    stands3,
    assignedBuses,
    assignedBusesDay,
    assignedBusesCollege,
    setAssignedBuses,
    setAssignedBusesDay,
    setAssignedBusesCollege,
  ]);

  const isBusSelected = Object.keys(selectedBus).length > 0;
  const editingBusId = getBusId(selectedBus);
  const availableBuses = getAvailableBuses(activeBuses, shiftConfig.assigned, editingBusId);

  const assignedStandNamesGendered = useMemo(() => {
    const assigned = { boys: new Set(), girls: new Set() };
    (shiftConfig.assigned || []).forEach((bus) => {
      if (getBusId(bus) === editingBusId) return;
      (bus.stands || []).forEach((stand) => {
        // Use originalName if available (for split stands), otherwise use name
        // This ensures we match the original stand name from routes
        const standName = stand.originalName ?? stand.name;
        const base = normalizeStandName(standName);
        
        // Also add the name itself if it's different from originalName (for split stands)
        const standNameDirect = normalizeStandName(stand.name);
        if (standNameDirect !== base && stand.originalName) {
          // If name is different and originalName exists, it's a split stand - mark both
          if (stand.gender === "girls") {
            assigned.girls.add(standNameDirect);
          } else if (stand.gender === "boys") {
            assigned.boys.add(standNameDirect);
          } else {
            // Combined mode split stand - mark for both
            assigned.boys.add(standNameDirect);
            assigned.girls.add(standNameDirect);
          }
        }
        
        // Check if stand has explicit gender property
        const standGender = stand.gender;
        if (standGender === "girls") {
          assigned.girls.add(base);
        } else if (standGender === "boys") {
          assigned.boys.add(base);
        } else {
          // No gender or gender is null/undefined means it was assigned in combined mode
          // Mark as assigned for both genders since the entire stand (boys + girls) is assigned
          assigned.boys.add(base);
          assigned.girls.add(base);
        }
      });
    });
    if (tempSelect?.boys) {
      (tempSelect.boys || []).forEach((s) => assigned.boys.add(normalizeStandName(s.name)));
    }
    if (tempSelect?.girls) {
      (tempSelect.girls || []).forEach((s) => assigned.girls.add(normalizeStandName(s.name)));
    }
    return {
      boys: Array.from(assigned.boys),
      girls: Array.from(assigned.girls),
    };
  }, [shiftConfig.assigned, tempSelect, editingBusId, shift]);

  const assignedStandNamesMixed = useMemo(() => {
    const set = new Set();
    (shiftConfig.assigned || []).forEach((bus) => {
      if (getBusId(bus) === editingBusId) return;
      (bus.stands || []).forEach((stand) => {
        set.add(normalizeStandName(stand.originalName ?? stand.name));
      });
    });
    if (Array.isArray(tempSelect)) {
      tempSelect.forEach((s) => set.add(normalizeStandName(s.name)));
    }
    return Array.from(set);
  }, [shiftConfig.assigned, tempSelect, editingBusId]);

  const handleStandSelect = (stand) => {
    if (!stand) return toast.error("Invalid stand data!");
    if (!isBusSelected) return toast.error("Please select a bus first!");

    const baseName = normalizeStandName(stand.name);
    if (separateGender) {
      const assignedNames = assignedStandNamesGendered[activeGender] || [];
      if (assignedNames.includes(baseName)) {
        return toast.error("This stand is already assigned for this gender!");
      }
      const alreadySelected = (tempSelect[activeGender] || []).some(
        (s) => normalizeStandName(s.name) === baseName
      );
      if (alreadySelected) return toast.error("This stand is already selected!");

      const studentsCount = getStudentCount(stand, activeGender);
      if (studentsCount <= 0) return toast.error(`No ${activeGender} available at this stand!`);

      const currentTotal = (tempSelect[activeGender] || []).reduce(
        (sum, s) => sum + Number(s.students || 0),
        0
      );
      const maxCapacity = Number(selectedBus.capacity || 0) + overloadSize;
      if (currentTotal + studentsCount > maxCapacity) {
        return toast.error(`Cannot exceed bus capacity by more than ${overloadSize} students!`);
      }

      setTempSelect((prev) => ({
        ...prev,
        [activeGender]: [...(prev[activeGender] || []), { name: baseName, students: studentsCount, gender: activeGender }],
      }));
    } else {
      if (assignedStandNamesMixed.includes(baseName)) {
        return toast.error("This stand is already assigned!");
      }
      const exists = (tempSelect || []).some((s) => normalizeStandName(s.name) === baseName);
      if (exists) return toast.error("This stand is already selected!");

      const totalStudents = Number(stand.boys || 0) + Number(stand.girls || 0);
      if (totalStudents <= 0) return toast.error("No students available at this stand!");

      const currentTotal = (tempSelect || []).reduce((sum, s) => sum + Number(s.students || 0), 0);
      const maxCapacity = Number(selectedBus.capacity || 0) + overloadSize;
      if (currentTotal + totalStudents > maxCapacity) {
        return toast.error(`Cannot exceed bus capacity by more than ${overloadSize} students!`);
      }
      setTempSelect((prev) => [...(prev || []), { name: baseName, students: totalStudents }]);
    }
  };

  const handleRemoveSelected = (standName, gender = null) => {
    const base = normalizeStandName(standName);
    if (separateGender) {
      setTempSelect((prev) => ({
        ...prev,
        [gender]: (prev[gender] || []).filter((s) => normalizeStandName(s.name) !== base),
      }));
    } else {
      setTempSelect((prev) => (prev || []).filter((s) => normalizeStandName(s.name) !== base));
    }
  };

  const handleEditBus = (bus) => {
    if (!bus) return;
    // The bus stays assigned until the edit is committed. Open it in the gender
    // mode it was made in, so committing does not change its boys/girls label.
    const separate = canSeparateGender
      && Boolean(bus.gender || (bus.stands || []).some((s) => s.gender));
    setSeparateGender(separate);
    setSelectedBus({ ...bus, number: bus.number || bus.id });

    if (separate) {
      const boys = (bus.stands || [])
        .filter((s) => (s.gender || bus.gender) !== "girls")
        .map((s) => ({
          name: normalizeStandName(s.originalName ?? s.name),
          students: Number(s.total ?? s.students ?? 0),
          gender: "boys",
        }));
      const girls = (bus.stands || [])
        .filter((s) => (s.gender || bus.gender) === "girls")
        .map((s) => ({
          name: normalizeStandName(s.originalName ?? s.name),
          students: Number(s.total ?? s.students ?? 0),
          gender: "girls",
        }));
      setTempSelect({ boys, girls });
      setActiveGender(bus.gender || (girls.length > boys.length ? "girls" : "boys"));
    } else {
      const combined = (bus.stands || []).map((s) => ({
        name: normalizeStandName(s.originalName ?? s.name),
        students: Number(s.total ?? s.students ?? 0),
      }));
      setTempSelect(combined);
    }
  };

  const handleRemoveBus = (busId) => {
    const id = String(busId);
    shiftConfig.setAssigned((prev) => (prev || []).filter((bus) => getBusId(bus) !== id));
    if (getBusId(selectedBus) === id) {
      setSelectedBus({});
      setTempSelect(separateGender ? { boys: [], girls: [] } : []);
    }
    toast.success("Bus assignment removed");
  };

  const handleSave = () => {
    setSaving(true);
    if (!isBusSelected) {
      toast.error("Please select a bus first!");
      setSaving(false);
      return;
    }

    if (separateGender) {
      const standsForGender = Array.isArray(tempSelect?.[activeGender])
        ? tempSelect[activeGender]
        : [];
      if (standsForGender.length === 0) {
        toast.error(`Please select at least one stand for ${activeGender}!`);
        setSaving(false);
        return;
      }
      const allStands = standsForGender.map((stand) => ({
        name: normalizeStandName(stand.name),
        total: Number(stand.students),
        gender: stand.gender || activeGender,
      }));
      const totalStudents = allStands.reduce((sum, s) => sum + (s.total || 0), 0);

      const newAssignment = {
        id: getBusId(selectedBus),
        number: selectedBus.number || selectedBus.id,
        capacity: Number(selectedBus.capacity),
        assigned: totalStudents,
        stands: allStands,
        route: shiftConfig.routeLabel,
        gender: activeGender,
        shift,
      };
      const currentBusId = getBusId(selectedBus);
      shiftConfig.setAssigned((prev) => {
        const list = prev || [];
        return list.some((b) => getBusId(b) === currentBusId)
          ? list.map((b) => (getBusId(b) === currentBusId ? newAssignment : b))
          : [...list, newAssignment];
      });
      setTempSelect((prev) => ({ ...prev, [activeGender]: [] }));
    } else {
      const combinedTemp = Array.isArray(tempSelect) ? tempSelect : [];
      if (combinedTemp.length === 0) {
        toast.error("Please select at least one stand!");
        setSaving(false);
        return;
      }
      const totalStudents = combinedTemp.reduce(
        (sum, s) => sum + Number(s.students || 0),
        0
      );
      const newAssignment = {
        id: getBusId(selectedBus),
        number: selectedBus.number || selectedBus.id,
        capacity: Number(selectedBus.capacity),
        assigned: totalStudents,
        stands: combinedTemp.map((stand) => ({
          name: normalizeStandName(stand.name),
          total: Number(stand.students),
        })),
        route: shiftConfig.routeLabel,
        shift,
      };
      const currentBusId = getBusId(selectedBus);
      shiftConfig.setAssigned((prev) => {
        const list = prev || [];
        return list.some((b) => getBusId(b) === currentBusId)
          ? list.map((b) => (getBusId(b) === currentBusId ? newAssignment : b))
          : [...list, newAssignment];
      });
      setTempSelect([]);
    }
    setSelectedBus({});
    toast.success(`Bus assigned successfully!`);
    setSaving(false);
  };

  const handleClearClick = () => {
    // Nothing committed yet: just reset the current selection, no need to ask.
    if ((shiftConfig.assigned || []).length === 0) return handleReassign();
    setConfirmingClear(true);
  };

  const handleReassign = () => {
    setConfirmingClear(false);
    if ((shiftConfig.assigned || []).length > 0) {
      shiftConfig.setAssigned([]);
      toast.success("All assignments cleared");
    } else {
      toast.info("No assignments found");
    }
    setSelectedBus({});
    setTempSelect(separateGender ? { boys: [], girls: [] } : []);
  };

  const filteredRoutes = useMemo(() => {
    return (shiftConfig.routes || []).map((route) => ({
      ...route,
      stands: (route.stands || []).filter((stand) => {
        const listed = mergeOn
          ? { boys: stand.baseBoys, girls: stand.baseGirls }
          : stand;
        if (separateGender) {
          const count = getStudentCount(listed, activeGender);
          const assigned = (assignedStandNamesGendered[activeGender] || []).includes(
            normalizeStandName(stand.name)
          );
          return count > 0 && !assigned;
        }
        const total = Number(listed.boys || 0) + Number(listed.girls || 0);
        const assigned = assignedStandNamesMixed.includes(normalizeStandName(stand.name));
        return total > 0 && !assigned;
      }),
    }));
  }, [
    shiftConfig.routes,
    mergeOn,
    separateGender,
    activeGender,
    assignedStandNamesGendered,
    assignedStandNamesMixed,
  ]);

  const genderTemp = {
    boys: Array.isArray(tempSelect?.boys) ? tempSelect.boys : [],
    girls: Array.isArray(tempSelect?.girls) ? tempSelect.girls : [],
  };
  const combinedTemp = Array.isArray(tempSelect) ? tempSelect : [];

  const selectedCount = separateGender
    ? genderTemp[activeGender].length
    : combinedTemp.length;
  const totalSelectedStudents = separateGender
    ? genderTemp[activeGender].reduce((sum, s) => sum + Number(s.students || 0), 0)
    : combinedTemp.reduce((sum, s) => sum + Number(s.students || 0), 0);
  const occupancyPercentage = isBusSelected
    ? Math.round(calculateOccupancy(totalSelectedStudents, Number(selectedBus.capacity || 0)))
    : 0;

  return (
    <div className="pb pb-page min-h-screen" data-color-mode="light">
      {/* Navigation */}
      <nav className="pb-topbar fixed top-0 left-0 right-0 z-50 h-14 px-4 md:px-6 flex justify-between items-center">
        <div className="flex items-center gap-2 sm:gap-3 md:gap-4">
          <Button label="Back" variant="ghost" size="md" icon={<FaArrowLeftLong size={18} className="sm:w-5 sm:h-5" />} isIconOnly
            onClick={() => navigate("/")}
            className="pb-btn pb-btn-icon"
          />
          <div>
            <h1 className="text-base font-semibold">
              Manual <span className="">Assignment</span>
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {mergeOn && <span className="pb-counter">{getShiftLabel(shift)}</span>}
          <div className="pb-segment">
            {shiftOptions.map((opt) => (
              <Button label={opt.label.split(' ')[0]} variant="ghost" size="md"
                key={opt.value}
                onClick={() => {
                  if (!mergeOn) return setSingleShift(opt.value);
                  // Keep two picked: a new choice replaces the older one.
                  if (!mergePair.includes(opt.value)) setMergePair([mergePair[1], opt.value]);
                }}
                className={`pb-segment-item ${(mergeOn ? mergePair.includes(opt.value) : singleShift === opt.value) ? "pb-segment-item--active" : ""}`}
              >
                {opt.label.split(' ')[0]}
              </Button>
            ))}
          </div>
          <Button label="Merge" variant="secondary" size="md"
            aria-pressed={mergeOn}
            onClick={() => {
              if (!mergeOn && !mergePair.includes(singleShift)) setMergePair([singleShift, mergePair[1]]);
              setMergeOn((on) => !on);
            }}
            className={`pb-btn ${mergeOn ? "pb-btn-primary" : ""}`}
          />
        </div>
      </nav>

      <main className="pt-20 pb-10 px-3 sm:px-4 md:px-6 max-w-[1600px] mx-auto">
        {/* Configuration Toolbar */}
        <div className="pb-box p-4 mb-4 flex flex-wrap items-center gap-4">
          {canSeparateGender && (
            <>
              <div className="flex-1 min-w-[200px] sm:min-w-[240px]">
                <label className="pb-label mb-1.5">Gender Mode</label>
                <div className="pb-segment w-full">
                  {separationOptions.map((opt) => (
                    <Button label={opt.label} variant="ghost" size="md"
                      key={String(opt.value)}
                      onClick={() => changeGenderMode(opt.value)}
                      className={`pb-segment-item flex-1 ${separateGender === opt.value ? "pb-segment-item--active" : ""}`}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="hidden"></div>
            </>
          )}

          <div className="w-48">
            <label className="pb-label mb-1.5">Overload Limit</label>
            <div className="relative">
              <input
                type="number"
                className="pb-input !pr-10"
                value={overloadSize}
                min={0}
                onChange={(e) => setOverloadSize(Number(e.target.value || 0))}
              />
              <span className="pb-muted absolute right-3 top-1/2 -translate-y-1/2 text-xs">Pax</span>
            </div>
          </div>

          <div className="flex-1"></div>

          {separateGender && (
            <div className="pb-segment">
              <Button label="Boys" variant="ghost" size="md"
                onClick={() => setActiveGender("boys")}
                className={`pb-segment-item ${activeGender === "boys" ? "pb-segment-item--active" : ""}`}
              >
                Boys
              </Button>
              <Button label="Girls" variant="ghost" size="md"
                onClick={() => setActiveGender("girls")}
                className={`pb-segment-item ${activeGender === "girls" ? "pb-segment-item--active" : ""}`}
              >
                Girls
              </Button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Left Column: Available Stands */}
          <div className="xl:col-span-4 space-y-4">
            <div className="pb-box overflow-hidden flex flex-col h-[400px] sm:h-[500px] md:h-[600px] lg:h-[700px]">
              <div className="p-4 border-b border-[var(--pb-border-muted)] bg-[var(--pb-subtle)] flex justify-between items-center">
                <div>
                  <h3 className="pb-card-title">Available Stands</h3>
                  <p className="pb-muted text-xs mt-0.5">Click to assign to selected bus</p>
                </div>
                <div className="flex items-center gap-2">
                  {mergeOn && (
                    <>
                      {editingCounts && (
                        <Button label="Reset counts" variant="ghost" size="sm"
                          onClick={() => updateMergePlan(shift, () => ({ counts: {} }))}
                          className="pb-btn"
                        />
                      )}
                      <Button label={editingCounts ? "Done" : "Edit counts"} variant="secondary" size="sm"
                        onClick={() => setEditingCounts((editing) => !editing)}
                        className="pb-btn"
                      />
                    </>
                  )}
                  <div className="pb-counter">
                    {filteredRoutes.reduce((acc, r) => acc + r.stands.length, 0)} Total
                  </div>
                </div>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-4 no-scrollbar">
                {filteredRoutes.map((route, idx) => (
                  <div key={route.name || idx} className="space-y-2">
                    <div className="flex items-center gap-3 px-2">
                      <div className="h-px flex-1 bg-[var(--pb-border-muted)]"></div>
                      <span className="pb-muted text-xs font-semibold">{route.name}</span>
                      <div className="h-px flex-1 bg-[var(--pb-border-muted)]"></div>
                    </div>
                    
                    <div className="grid grid-cols-1 gap-2">
                      {route.stands.map((stand, sIdx) => editingCounts ? (
                        <StandCountRow
                          key={stand.name}
                          stand={stand}
                          hasGender={mergeHasGender(shift)}
                          onChange={handleCountChange}
                        />
                      ) : (
                        <MotionButton label={stand.name} variant="secondary" size="md"
                          key={`${stand.name}-${sIdx}`}
                          onClick={() => handleStandSelect(stand)}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ 
                            delay: sIdx * 0.03, 
                            type: "spring", 
                            stiffness: 300, 
                            damping: 25
                          }}
                          className="pb-btn pb-row-button group"
                        >
                          <span className="text-sm font-semibold">{stand.name}</span>
                          <span className="pb-counter">
                            {separateGender ? (activeGender === "boys" ? stand.boys : stand.girls) : (Number(stand.boys || 0) + Number(stand.girls || 0))}
                          </span>
                        </MotionButton>
                      ))}
                    </div>
                  </div>
                ))}
                
                {filteredRoutes.length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8">
                    <div className="mb-2">
                      <HiOutlineX className="pb-muted" size={32} />
                    </div>
                    <p className="pb-muted text-sm">No stands available</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Middle Column: Current Assignment */}
          <div className="xl:col-span-5 space-y-4">
            <div className="pb-box p-4 relative">
              <div className="hidden">
                <FaPlus size={120} />
              </div>
              
              <div className="relative z-10">
                {/* <div className="flex items-center justify-between mb-8">
                  <div>
                    <h3 className="text-2xl font-bold">Active Assignment</h3>
                    <p className="text-indigo-100 text-sm mt-1 font-medium italic">Assigning {activeGender} for {shift} shift</p>
                  </div>
                  <div className="w-14 h-14 bg-white/20 backdrop-blur-md rounded-2xl flex items-center justify-center border border-white/20">
                    <HiPencil size={24} />
                  </div>
                </div> */}

                <div className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <label className="pb-label">Select Bus Vehicle</label>
                    </div>
                    <div className="relative">
                      {!isBusSelected && (
                        <div className="hidden"></div>
                      )}
                      <DropdownMenuSelect
                        label="Select Bus Vehicle"
                        value={getBusId(selectedBus)}
                        onChange={(value) => {
                          const bus = (activeBuses || []).find(
                            (b) => getBusId(b) === value
                          );
                          if (!bus) return;
                          setSelectedBus({ ...bus, number: bus.number || bus.id });
                          setTempSelect(separateGender ? { boys: [], girls: [] } : []);
                        }}
                        placeholder={!isBusSelected ? "Click here to select a bus..." : "Choose a different bus..."}
                        buttonSize="lg"
                        buttonClassName="pb-select w-full relative z-10"
                        searchable
                        searchPlaceholder="Search buses..."
                        options={[
                          { value: "", label: !isBusSelected ? "Click here to select a bus..." : "Choose a different bus..." },
                          ...availableBuses.map((bus) => ({
                            value: getBusId(bus),
                            label: `Bus ${bus.number || bus.id} — ${bus.capacity} Seats Available`,
                          })),
                        ]}
                      />
                    </div>
                  </div>

                  {isBusSelected && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="space-y-4 pt-4 border-t border-[var(--pb-border-muted)]"
                    >
                      <div className="space-y-3">
                        <div className="flex justify-between items-center">
                          <p className="pb-muted text-xs font-semibold">Occupancy Load</p>
                          <div className={`pb-counter ${totalSelectedStudents > Number(selectedBus.capacity || 0) ? "pb-text-danger" : "pb-text-success"}`}>
                            {occupancyPercentage}%
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          <div className="flex justify-between items-center">
                            <p className="pb-stat">
                              {selectedBus.capacity || 0}<span className="pb-muted">+{overloadSize}</span>
                            </p>
                            <p className="text-sm font-semibold tabular-nums">
                              {totalSelectedStudents} assigned
                            </p>
                          </div>
                          
                          <div className="pb-progress">
                            <motion.div
                              className={`pb-bar ${
                                totalSelectedStudents > Number(selectedBus.capacity || 0)
                                  ? "pb-bar-over"
                                  : totalSelectedStudents > (Number(selectedBus.capacity || 0) * 0.8)
                                  ? "pb-bar-warn"
                                  : ""
                              }`}
                              initial={{ width: "0%", opacity: 0 }}
                              animate={{ 
                                width: `${Math.min((totalSelectedStudents / (Number(selectedBus.capacity || 0) + overloadSize)) * 100, 100)}%`,
                                opacity: 1
                              }}
                              transition={{ 
                                width: { duration: 0.8, ease: [0.4, 0, 0.2, 1] },
                                opacity: { duration: 0.3 }
                              }}
                            />
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  )}

                  <div className="flex gap-2 pt-2">
                    <MotionButton label="Commit Assignment" variant="primary" size="md"
                      transition={{ type: "spring", stiffness: 400, damping: 25 }}
                      className="pb-btn pb-btn-primary flex-1"
                      onClick={handleSave}
                      isDisabled={saving || !isBusSelected}
                    >
                      Commit Assignment
                    </MotionButton>
                    <MotionButton label="Clear" variant="primary" size="md"
                      transition={{ type: "spring", stiffness: 400, damping: 25 }}
                      className="pb-btn"
                      onClick={handleClearClick}
                    >
                      Clear
                    </MotionButton>
                  </div>
                </div>
              </div>
            </div>

            <div className="pb-box flex flex-col h-[250px] sm:h-[280px] md:h-[320px]">
              <div className="p-4 border-b border-[var(--pb-border-muted)] flex justify-between items-center">
                <h3 className="pb-card-title">Selected List</h3>
                <span className="pb-counter">{selectedCount} Items</span>
              </div>
              <div className="flex-1 overflow-y-auto p-4 no-scrollbar">
                <div className="flex flex-wrap gap-2">
                  {separateGender ? (
                    genderTemp[activeGender].map((stand, idx) => (
                      <motion.div
                        key={`${stand.name}-${idx}`}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="pb-token inline-flex items-center pl-3 pr-1 group"
                      >
                        <span className="text-sm font-medium mr-2">{stand.name}</span>
                        <span className="pb-muted text-xs mr-1">({stand.students})</span>
                        <Button label="Close" variant="ghost" size="md" icon={<HiOutlineX size={14} />} isIconOnly
                          onClick={() => handleRemoveSelected(stand.name, activeGender)}
                          className="pb-btn pb-btn-icon pb-btn-danger"
                        />
                      </motion.div>
                    ))
                  ) : (
                    combinedTemp.map((stand, idx) => (
                      <motion.div
                        key={`${stand.name}-${idx}`}
                        initial={{ scale: 0.9, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="pb-token inline-flex items-center pl-3 pr-1 group"
                      >
                        <span className="text-sm font-medium mr-2">{stand.name}</span>
                        <span className="pb-muted text-xs mr-1">({stand.students})</span>
                        <Button label="Close" variant="ghost" size="md" icon={<HiOutlineX size={14} />} isIconOnly
                          onClick={() => handleRemoveSelected(stand.name)}
                          className="pb-btn pb-btn-icon pb-btn-danger"
                        />
                      </motion.div>
                    ))
                  )}
                  {selectedCount === 0 && (
                    <div className="pb-muted w-full h-full flex items-center justify-center text-sm">
                      Select stands from the left panel
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Assigned Buses Summary */}
          <div className="xl:col-span-3 space-y-4">
            <div className="pb-box overflow-hidden flex flex-col h-[400px] sm:h-[500px] md:h-[600px] lg:h-[700px]">
              <div className="p-4 border-b border-[var(--pb-border-muted)] bg-[var(--pb-subtle)]">
                <h3 className="pb-card-title">Current Fleet</h3>
                <p className="pb-muted text-xs mt-0.5">Quick overview of assignments</p>
              </div>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar">
                {(shiftConfig.assigned || []).map((bus) => (
                  <motion.div
                    key={getBusId(bus)}
                    layout
                    className="pb-box p-3 group"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-3">
                        <div className="pb-box-subtle w-9 h-9 flex items-center justify-center font-semibold">
                          {bus.number || bus.id}
                        </div>
                        <div>
                          <p className="text-sm font-semibold">Bus Unit</p>
                          <p className="pb-muted text-xs capitalize">{bus.gender || 'Mixed'}</p>
                        </div>
                      </div>
                      <div className="flex gap-1">
                        <Button label="Edit" variant="ghost" size="md" icon={<HiPencil size={16} />} isIconOnly
                          onClick={() => handleEditBus(bus)}
                          className="pb-btn pb-btn-icon"
                        />
                        <Button label="Delete" variant="ghost" size="md" icon={<HiOutlineTrash size={16} />} isIconOnly
                          onClick={() => handleRemoveBus(getBusId(bus))}
                          className="pb-btn pb-btn-icon pb-btn-danger"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{bus.assigned} / {bus.capacity}</span>
                        <span className="pb-muted">|</span>
                        <span className="pb-muted">{bus.stands.length} stands</span>
                      </div>
                      <div className={`w-2 h-2 rounded-full ${bus.assigned > bus.capacity ? 'bg-rose-500 animate-pulse' : 'bg-emerald-500'}`}></div>
                    </div>
                  </motion.div>
                ))}
                {(shiftConfig.assigned || []).length === 0 && (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 opacity-40">
                    <p className="pb-muted text-sm">Fleet is empty</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4">
          <SavedAssignments
            shift={shift}
            onLoaded={(loaded) => {
              const merged = loaded.includes("+");
              setMergeOn(merged);
              if (merged) setMergePair(loaded.split("+"));
              else setSingleShift(loaded);
            }}
          />
        </div>

        {/* Detailed Table Section */}
        <div className="mt-6 space-y-3">
          <div className="">
            <h2 className="pb-card-title">Assignment Inventory</h2>
            <div className="hidden"></div>
          </div>
          <AssignmentTable
            assignedBuses={shiftConfig.assigned}
          />
        </div>
      </main>

      <ConfirmDeleteDialog
        request={confirmingClear ? {
          title: `Clear ${getShiftLabel(shift)} assignments?`,
          message: `This removes every bus assigned for ${getShiftLabel(shift)}. Saved assignments are not deleted.`,
          confirmLabel: "Clear",
        } : null}
        onCancel={() => setConfirmingClear(false)}
        onConfirm={handleReassign}
      />
      <ConfirmDeleteDialog
        request={pendingGenderMode ? {
          title: `${pendingGenderMode.separate ? "Separate" : "Combine"} boys and girls?`,
          message: `Switching clears every bus assigned for ${getShiftLabel(shift)}. Saved assignments are not deleted.`,
          confirmLabel: "Switch and clear",
        } : null}
        onCancel={() => setPendingGenderMode(null)}
        onConfirm={() => applyGenderMode(pendingGenderMode.separate)}
      />
    </div>
  );
};

export default Manual;

