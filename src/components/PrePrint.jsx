import React from "react";
import { useAppContext } from "../context/context";
import { motion } from "framer-motion";
import { Button } from "@astryxdesign/core/Button";
import { AcademicCap, ArrowRight, Eye, Sun, XMark } from "@medusajs/icons";
import { toast } from "sonner";
const MotionButton = motion.create(Button);


const PrePrint = ({ setprePrintShow }) => {
  const { ipcRenderer } = window.require("electron");

  const { assignedBuses, assignedBusesDay, assignedBusesCollege } =
    useAppContext();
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
      className="fixed inset-0 z-[100] flex items-center justify-center p-6 glass"
      onClick={() => setprePrintShow(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="premium-card max-w-xl w-full p-8 sm:p-10 relative overflow-hidden"
      >
        <MotionButton label="Close" variant="ghost" size="md" icon={<XMark />} isIconOnly
          onClick={() => setprePrintShow(false)}
          whileTap={{ scale: 0.98 }}
          transition={{ duration: 0.12, ease: "easeOut" }}
          className="absolute top-6 right-6 p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-colors duration-300"
        />

        <div className="text-center mb-8">
          <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <Eye className="h-7 w-7" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Open Assignment Table</h2>
          <p className="text-slate-500 font-medium mt-2">Choose a shift to show its assignment table in a separate window.</p>
        </div>

        <div className="grid grid-cols-1 gap-3">
          <MotionButton label="Morning Shift" variant="secondary" size="md"
            icon={<Sun className="h-5 w-5 text-amber-500" />}
            endContent={<ArrowRight className="h-5 w-5 text-indigo-500" />}
            onClick={() => openAssignmentTable(assignedBuses, "Morning")}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="w-full justify-between px-5 py-4 rounded-2xl border border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all duration-300"
          />

          <MotionButton label="Day Shift" variant="secondary" size="md"
            icon={<Sun className="h-5 w-5 text-indigo-500" />}
            endContent={<ArrowRight className="h-5 w-5 text-indigo-500" />}
            onClick={() => openAssignmentTable(assignedBusesDay, "Day")}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="w-full justify-between px-5 py-4 rounded-2xl border border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all duration-300"
          />

          <MotionButton label="College Shift" variant="secondary" size="md"
            icon={<AcademicCap className="h-5 w-5 text-violet-500" />}
            endContent={<ArrowRight className="h-5 w-5 text-indigo-500" />}
            onClick={() => openAssignmentTable(assignedBusesCollege, "College")}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="w-full justify-between px-5 py-4 rounded-2xl border border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-indigo-50/50 transition-all duration-300"
          />
        </div>

        <div className="mt-6 pt-5 border-t border-slate-100 text-center">
          <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Opens in a new window</p>
      </div>
      </div>
    </motion.div>
  );
};

export default PrePrint;
