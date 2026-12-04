import React, { useState, useEffect } from "react";
import { useAppContext } from "../context/context";
import { Button } from "@astryxdesign/core/Button";
import { FaArrowLeftLong, HiOutlineX, FaPlus } from "../components/MedusaIcons";
import { toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import AssignmentTable from "../components/AssignmentTable";
import AssignmentTopBar from "../components/AssignmentTopBar";
import BusSelectionCard from "../components/BusSelectionCard";
import { motion, AnimatePresence } from "framer-motion";
import { 
  normalizeStandName, 
  getAvailableBuses, 
  getAssignedStandNames,
  getBusId,
  getStudentCount,
  calculateOccupancy
} from "../utils/busUtils";


/**
 * Boys/Girls bus assignment page shared by the Day and College shifts.
 * Each shift supplies its own data (from context) and a few labels via props.
 */
export default function GenderShiftAssignment({
  title,
  subtitle,
  resetLabel,
  routeLabel,
  tableMode,
  extraFields = () => ({}),
  stands = [],
  assignedBuses = [],
  setAssignedBuses,
}) {
  const navigate = useNavigate();
  const [selected, setSelected] = useState({});
  const [tempSelect, setTempSelect] = useState({ boys: [], girls: [] });
  const [activeTab, setActiveTab] = useState("boys");
  const [saving, setSaving] = useState(false);
  const [overloadSize, setOverloadSize] = useState(25);

  const { activeBuses = [] } = useAppContext();

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === "Escape") navigate("/");
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [navigate]);

  const editingBusId = getBusId(selected);
  const isBusSelected = Object.keys(selected).length > 0;
  const availableBusesList = getAvailableBuses(activeBuses, assignedBuses, editingBusId);
  const assignedStandNames = getAssignedStandNames(assignedBuses, tempSelect, editingBusId);

  const handleStandSelect = (stand) => {
    if (!stand) {
      toast.error("Invalid stand data!");
      return;
    }

    if (!isBusSelected) {
      toast.error("Please select a bus before adding stands!");
      return;
    }

    const baseName = normalizeStandName(stand.name);
    const assignedNames = assignedStandNames[activeTab] || [];

    if (assignedNames.includes(baseName)) {
      toast.error(`This stand is already assigned for ${activeTab}!`);
      return;
    }

    if ((tempSelect[activeTab] || []).some((s) => normalizeStandName(s.name) === baseName)) {
      toast.error("This stand is already selected!");
      return;
    }

    const studentsCount = getStudentCount(stand, activeTab);
    if (studentsCount <= 0) {
      toast.error(`No ${activeTab} available at this stand!`);
      return;
    }

    const currentTotal = (tempSelect[activeTab] || []).reduce(
      (sum, s) => sum + Number(s.students || 0),
      0
    );
    const maxCapacity = Number(selected.capacity || 0) + overloadSize;

    if (currentTotal + studentsCount > maxCapacity) {
      toast.error(`Cannot exceed bus capacity by more than ${overloadSize} students!`);
      return;
    }

    setTempSelect((prev) => ({
      ...prev,
      [activeTab]: [...(prev[activeTab] || []), { name: baseName, students: studentsCount, gender: activeTab }],
    }));
  };

  const handleRemoveSelected = (standName, gender) => {
    const baseName = normalizeStandName(standName);
    setTempSelect((prev) => ({
      ...prev,
      [gender]: (prev[gender] || []).filter(
        (s) => normalizeStandName(s.name) !== baseName
      ),
    }));
  };

  const handleEditBus = (bus) => {
    const boysStands = (bus.stands || [])
      .filter((stand) => stand.gender !== "girls")
      .map((stand) => ({
        name: normalizeStandName(stand.originalName ?? stand.name),
        students: Number(stand.total ?? stand.students ?? 0),
        gender: "boys",
      }));

    const girlsStands = (bus.stands || [])
      .filter((stand) => stand.gender === "girls")
      .map((stand) => ({
        name: normalizeStandName(stand.originalName ?? stand.name),
        students: Number(stand.total ?? stand.students ?? 0),
        gender: "girls",
      }));

    const busId = getBusId(bus);
    setAssignedBuses((prev) => (prev || []).filter((b) => getBusId(b) !== busId));
    setSelected({ ...bus, number: bus.number || bus.id });
    setTempSelect({ boys: boysStands, girls: girlsStands });
    setActiveTab(girlsStands.length > boysStands.length ? "girls" : "boys");
  };

  const handleRemoveBus = (busId) => {
    const id = String(busId);
    setAssignedBuses((prev) => (prev || []).filter((bus) => getBusId(bus) !== id));
    if (getBusId(selected) === id) {
      setSelected({});
      setTempSelect({ boys: [], girls: [] });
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

    const tabStands = tempSelect[activeTab] || [];
    if (tabStands.length === 0) {
      toast.error(`Please select at least one stand for ${activeTab}!`);
      setSaving(false);
      return;
    }

    const allStands = tabStands.map((stand) => ({
      name: normalizeStandName(stand.name),
      total: Number(stand.students),
      gender: stand.gender || activeTab,
    }));

    const totalStudents = allStands.reduce(
      (sum, s) => sum + (s.total || 0),
      0
    );

    const busNumber = selected.number || selected.id;
    const newAssignment = {
      id: getBusId(selected),
      number: busNumber,
      capacity: Number(selected.capacity),
      assigned: totalStudents,
      stands: allStands,
      route: routeLabel,
      ...extraFields(activeTab),
    };

    setAssignedBuses((prev) => [...(prev || []), newAssignment]);

    setTempSelect((prev) => ({ ...prev, [activeTab]: [] }));
    setSelected({});
    toast.success(`Bus ${busNumber} assigned for ${activeTab}!`);
    setSaving(false);
  };

  const handleReassign = () => {
    if ((assignedBuses || []).length > 0) {
      setAssignedBuses([]);
      toast.success(`All ${resetLabel} assignments cleared`);
    } else {
      toast.info(`No ${resetLabel} assignments found`);
    }
    setSelected({});
    setTempSelect({ boys: [], girls: [] });
  };

  const availableStands = (stands || []).map((route) => ({
      ...route,
      stands: (route.stands || []).map((stand) => ({
        ...stand,
        boys: Number(stand.boys || 0),
        girls: Number(stand.girls || 0),
      })),
  }));

  const totalSelectedStudents = (tempSelect[activeTab] || []).reduce(
    (sum, s) => sum + Number(s.students || 0),
    0
  );
  const occupancyPercentage = isBusSelected
    ? calculateOccupancy(totalSelectedStudents, selected.capacity) 
    : 0;

  const getFilteredStands = (route) => {
    return (route.stands || []).filter((stand) => {
      const studentCount = getStudentCount(stand, activeTab);
      const isAssigned = (assignedStandNames[activeTab] || []).includes(
        normalizeStandName(stand.name)
      );
      return studentCount > 0 && !isAssigned;
    });
  };

  const availableStandCount = availableStands.reduce(
    (acc, route) => acc + getFilteredStands(route).length,
    0
  );
  const hasAvailableStands = availableStands.some((route) => getFilteredStands(route).length > 0);
  const allStandsAssigned = !hasAvailableStands;

  return (
    <div className="min-h-screen bg-gray-50 pt-14 font-sans p-6">
      <div className="max-w-7xl mx-auto">
        <AssignmentTopBar
          title={title}
          subtitle={subtitle}
          showOverload={isBusSelected}
          overload={overloadSize}
          onOverloadChange={setOverloadSize}
          saving={saving}
          isSaveDisabled={!isBusSelected || (tempSelect[activeTab] || []).length === 0}
          onSave={handleSave}
          onReset={handleReassign}
        />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          <BusSelectionCard
            buses={activeBuses}
            availableBuses={availableBusesList}
            selected={selected}
            onSelect={setSelected}
            onClear={() => {
              setSelected({});
              setTempSelect({ boys: [], girls: [] });
            }}
            summaryText={`${(tempSelect[activeTab] || []).length} stand${(tempSelect[activeTab] || []).length !== 1 ? "s" : ""} selected (${activeTab})`}
            occupancyTitle={`Occupancy (${activeTab})`}
            occupancyText={`${totalSelectedStudents}/${selected.capacity || 0} students`}
            totalSelected={totalSelectedStudents}
            occupancyPercentage={occupancyPercentage}
            warningText={`Warning: Over capacity by ${totalSelectedStudents - Number(selected.capacity || 0)} students`}
          />

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-gray-800">
                Selected Stands
              </h2>
              <span className="text-xs font-medium px-2 py-1 bg-purple-100 text-purple-800 rounded-full">
                {(tempSelect.boys || []).length +
                  (tempSelect.girls || []).length}{" "}
                selected
              </span>
            </div>

            <div className="flex border-b border-gray-200 mb-4">
              <Button label="Boys" variant="ghost" size="md"
                className={`py-2 px-4 font-medium text-sm flex items-center gap-2 ${
                  activeTab === "boys"
                    ? "text-purple-600 border-b-2 border-purple-600"
                    : "text-gray-500 hover:text-gray-700"
                }`}
                onClick={() => setActiveTab("boys")}
              >
                Boys {(tempSelect.boys || []).length > 0 ? `(${(tempSelect.boys || []).length})` : ""}
              </Button>
              <Button label="Girls" variant="ghost" size="md"
                className={`py-2 px-4 font-medium text-sm flex items-center gap-2 ${
                  activeTab === "girls"
                    ? "text-purple-600 border-b-2 border-purple-600"
                    : "text-gray-500 hover:text-gray-700"
                }`}
                onClick={() => setActiveTab("girls")}
              >
                Girls {(tempSelect.girls || []).length > 0 ? `(${(tempSelect.girls || []).length})` : ""}
              </Button>
            </div>

            <div className="h-48 z-99 overflow-y-auto pr-2 custom-scrollbar">
              <AnimatePresence mode="wait">
                {(tempSelect[activeTab] || []).length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="h-full flex flex-col items-center justify-center text-gray-400"
                  >
                    <div className="bg-gray-100 p-4 rounded-full mb-3">
                      <FaPlus className="text-xl" />
                    </div>
                    <p className="text-gray-500">
                      No {activeTab} stands selected
                    </p>
                    <p className="text-sm mt-1 text-gray-400">
                      Select stands from the list below
                    </p>
                  </motion.div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(tempSelect[activeTab] || []).map((stand, idx) => (
                      <motion.div
                        key={`${activeTab}-${idx}`}
                        layout
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        whileHover={{ y: -3 }}
                        className="bg-gray-50 border border-gray-200 rounded-lg p-3 relative group"
                      >
                        <div className="flex justify-between items-center">
                          <h4 className="font-medium text-gray-800">
                            {stand.name}
                          </h4>
                          <span className="text-sm font-semibold bg-purple-600 text-white px-2 py-0.5 rounded">
                            {stand.students} {activeTab}
                          </span>
                        </div>

                        <Button label="Close" variant="ghost" size="md" icon={<HiOutlineX className="text-red-500 text-lg" />} isIconOnly
                          onClick={() =>
                            handleRemoveSelected(stand.name, activeTab)
                          }
                          className="absolute -top-2 -right-2 bg-white rounded-full p-1 shadow-md border border-gray-200 hover:bg-red-50 z-10"
                        />
                      </motion.div>
                    ))}
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm p-6 mb-6 border border-gray-100">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-semibold text-gray-800">
              Available Stands
            </h2>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium px-2 py-1 bg-purple-100 text-purple-800 rounded-full">
                {availableStandCount} stands
              </span>
              <span className="text-xs font-medium px-2 py-1 bg-blue-100 text-blue-800 rounded-full">
                Showing: {activeTab}
              </span>
              <span className="text-xs font-medium px-2 py-1 bg-green-100 text-green-800 rounded-full">
                {allStandsAssigned ? "All assigned" : "Available"}
              </span>
            </div>
          </div>

          <div className="max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
            {allStandsAssigned ? (
              <div className="py-10 text-center text-gray-500">
                <div className="bg-gray-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3">
                  <FaPlus className="text-2xl text-gray-400" />
                </div>
                <p className="text-lg font-medium">
                  All stands have been assigned
                </p>
                <p className="text-sm mt-1 text-gray-400">
                  Reset assignments to free up stands
                </p>
              </div>
            ) : availableStands.length === 0 ? (
              <div className="py-10 text-center text-gray-500">
                <div className="bg-gray-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3">
                  <FaPlus className="text-2xl text-gray-400" />
                </div>
                <p className="text-lg font-medium">
                  No stands available for assignment
                </p>
              </div>
            ) : (
              availableStands.map((route, idx) => {
                const filteredStands = getFilteredStands(route);

                if (filteredStands.length === 0) {
                  return (
                    <motion.div
                      key={idx}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: idx * 0.05 }}
                      className="mb-8 last:mb-0"
                    >
                      <div className="flex items-center gap-3 mb-4">
                        <h3 className="text-md font-semibold text-gray-800">
                          {route.name}
                        </h3>
                        <span className="text-xs font-medium px-2 py-1 bg-gray-100 text-gray-800 rounded-full">
                          No available {activeTab} stands
                        </span>
                      </div>
                    </motion.div>
                  );
                }

                return (
                  <motion.div
                    key={idx}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: idx * 0.05 }}
                    className="mb-8 last:mb-0"
                  >
                    <div className="flex items-center gap-3 mb-4">
                      <h3 className="text-md font-semibold text-gray-800">
                        {route.name}
                      </h3>
                      <span className="text-xs font-medium px-2 py-1 bg-green-100 text-green-800 rounded-full">
                        {filteredStands.length} available
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                      {filteredStands.map((stand, sidx) => (
                        <motion.div
                          key={sidx}
                          whileHover={{ y: -5 }}
                          whileTap={{ scale: 0.98 }}
                          className="bg-gray-50 border border-gray-200 rounded-lg p-3 relative overflow-hidden group cursor-pointer"
                          onClick={() => handleStandSelect(stand)}
                        >
                          <div className="flex justify-between items-center">
                            <h4 className="font-medium text-gray-800">
                              {stand.name}
                            </h4>
                            <span className="text-sm font-semibold bg-purple-600 text-white px-2 py-0.5 rounded">
                              {activeTab === "boys" ? stand.boys : stand.girls} {activeTab}
                            </span>
                          </div>

                          <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-indigo-600 flex items-center justify-center text-white font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                            <span>Select Stand</span>
                            <FaPlus className="ml-2" />
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                );
              })
            )}
          </div>
        </div>

        <AssignmentTable
          assignedBuses={assignedBuses || []}
          mode={tableMode}
          onEdit={handleEditBus}
          onRemove={handleRemoveBus}
          showGender={true}
        />

        <Link to="/" className="fixed top-6 right-6 z-50">
          <motion.div
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-full w-14 h-14 flex items-center justify-center shadow-lg"
          >
            <FaArrowLeftLong className="text-xl" />
          </motion.div>
        </Link>

      </div>
    </div>
  );
}
