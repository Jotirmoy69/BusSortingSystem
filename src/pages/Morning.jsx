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
import "../styles/primer.css";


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
    <div className="pb pb-page min-h-screen pt-8 p-6" data-color-mode="light">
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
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

          <div className="pb-box p-4">
            <div className="flex justify-between items-center mb-4">
              <h2 className="pb-card-title">
                Selected Stands
              </h2>
              <span className="pb-counter">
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
                    <div className="mb-2">
                      <FaPlus className="text-xl" />
                    </div>
                    <p className="pb-muted">No stands selected</p>
                    <p className="pb-muted text-sm mt-1">
                      Select stands from the list below
                    </p>
                  </motion.div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {tempSelect.map((stand, idx) => (
                      <motion.div
                        key={idx}
                        layout
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="pb-box-subtle p-2 px-3 relative group"
                      >
                        <div className="flex justify-between items-center">
                          <h4 className="text-sm font-semibold">
                            {stand.name}
                          </h4>
                          <span className="pb-counter">
                            {stand.students} students
                          </span>
                        </div>

                        <Button label="Close" variant="ghost" size="md" icon={<HiOutlineX className="pb-text-danger text-sm" />} isIconOnly
                          onClick={() => handleRemoveSelected(stand.name)}
                          className="pb-btn !absolute -top-2 -right-2 !min-h-6 !p-0.5 z-10"
                        />
                      </motion.div>
                    ))}
                  </div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        <div className="pb-box p-4 mb-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="pb-card-title">
              Available Stands
            </h2>
            <span className="pb-counter">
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
                <div className="flex justify-center mb-2">
                  <FaPlus className="pb-muted text-xl" />
                </div>
                <p className="pb-card-title">
                  All stands have been assigned
                </p>
                <p className="pb-muted text-sm mt-1">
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
                  className="mb-4 last:mb-0"
                >
                  <div className="flex items-center gap-2 mb-2">
                    <h3 className="text-sm font-semibold">
                      {route.name}
                    </h3>
                    {route.stands.length === 0 && (
                      <span className="pb-counter pb-text-success">
                        All assigned
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
                    {route.stands.map((stand, sidx) => (
                      <motion.div
                        key={sidx}
                        className="pb-tile p-2 px-3 relative overflow-hidden group"
                        onClick={() => handleStandSelect(stand)}
                      >
                        <div className="flex justify-between items-center">
                          <h4 className="text-sm font-semibold">
                            {stand.name}
                          </h4>
                          <span className="pb-counter">
                            {(stand.boys || 0) + (stand.girls || 0)} students
                          </span>
                        </div>

                        <div className="pb-tile-hover absolute inset-0 flex items-center justify-center text-sm font-semibold opacity-0 group-hover:opacity-100 transition-opacity">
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
            className="pb-btn pb-btn-icon !w-9 !min-h-9 !border-[var(--pb-border)]"
          >
            <FaArrowLeftLong className="text-xl" />
          </motion.div>
        </Link>

      </div>
    </div>
  );
}
