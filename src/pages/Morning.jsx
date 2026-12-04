import React, { useState, useEffect } from "react";
import { useAppContext } from "../context/context";
import { toast } from "sonner";
import { Link, useNavigate } from "react-router-dom";
import AssignmentTable from "../components/AssignmentTable";
import AssignmentTopBar from "../components/AssignmentTopBar";
import BusSelectionCard from "../components/BusSelectionCard";
import { Button } from "@astryxdesign/core/Button";
import { FaArrowLeftLong, HiOutlineX, FaPlus } from "../components/MedusaIcons";
import { motion, AnimatePresence } from "framer-motion";
import { getAvailableBuses, getBusId, calculateOccupancy } from "../utils/busUtils";


export default function Morning() {
  const navigate = useNavigate();
  const [selected, setSelected] = useState({});
  const [tempSelect, setTempSelect] = useState([]);
  const [saving] = useState(false);
  const [manualOverload, setManualOverload] = useState(27);

  const {
    activeBuses,
    stands2,
    assignedBuses,
    setAssignedBuses,
  } = useAppContext();

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === "Escape") navigate("/");
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [navigate]);

  const getAssignedStandNames = () => {
    const standsFromAssignedBuses = assignedBuses.flatMap((bus) =>
      bus.stands.map((stand) => stand.stand || stand.name)
    );
    const standsFromTempSelect = tempSelect.map((stand) => stand.name);
    return [...new Set([...standsFromAssignedBuses, ...standsFromTempSelect])];
  };

  const isBusSelected = Object.keys(selected).length > 0;
  const availableBusesList = getAvailableBuses(activeBuses, assignedBuses);
  const assignedStandNames = getAssignedStandNames();

  const handleStandSelect = (stand) => {
    if (!stand) {
      toast.error("Invalid stand data!");
      return;
    }

    if (!isBusSelected) {
      toast.error("Please select a bus before adding stands!");
      return;
    }

    if (assignedStandNames.includes(stand.name)) {
      toast.error("This stand is already assigned!");
      return;
    }

    const totalStudents = Number(stand.boys || 0) + Number(stand.girls || 0);
    const currentTotal = tempSelect.reduce((sum, s) => sum + s.students, 0);
    const maxCapacity = Number(selected.capacity || 0) + manualOverload;

    if (currentTotal + totalStudents > maxCapacity) {
      toast.error(`Cannot exceed bus capacity by more than ${manualOverload} students!`);
      return;
    }

    setTempSelect((prev) => [...prev, { name: stand.name, students: totalStudents }]);
  };

  const handleRemoveSelected = (standName) => {
    setTempSelect((prev) => prev.filter((s) => s.name !== standName));
  };

  const handleEditBus = (bus) => {
    const standsToReturn = bus.stands.map((stand) => ({
      name: stand.name || stand.stand,
      students: stand.total,
    }));
    const busId = getBusId(bus);
    setAssignedBuses((prev) => prev.filter((b) => getBusId(b) !== busId));
    setSelected({ ...bus, number: bus.number || bus.id });
    setTempSelect(standsToReturn);
  };

  const handleRemoveBus = (busId) => {
    const id = String(busId);
    setAssignedBuses((prev) => prev.filter((bus) => getBusId(bus) !== id));
    if (getBusId(selected) === id) {
      setSelected({});
      setTempSelect([]);
    }
    toast.success("Bus assignment removed");
  };

  const handleSave = () => {
    if (!isBusSelected) return toast.error("Please select a bus first!");
    if (tempSelect.length === 0)
      return toast.error("Please select at least one stand!");

    const totalStudents = tempSelect.reduce((sum, s) => sum + s.students, 0);

    const newAssignment = {
      id: getBusId(selected),
      number: selected.number || selected.id,
      capacity: Number(selected.capacity),
      assigned: totalStudents,
      stands: tempSelect.map((stand) => ({
        name: stand.name,
        total: stand.students,
      })),
      route: "Manual Assignment",
    };

    const busNumber = selected.number || selected.id;
    setAssignedBuses((prev) => [...prev, newAssignment]);
    setSelected({});
    setTempSelect([]);
    toast.success(`Bus ${busNumber} assigned successfully!`);
  };

  const handleReassign = () => {
    if (assignedBuses?.length > 0) {
      setAssignedBuses([]);
      toast.success("All assignments cleared");
    } else {
      toast.info("No assignments found");
    }
    setSelected({});
    setTempSelect([]);
  };

  const availableStands = (stands2 || []).map((route) => ({
      ...route,
    stands: route.stands.filter((stand) => !assignedStandNames.includes(stand.name)),
  }));

  const totalSelectedStudents = tempSelect.reduce((sum, s) => sum + s.students, 0);
  const occupancyPercentage = isBusSelected
    ? calculateOccupancy(totalSelectedStudents, Number(selected.capacity || 0)) 
    : 0;

  return (
    <div className="min-h-screen bg-gray-50 pt-14 font-sans p-6">
      <div className="max-w-7xl mx-auto">
        <AssignmentTopBar
          title="Manual Bus Assignment"
          subtitle="Assign stands to buses manually"
          overload={manualOverload}
          onOverloadChange={setManualOverload}
          saving={saving}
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
              setTempSelect([]);
            }}
            summaryText={`${tempSelect.length} stand${tempSelect.length !== 1 ? "s" : ""} selected`}
            occupancyText={`${totalSelectedStudents}/${selected.capacity || 0} + ${manualOverload} (max: ${Number(selected.capacity || 0) + manualOverload})`}
            totalSelected={totalSelectedStudents}
            occupancyPercentage={occupancyPercentage}
            warningText={`Overloaded by ${totalSelectedStudents - Number(selected.capacity || 0)} students (allowed: +${manualOverload})`}
          />

          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold text-gray-800">
                Selected Stands
              </h2>
              <span className="text-xs font-medium px-2 py-1 bg-purple-100 text-purple-800 rounded-full">
                {tempSelect.length} selected
              </span>
            </div>

            <div className="h-48 z-99 overflow-y-auto pr-2 custom-scrollbar">
              <AnimatePresence>
                {tempSelect.length === 0 ? (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="h-full flex flex-col items-center justify-center text-gray-400"
                  >
                    <div className="bg-gray-100 p-4 rounded-full mb-3">
                      <FaPlus className="text-xl" />
                    </div>
                    <p className="text-gray-500">No stands selected</p>
                    <p className="text-sm mt-1 text-gray-400">
                      Select stands from the list below
                    </p>
                  </motion.div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {tempSelect.map((stand, idx) => (
                      <motion.div
                        key={idx}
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
                            {stand.students} students
                          </span>
                        </div>

                        <Button label="Close" variant="ghost" size="md" icon={<HiOutlineX className="text-red-500 text-lg" />} isIconOnly
                          onClick={() => handleRemoveSelected(stand.name)}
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
            <span className="text-xs font-medium px-2 py-1 bg-purple-100 text-purple-800 rounded-full">
              {availableStands.reduce(
                (acc, route) => acc + route.stands.length,
                0
              )}{" "}
              available
            </span>
          </div>

          <div className="max-h-[500px] overflow-y-auto pr-2 custom-scrollbar">
            {availableStands.length === 0 ? (
              <div className="py-10 text-center text-gray-500">
                <div className="bg-gray-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-3">
                  <FaPlus className="text-2xl text-gray-400" />
                </div>
                <p className="text-lg font-medium">
                  All stands have been assigned
                </p>
                <p className="text-sm mt-1">
                  Reset assignments to free up stands
                </p>
              </div>
            ) : (
              availableStands.map((route, idx) => (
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
                    {route.stands.length === 0 && (
                      <span className="text-xs font-medium px-2 py-1 bg-green-100 text-green-800 rounded-full">
                        All assigned
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                    {route.stands.map((stand, sidx) => (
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
                            {(stand.boys || 0) + (stand.girls || 0)} students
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
              ))
            )}
          </div>
        </div>

        <AssignmentTable
          assignedBuses={assignedBuses}
          mode="manual"
          onEdit={handleEditBus}
          onRemove={handleRemoveBus}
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
