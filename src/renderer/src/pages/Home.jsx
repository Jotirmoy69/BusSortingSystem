import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useAppContext } from "../context/context";
import AssignmentTable from "../components/AssignmentTable";
import PrePrint from "../components/PrePrint";
import { Button } from "@astryxdesign/core/Button";
import { ArrowUpTray, CogSixTooth, Eye } from "@medusajs/icons";
import Announcements from "../components/audio/Announcements";
import { getMergedPlans } from "../utils/mergeShifts";
import SavedAssignments from "../components/SavedAssignments";
import ConfirmDeleteDialog from "../components/ConfirmDeleteDialog";
import "../styles/primer.css";
const MotionButton = motion.create(Button);

const Home = () => {
  const printRef = useRef();
  const [prePrintShow, setprePrintShow] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [table, setTable] = useState("");
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMessage, setUpdateMessage] = useState("");
  const {
    setActiveBuses,
    shifts,
    loadShiftData,
    assignments,
    setAssignments,
    mergePlans,
    setMergePlans,
  } = useAppContext();

  // Every shift, plus any merged day that has buses assigned.
  const reports = [
    ...shifts.map((shift) => ({ key: String(shift.id), shift: shift.name, buses: assignments[shift.id] || [] })),
    ...getMergedPlans(mergePlans, shifts),
  ];
  const current = reports.find((report) => report.key === table) || reports[0] || { key: "", shift: "", buses: [] };
  const showTable = (key) => setTable(key);

  const handleCheckForUpdates = async () => {
    setCheckingUpdate(true);
    setUpdateMessage("Checking for updates…");
    try {
      const result = await window.api.update.check();
      if (result.status === "available") {
        const message = `Update ${result.availableVersion || "available"} found. Downloading in the background.`;
        setUpdateMessage(message);
        toast.success(message);
      } else if (result.status === "current") {
        const message = `You're up to date${result.currentVersion ? ` (${result.currentVersion})` : ""}.`;
        setUpdateMessage(message);
        toast.success(message);
      } else if (result.status === "unavailable") {
        const message = "Update checks are available in the installed app.";
        setUpdateMessage(message);
        toast.info(message);
      } else {
        throw new Error(result.error || "Unable to check for updates.");
      }
    } catch (error) {
      const message = error.message || "Unable to check for updates.";
      setUpdateMessage(message);
      toast.error(message);
    } finally {
      setCheckingUpdate(false);
    }
  };

  const hasAssignments = reports.some((report) => report.buses?.length);

  // Empties the tables only. Saved assignments are stored separately and stay.
  const handleClearAll = () => {
    setConfirmingClear(false);
    const previous = { assignments, mergePlans };
    setAssignments({});
    setMergePlans((plans) =>
      Object.fromEntries(Object.entries(plans).map(([key, plan]) => [key, { ...plan, assignments: [] }]))
    );
    toast.success("All assignments cleared. Saved assignments were kept.", {
      duration: 8000,
      action: {
        label: "Undo",
        onClick: () => {
          setAssignments(previous.assignments);
          setMergePlans(previous.mergePlans);
        },
      },
    });
  };

  const handleClick = () => {
    setprePrintShow(true);
  };

  const fetchBuses = async () => {
    try {
      const res = await window.api.bus.list();
      if (res?.error) {
        toast.error(`Failed to load buses: ${res.error}`);
        return;
      }
      const busData = res.data || [];
      const activeBuses = busData.filter((bus) => bus.isActive === true);
      setActiveBuses(activeBuses);
    } catch (err) {
      console.error("Error fetching buses:", err);
      toast.error("Failed to load bus data. Please restart the application.");
    }
  };

  useEffect(() => {
    fetchBuses();
    loadShiftData().catch((err) => {
      console.error("Error fetching shifts:", err);
      toast.error("Failed to load shifts and routes.");
    });
  }, []);


  const handlePrint = async () => {
    const report = current;
    if (!report.buses?.length) {
      toast.error("No buses assigned to the " + report.shift + " Shift");
      return;
    }

    try {
      const result = await window.api.report.exportPdf(report);
      if (result?.canceled) return;
      if (!result?.success) {
        toast.error("PDF export failed: " + (result?.error || "Unknown error"));
        return;
      }
      toast.success("Assignment PDF exported successfully");
    } catch (error) {
      console.error("Failed to export assignment PDF:", error);
      toast.error("Unable to export PDF: " + (error.message || "Unknown error"));
    }
  };
  return (
    <div className="pb pb-page min-h-screen" data-color-mode="light">
      <MotionConfig reducedMotion="user">
      <nav className="pb-topbar fixed top-0 left-0 right-0 z-50 h-14 px-4 md:px-6 flex justify-between items-center">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="pb-box w-9 h-9 p-1">
            <img src="./bcpsc.png" className="w-full h-full object-contain" alt="BCPSC Logo" />
          </div>
          <h1 className="text-base font-semibold hidden sm:block">
            Bus Management System
          </h1>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <MotionButton label="Clear assignments" variant="secondary" size="md"
            onClick={() => setConfirmingClear(true)}
            isDisabled={!hasAssignments}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="pb-btn"
            title="Remove all assignments from every table. Saved assignments are kept."
          />
          <motion.div whileTap={{ scale: 0.98 }} transition={{ duration: 0.12, ease: "easeOut" }}>
            <Link
              to={"/manual"}
              className="pb-btn"
            >
              Manual
            </Link>
          </motion.div>
          <motion.div whileTap={{ scale: 0.98 }} transition={{ duration: 0.12, ease: "easeOut" }}>
            <Link
              to={"/automation"}
              className="pb-btn pb-btn-primary"
            >
              Automatic
            </Link>
          </motion.div>
          
          <div className="h-5 w-px bg-[var(--pb-border-muted)] mx-1"></div>
          
          <MotionButton label="Display Options" variant="ghost" size="md" icon={<Eye className="h-4 w-4" />} isIconOnly
            onClick={handleClick}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="pb-btn pb-btn-icon"
            title="Display Options"
          />
          <MotionButton label="Export PDF" variant="secondary" size="md"
            onClick={handlePrint}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="pb-btn pb-btn-icon"
            title="Export PDF"
          >
            <ArrowUpTray className="h-4 w-4" />
          </MotionButton>
          <motion.div
            transition={{ duration: 0.12, ease: "easeOut" }}
          >
            <Link
              to={"/settings"}
              className="pb-btn pb-btn-icon"
            >
              <CogSixTooth className="h-4 w-4" />
            </Link>
          </motion.div>
        </div>
      </nav>

      <main className="pt-20 pb-10 px-3 sm:px-4 md:px-6 max-w-7xl mx-auto">
        <div className="pb-page-header flex flex-col md:flex-row justify-between items-end gap-4">
          <div className="space-y-1">
            <div className="pb-counter">
              Dashboard
            </div>
            <h2 className="pb-title">
              Live Assignments
            </h2>
            <p className="pb-subtitle max-w-md">
              Monitor and manage your bus assignments across all shifts in real-time.
            </p>
          </div>
          
          <div className="flex flex-col items-end gap-2">
            <div className="pb-segment">
              {reports.map(({ key, shift }) => (
                <MotionButton label={shift} variant="ghost" size="md"
                  key={key}
                  onClick={() => showTable(key)}
                  transition={{ duration: 0.12, ease: "easeOut" }}
                  className={`pb-segment-item ${current.key === key ? "pb-segment-item--active" : ""}`}
                >
                  {shift}
                </MotionButton>
              ))}
            </div>
            <MotionButton
              className="pb-btn"
              label={checkingUpdate ? "Checking…" : "Check for updates"}
              variant="secondary"
              size="sm"
              isDisabled={checkingUpdate}
              onClick={handleCheckForUpdates}
              transition={{ duration: 0.12, ease: "easeOut" }}
            />
            {updateMessage && <span className="pb-muted max-w-xs text-right text-xs" role="status" aria-live="polite">{updateMessage}</span>}
          </div>
        </div>

        <div className="mb-4">
          <Announcements tables={reports} />
        </div>

        <div className="pb-box overflow-hidden">
          <div ref={printRef} className="p-2">
        <AssignmentTable
          key={current.key}
          assignedBuses={current.buses}
          simpleMotion
        />
        <AnimatePresence>
          {prePrintShow && <PrePrint setprePrintShow={setprePrintShow} />}
        </AnimatePresence>
      </div>
        </div>
        <div className="mt-4">
          {current.key && <SavedAssignments shift={current.key} onLoaded={showTable} />}
        </div>
      </main>
      <ConfirmDeleteDialog
        request={confirmingClear ? {
          title: "Clear all assignments?",
          message: "This removes the assignments from every table, including merged days. Saved assignments are not deleted.",
          confirmLabel: "Clear all",
        } : null}
        onCancel={() => setConfirmingClear(false)}
        onConfirm={handleClearAll}
      />
      </MotionConfig>
    </div>
  );
};

export default Home;
