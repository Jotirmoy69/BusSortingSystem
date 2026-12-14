import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CircleCheck, MapPin, Pencil, Trash2 } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { LayoutContent, LayoutPanel } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { StackItem } from "@astryxdesign/core/Stack";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import ConfirmDeleteDialog from "../components/ConfirmDeleteDialog";
import PlannerFrame from "../components/planner/PlannerFrame";
import RouteSheet from "../components/RouteSheet";
import SavedAssignments from "../components/SavedAssignments";
import { useAppContext } from "../context/context";
import { getAvailableBuses, getBusId, normalizeStandName, getStudentCount } from "../utils/busUtils";
import { getKeyShifts, getMergeKey, getShiftLabel, getStandKey, mergeHasGender, mergeRoutes } from "../utils/mergeShifts";
import { busLimit } from "../utils/routePlanner";

const Manual = () => {
  const {
    activeBuses,
    setActiveBuses,
    shifts,
    routesByShift,
    loadShiftData,
    assignments,
    setShiftAssignments,
    mergePlans,
    setMergePlans,
  } = useAppContext();

  const shiftKeys = shifts.map((s) => String(s.id));
  const [pickedShift, setPickedShift] = useState("");
  const [mergeOn, setMergeOn] = useState(false);
  const [pickedPair, setPickedPair] = useState([]);
  // Open on the first shift that separates boys and girls; merge the last two.
  const singleShift = shiftKeys.includes(pickedShift)
    ? pickedShift
    : String((shifts.find((s) => s.genderMode === "SEPARATED") || shifts[0])?.id ?? "");
  const mergePair = pickedPair.length === 2 && pickedPair.every((k) => shiftKeys.includes(k))
    ? pickedPair
    : shiftKeys.slice(-2);
  const isMerging = mergeOn && mergePair.length === 2;
  const [editingCounts, setEditingCounts] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  // A shift key such as "2", or a merged key such as "2+3".
  const shift = isMerging ? getMergeKey(mergePair) : singleShift;
  const shiftLabel = shift ? getShiftLabel(shift, shifts) : "";
  const canSeparateGender = shift !== "" && mergeHasGender(shift, shifts);
  const [separateGender, setSeparateGender] = useState(true);
  const [activeGender, setActiveGender] = useState("boys");
  const [pickedRoute, setPickedRoute] = useState("");
  const [selectedBus, setSelectedBus] = useState({});
  const [tempSelect, setTempSelect] = useState({ boys: [], girls: [] });


  useEffect(() => {
    (async () => {
      const res = await window.api.bus.list();
      setActiveBuses((res.data || []).filter((bus) => bus.isActive === true));
      await loadShiftData();
    })().catch((err) => {
      console.error("Error fetching manual data", err);
      toast.error("Failed to load buses or routes");
    });
  }, [loadShiftData, setActiveBuses]);

  // Update defaults when the shift changes, or once shifts have loaded.
  const ready = shifts.length > 0;
  useEffect(() => {
    const selected = getKeyShifts(shift, shifts) || [];
    // AUTO starts separated only when both genders have more than 5 students.
    const count = (field) => selected
      .flatMap((s) => routesByShift[s.id] || [])
      .flatMap((r) => r.stands)
      .reduce((sum, s) => sum + Number(s[field] || 0), 0);
    const separateByDefault = mergeHasGender(shift, shifts) && selected.some((s) =>
      s.genderMode === "SEPARATED" || (s.genderMode === "AUTO" && count("boys") > 5 && count("girls") > 5));
    setSeparateGender(separateByDefault);
    setTempSelect(separateByDefault ? { boys: [], girls: [] } : []);
    setEditingCounts(false);
    setSelectedBus({});
    setActiveGender("boys");
  }, [shift, ready]);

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
    if (!isMerging) return [];
    return mergeRoutes(shift.split("+").map((value) => routesByShift[value]), {
      hasGender: mergeHasGender(shift, shifts),
    });
  }, [isMerging, shift, shifts, routesByShift]);

  const mergedCounts = mergePlans[shift]?.counts;
  const mergedRoutes = useMemo(
    () => mergedBaseRoutes.map((route) => ({
      ...route,
      stands: route.stands.map((stand) => ({
        ...stand,
        ...mergedCounts?.[getStandKey(route.name, stand.name)],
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

  const handleCountChange = (routeName, standName, field, value) => {
    const count = Math.max(0, Math.floor(Number(value) || 0));
    updateMergePlan(shift, (plan) => {
      const key = getStandKey(routeName, standName);
      return { counts: { ...plan.counts, [key]: { ...plan.counts[key], [field]: count } } };
    });
  };

  const shiftConfig = useMemo(() => {
    if (isMerging) {
      return {
        routes: mergedRoutes,
        assigned: mergePlans[shift]?.assignments || [],
        setAssigned: (next) =>
          updateMergePlan(shift, (plan) => ({
            assignments: typeof next === "function" ? next(plan.assignments) : next,
          })),
        routeLabel: `${shiftLabel} Assignment`,
      };
    }
    return {
      routes: routesByShift[shift] || [],
      assigned: assignments[shift] || [],
      setAssigned: (next) => setShiftAssignments(shift, next),
      routeLabel: `${shiftLabel} Assignment`,
    };
  }, [isMerging, mergedRoutes, mergePlans, shift, shiftLabel, routesByShift, assignments, setShiftAssignments]);

  const isBusSelected = Object.keys(selectedBus).length > 0;
  const overload = Math.max(0, ...(getKeyShifts(shift, shifts) || []).map((s) => s.defaultOverload));
  // Most this bus may carry, the same rule the automatic planner uses.
  const largest = Math.max(1, ...(activeBuses || []).map((b) => Number(b.capacity)));
  const limit = busLimit(Number(selectedBus.capacity || 0), overload, largest);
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
        const base = getStandKey(stand.route, normalizeStandName(standName));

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
      (tempSelect.boys || []).forEach((s) => assigned.boys.add(getStandKey(s.route, s.name)));
    }
    if (tempSelect?.girls) {
      (tempSelect.girls || []).forEach((s) => assigned.girls.add(getStandKey(s.route, s.name)));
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
        set.add(getStandKey(stand.route, normalizeStandName(stand.originalName ?? stand.name)));
      });
    });
    if (Array.isArray(tempSelect)) {
      tempSelect.forEach((s) => set.add(getStandKey(s.route, s.name)));
    }
    return Array.from(set);
  }, [shiftConfig.assigned, tempSelect, editingBusId]);

  // Assignments saved before stands carried a route match by name alone.
  const isTaken = (taken, route, name) =>
    taken.includes(getStandKey(route, name)) || taken.includes(getStandKey("", name));
  const isSame = (a, route, name) => getStandKey(a.route, a.name) === getStandKey(route, name);

  const handleStandSelect = (stand, route) => {
    if (!stand) return toast.error("Invalid stand data!");
    if (!isBusSelected) return toast.error("Please select a bus first!");

    const baseName = normalizeStandName(stand.name);
    if (separateGender) {
      const assignedNames = assignedStandNamesGendered[activeGender] || [];
      if (isTaken(assignedNames, route, baseName)) {
        return toast.error("This stand is already assigned for this gender!");
      }
      const alreadySelected = (tempSelect[activeGender] || []).some(
        (s) => isSame(s, route, baseName)
      );
      if (alreadySelected) return toast.error("This stand is already selected!");

      const studentsCount = getStudentCount(stand, activeGender);
      if (studentsCount <= 0) return toast.error(`No ${activeGender} available at this stand!`);

      const currentTotal = (tempSelect[activeGender] || []).reduce(
        (sum, s) => sum + Number(s.students || 0),
        0
      );
      if (currentTotal + studentsCount > limit) {
        return toast.error(`This bus may carry at most ${limit} students.`);
      }

      setTempSelect((prev) => ({
        ...prev,
        [activeGender]: [...(prev[activeGender] || []), { name: baseName, route, students: studentsCount, gender: activeGender }],
      }));
    } else {
      if (isTaken(assignedStandNamesMixed, route, baseName)) {
        return toast.error("This stand is already assigned!");
      }
      const exists = (tempSelect || []).some((s) => isSame(s, route, baseName));
      if (exists) return toast.error("This stand is already selected!");

      const totalStudents = Number(stand.boys || 0) + Number(stand.girls || 0);
      if (totalStudents <= 0) return toast.error("No students available at this stand!");

      const currentTotal = (tempSelect || []).reduce((sum, s) => sum + Number(s.students || 0), 0);
      if (currentTotal + totalStudents > limit) {
        return toast.error(`This bus may carry at most ${limit} students.`);
      }
      setTempSelect((prev) => [...(prev || []), { name: baseName, route, students: totalStudents }]);
    }
  };

  const handleRemoveSelected = (stand, gender = null) => {
    const keep = (s) => !isSame(s, stand.route, stand.name);
    if (separateGender) {
      setTempSelect((prev) => ({ ...prev, [gender]: (prev[gender] || []).filter(keep) }));
    } else {
      setTempSelect((prev) => (prev || []).filter(keep));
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
          route: s.route,
          students: Number(s.total ?? s.students ?? 0),
          gender: "boys",
        }));
      const girls = (bus.stands || [])
        .filter((s) => (s.gender || bus.gender) === "girls")
        .map((s) => ({
          name: normalizeStandName(s.originalName ?? s.name),
          route: s.route,
          students: Number(s.total ?? s.students ?? 0),
          gender: "girls",
        }));
      setTempSelect({ boys, girls });
      setActiveGender(bus.gender || (girls.length > boys.length ? "girls" : "boys"));
    } else {
      const combined = (bus.stands || []).map((s) => ({
        name: normalizeStandName(s.originalName ?? s.name),
        route: s.route,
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
    if (!isBusSelected) {
      toast.error("Please select a bus first!");
      return;
    }

    if (separateGender) {
      const standsForGender = Array.isArray(tempSelect?.[activeGender])
        ? tempSelect[activeGender]
        : [];
      if (standsForGender.length === 0) {
        toast.error(`Please select at least one stand for ${activeGender}!`);
          return;
      }
      const allStands = standsForGender.map((stand) => ({
        name: normalizeStandName(stand.name),
        route: stand.route,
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
          route: stand.route,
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

  const routes = shiftConfig.routes || [];
  const route = routes.find((r) => r.name === pickedRoute);
  const hasGender = mergeHasGender(shift, shifts);
  const picked = separateGender
    ? (Array.isArray(tempSelect?.[activeGender]) ? tempSelect[activeGender] : [])
    : (Array.isArray(tempSelect) ? tempSelect : []);
  const students = picked.reduce((sum, s) => sum + Number(s.students || 0), 0);

  // With merged shifts a stop may have students only after its counts are edited.
  const countFor = (stand) => {
    if (!separateGender) return Number(stand.boys || 0) + Number(stand.girls || 0);
    return getStudentCount(stand, activeGender);
  };
  // The bus that already has this stop, for the gender on screen.
  const busOf = (routeName, standName) => {
    const name = normalizeStandName(standName);
    return (shiftConfig.assigned || []).find(
      (bus) => getBusId(bus) !== editingBusId && (bus.stands || []).some((s) => {
        const gender = s.gender || bus.gender;
        return (!separateGender || !gender || gender === activeGender)
          && (!s.route || s.route === routeName)
          && getStandKey("", normalizeStandName(s.originalName ?? s.name)) === getStandKey("", name);
      })
    );
  };
  const stopsOf = (r) => (r.stands || []).filter((stand) => editingCounts || countFor(stand) > 0);
  const isDone = (r) => stopsOf(r).length > 0 && stopsOf(r).every((s) => busOf(r.name, s.name));
  const isPicked = (routeName, standName) =>
    picked.some((s) => isSame(s, routeName, normalizeStandName(standName)));

  const toggleStop = (stand, routeName) => {
    const name = normalizeStandName(stand.name);
    if (isPicked(routeName, name)) {
      return handleRemoveSelected({ route: routeName, name }, separateGender ? activeGender : null);
    }
    handleStandSelect(stand, routeName);
  };

  return (
    <PlannerFrame
      action={
        (shiftConfig.assigned || []).length > 0 && (
          <Button label="Clear shift plan" variant="destructive" size="sm" onClick={handleClearClick} />
        )
      }
      start={
        <LayoutPanel width={320} hasDivider isScrollable padding={4} label="Setup">
          <VStack gap={5}>
            <VStack gap={2}>
              <Selector
                label="1. Select Shift"
                value={singleShift}
                isDisabled={isMerging}
                onChange={setPickedShift}
                options={shifts.map((s) => ({ value: String(s.id), label: s.name }))}
              />
              {shifts.length > 1 && (
                <Switch
                  label="Merge two shifts"
                  value={mergeOn}
                  onChange={(on) => {
                    if (on && !mergePair.includes(singleShift)) setPickedPair([singleShift, mergePair[1]]);
                    setMergeOn(on);
                  }}
                />
              )}
              {isMerging && (
                <HStack gap={2}>
                  {[0, 1].map((index) => (
                    <Selector
                      key={index}
                      label={index ? "Second shift" : "First shift"}
                      value={mergePair[index]}
                      onChange={(value) => {
                        const next = [...mergePair];
                        next[index] = value;
                        if (next[0] === next[1]) next[1 - index] = mergePair[index];
                        setPickedPair(next);
                      }}
                      options={shifts.map((s) => ({ value: String(s.id), label: s.name }))}
                    />
                  ))}
                </HStack>
              )}
            </VStack>

            {canSeparateGender && (
              <VStack gap={2}>
                <Text weight="bold">2. Gender Mode</Text>
                <SegmentedControl label="Gender mode" value={separateGender ? "separate" : "combine"} onChange={(v) => changeGenderMode(v === "separate")}>
                  <SegmentedControlItem value="separate" label="Separate" />
                  <SegmentedControlItem value="combine" label="Combine" />
                </SegmentedControl>
              </VStack>
            )}

            <Selector
              label={`${canSeparateGender ? 3 : 2}. Select Bus`}
              placeholder="Pick a bus"
              hasSearch
              searchPlaceholder="Search buses..."
              value={getBusId(selectedBus) || null}
              onChange={(value) => {
                const bus = (activeBuses || []).find((b) => getBusId(b) === value);
                if (!bus) return;
                setSelectedBus({ ...bus, number: bus.number || bus.id });
                setTempSelect(separateGender ? { boys: [], girls: [] } : []);
              }}
              options={availableBuses.map((bus) => ({
                value: getBusId(bus),
                label: `Bus ${bus.number || bus.id} (${bus.capacity} seats)`,
              }))}
            />

            <VStack gap={2}>
              <Text weight="bold">{`${canSeparateGender ? 4 : 3}. Select Route`}</Text>
              <List density="compact">
                {routes.map((r) => (
                  <ListItem
                    key={r.name}
                    label={r.name}
                    isSelected={r.name === pickedRoute}
                    endContent={isDone(r) ? <CircleCheck size={14} /> : null}
                    onClick={() => setPickedRoute(r.name === pickedRoute ? "" : r.name)}
                  />
                ))}
              </List>
              {!routes.length && <Text type="supporting">No routes for this shift</Text>}
            </VStack>
          </VStack>
        </LayoutPanel>
      }
      content={
        <LayoutContent isScrollable padding={4}>
          <VStack gap={4} className="h-full">
            <HStack justify="between" vAlign="center" gap={2} wrap="wrap">
              <VStack>
                <Heading level={3}>{route ? `Stops: ${route.name}` : "Select a route"}</Heading>
                {picked.length > 0 && (
                  <Text type="supporting">{`${picked.length} stop(s) selected, ${students} students`}</Text>
                )}
              </VStack>
              <HStack gap={2} vAlign="center">
                {separateGender && (
                  <SegmentedControl label="Gender" value={activeGender} onChange={setActiveGender}>
                    <SegmentedControlItem value="boys" label="Boys" />
                    <SegmentedControlItem value="girls" label="Girls" />
                  </SegmentedControl>
                )}
                {isMerging && editingCounts && (
                  <Button label="Reset counts" variant="ghost" size="sm" onClick={() => updateMergePlan(shift, () => ({ counts: {} }))} />
                )}
                {isMerging && (
                  <Button label={editingCounts ? "Done" : "Edit counts"} variant="secondary" size="sm" onClick={() => setEditingCounts((on) => !on)} />
                )}
                {picked.length > 0 && (
                  <Button label="Clear" variant="ghost" size="sm" onClick={() => setTempSelect(separateGender ? { ...tempSelect, [activeGender]: [] } : [])} />
                )}
                <Button label="Confirm Run" variant="primary" size="sm" icon={<CircleCheck size={16} />} isDisabled={!isBusSelected || !picked.length} onClick={handleSave} />
              </HStack>
            </HStack>

            {isBusSelected && (
              <ProgressBar
                label={`Bus ${selectedBus.number}: ${students} / ${selectedBus.capacity} students${students > selectedBus.capacity ? ` (+${students - selectedBus.capacity} overload)` : ""}`}
                value={Math.min(students, limit)}
                max={limit || 1}
                variant={students > selectedBus.capacity ? "warning" : "success"}
              />
            )}

            {!route ? (
              <StackItem size="fill">
                <VStack hAlign="center" justify="center" className="h-full">
                  <EmptyState icon={<MapPin size={40} />} title="Select a route to see stops" />
                </VStack>
              </StackItem>
            ) : (
              <List hasDividers>
                {stopsOf(route).map((stand, index) => {
                  const taken = busOf(route.name, stand.name);
                  const selected = isPicked(route.name, stand.name);
                  return (
                    <ListItem
                      key={stand.name}
                      label={`${index + 1}. ${stand.name}`}
                      description={taken ? `Bus ${taken.number}` : undefined}
                      isSelected={selected}
                      isDisabled={Boolean(taken) && !editingCounts}
                      onClick={editingCounts ? undefined : () => toggleStop(stand, route.name)}
                      endContent={
                        editingCounts ? (
                          <HStack gap={2}>
                            {(hasGender ? ["boys", "girls"] : ["boys"]).map((field) => (
                              <NumberInput
                                key={field}
                                label={hasGender ? field : "students"}
                                isLabelHidden
                                units={hasGender ? field : "students"}
                                min={0}
                                isIntegerOnly
                                value={Number(stand[field] || 0)}
                                onChange={(value) => handleCountChange(route.name, stand.name, field, value)}
                              />
                            ))}
                          </HStack>
                        ) : (
                          <HStack gap={2} vAlign="center">
                            <Text type="supporting">
                              {hasGender ? `B:${stand.boys} G:${stand.girls}` : `${stand.boys} students`}
                            </Text>
                            {selected && <CircleCheck size={18} />}
                          </HStack>
                        )
                      }
                    />
                  );
                })}
              </List>
            )}
          </VStack>
        </LayoutContent>
      }
      end={
        <LayoutPanel width={420} hasDivider isScrollable padding={4} label="Assigned buses">
          <VStack gap={4}>
            <VStack>
              <Heading level={3}>{`${shiftLabel} buses`}</Heading>
              <Text type="supporting">{`${(shiftConfig.assigned || []).length} bus(es) planned`}</Text>
            </VStack>
            {(shiftConfig.assigned || []).length > 0 ? (
              <VStack gap={4}>
                <RouteSheet assignedBuses={shiftConfig.assigned} />
                <List density="compact" hasDividers>
                  {shiftConfig.assigned.map((bus) => (
                    <ListItem
                      key={getBusId(bus)}
                      label={`Bus ${bus.number || bus.id}`}
                      description={`${bus.assigned} / ${bus.capacity}, ${bus.stands.length} stands, ${bus.gender || "mixed"}`}
                      endContent={
                        <HStack gap={1}>
                          <Button label="Edit" variant="ghost" size="sm" isIconOnly icon={<Pencil size={14} />} onClick={() => handleEditBus(bus)} />
                          <Button label="Delete" variant="ghost" size="sm" isIconOnly icon={<Trash2 size={14} />} onClick={() => handleRemoveBus(getBusId(bus))} />
                        </HStack>
                      }
                    />
                  ))}
                </List>
              </VStack>
            ) : (
              <EmptyState isCompact title="No buses yet" description="Pick a bus and its stops, then Confirm Run" />
            )}
            {shift && (
              <SavedAssignments
                shift={shift}
                onLoaded={(loaded) => {
                  const merged = loaded.includes("+");
                  setMergeOn(merged);
                  if (merged) setPickedPair(loaded.split("+"));
                  else setPickedShift(loaded);
                }}
              />
            )}
          </VStack>
      <ConfirmDeleteDialog
        request={confirmingClear ? {
          title: `Clear ${shiftLabel} assignments?`,
          message: `This removes every bus assigned for ${shiftLabel}. Saved assignments are not deleted.`,
          confirmLabel: "Clear",
        } : null}
        onCancel={() => setConfirmingClear(false)}
        onConfirm={handleReassign}
      />
      <ConfirmDeleteDialog
        request={pendingGenderMode ? {
          title: `${pendingGenderMode.separate ? "Separate" : "Combine"} boys and girls?`,
          message: `Switching clears every bus assigned for ${shiftLabel}. Saved assignments are not deleted.`,
          confirmLabel: "Switch and clear",
        } : null}
        onCancel={() => setPendingGenderMode(null)}
        onConfirm={() => applyGenderMode(pendingGenderMode.separate)}
      />
        </LayoutPanel>
      }
    />
  );
};

export default Manual;
