import React from "react";
import { useAppContext } from "../context/context";
import { motion } from "framer-motion";
import { Button } from "@astryxdesign/core/Button";
import { AcademicCap, ArrowRight, Eye, Sun, XMark } from "@medusajs/icons";
import { toast } from "sonner";
import { getMergedPlans, getShiftLabel } from "../utils/mergeShifts";
import usePresets from "../hooks/usePresets";
const MotionButton = motion.create(Button);


const PrePrint = ({ setprePrintShow }) => {
  const { ipcRenderer } = window.require("electron");

  const { assignedBuses, assignedBusesDay, assignedBusesCollege, mergePlans } =
    useAppContext();
  const { presets } = usePresets();
  const openAssignmentTable = (buses, shift) => {
    if (!buses?.length) {
      toast.error("No buses assigned to the " + shift + " Shift");
      return;
    }
    try {
      ipcRenderer.send("open-new-window", { buses, shift });
      toast.success(shift + " assignment table opened");
      setprePrintShow(false);
    } catch (error) {
      console.error("Failed to open assignment table:", error);
      toast.error("Unable to open assignment table: " + (error.message || "Unknown error"));
    }
  };
  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15, ease: "easeOut" }}
      // Without onUpdate the fade runs natively and flashes for a frame.
      onUpdate={() => {}}
      className="pb-backdrop fixed inset-0 z-[100] flex items-center justify-center p-6"
      onClick={() => setprePrintShow(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pb-dialog max-w-lg w-full p-5 relative overflow-hidden"
      >
        <MotionButton label="Close" variant="ghost" size="md" icon={<XMark />} isIconOnly
          onClick={() => setprePrintShow(false)}
          transition={{ duration: 0.12, ease: "easeOut" }}
          className="pb-btn pb-btn-icon !absolute top-3 right-3"
        />

        <div className="mb-4 pr-8">
          <div className="hidden">
            <Eye className="h-7 w-7" />
          </div>
          <h2 className="pb-card-title">Open Assignment Table</h2>
          <p className="pb-muted mt-1 text-sm">Choose a shift to show its assignment table in a separate window.</p>
        </div>

        <div className="grid grid-cols-1 gap-2">
          <MotionButton label="Morning Shift" variant="secondary" size="md"
            icon={<Sun className="h-5 w-5 pb-muted" />}
            endContent={<ArrowRight className="h-5 w-5 pb-muted" />}
            onClick={() => openAssignmentTable(assignedBuses, "Morning")}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="pb-btn pb-row-button"
          />

          <MotionButton label="Day Shift" variant="secondary" size="md"
            icon={<Sun className="h-5 w-5 pb-muted" />}
            endContent={<ArrowRight className="h-5 w-5 pb-muted" />}
            onClick={() => openAssignmentTable(assignedBusesDay, "Day")}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="pb-btn pb-row-button"
          />

          <MotionButton label="College Shift" variant="secondary" size="md"
            icon={<AcademicCap className="h-5 w-5 pb-muted" />}
            endContent={<ArrowRight className="h-5 w-5 pb-muted" />}
            onClick={() => openAssignmentTable(assignedBusesCollege, "College")}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="pb-btn pb-row-button"
          />

          {getMergedPlans(mergePlans).map(({ shift, buses }) => (
            <MotionButton key={shift} label={`${shift} (merged)`} variant="secondary" size="md"
              endContent={<ArrowRight className="h-5 w-5 pb-muted" />}
              onClick={() => openAssignmentTable(buses, shift)}
              transition={{ duration: 0.12, ease: "easeOut" }}
              className="pb-btn pb-row-button"
            />
          ))}
        </div>

        {presets.length > 0 && (
          <div className="mt-4 pt-3 border-t border-[var(--pb-border-muted)]">
            <h3 className="pb-muted text-xs font-semibold mb-2">Saved assignments</h3>
            <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto custom-scrollbar">
              {presets.map((preset) => (
                <MotionButton key={preset.id} label={`${preset.name} · ${getShiftLabel(preset.shift)}`} variant="secondary" size="md"
                  endContent={<ArrowRight className="h-5 w-5 pb-muted" />}
                  onClick={() => openAssignmentTable(preset.assignments, getShiftLabel(preset.shift))}
                  transition={{ duration: 0.12, ease: "easeOut" }}
                  className="pb-btn pb-row-button shrink-0"
                />
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 pt-3 border-t border-[var(--pb-border-muted)]">
          <p className="pb-muted text-xs">Opens in a new window</p>
      </div>
      </div>
    </motion.div>
  );
};

export default PrePrint;
