import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { useAppContext } from "../context/context";
import AssignmentTable from "../components/AssignmentTable";
import PrePrint from "../components/PrePrint";
import { Button } from "@astryxdesign/core/Button";
import { DocumentText, EllipsisVertical, Eye, MediaStopSolid, PlayMiniSolid } from "@medusajs/icons";
import { playAnnouncement } from "../utils/audioStore";
import { getMergedPlans } from "../utils/mergeShifts";
import SavedAssignments from "../components/SavedAssignments";
import ConfirmDeleteDialog from "../components/ConfirmDeleteDialog";
import "../styles/primer.css";
const MotionButton = motion.create(Button);

const Home = () => {
  const printRef = useRef();
  const announcementController = useRef(null);
  const playbackSpeedRef = useRef(1);
  const [prePrintShow, setprePrintShow] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [table, setTable] = useState("morning");
  const [announcementPlaying, setAnnouncementPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [readCount, setReadCount] = useState(() => Number(localStorage.getItem("bus-assignment-read-count")) || 0);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateMessage, setUpdateMessage] = useState("");
  const {
    setActiveBuses,
    assignedBuses,
    assignedBusesDay,
    setStands,
    setStands2,
    setStands3,
    assignedBusesCollege,
    mergePlans,
    setAssignedBuses,
    setAssignedBusesDay,
    setAssignedBusesCollege,
    setMergePlans,
  } = useAppContext();

  // The three shifts, plus any merged day that has buses assigned.
  const reports = [
    { key: "morning", shift: "Morning", buses: assignedBuses },
    { key: "day", shift: "Day", buses: assignedBusesDay },
    { key: "college", shift: "College", buses: assignedBusesCollege },
    ...getMergedPlans(mergePlans),
  ];
  const current = reports.find((report) => report.key === table) || reports[0];
  const showTable = (key) => {
    if (table !== key && announcementController.current) stopAnnouncement();
    setTable(key);
  };

  const { ipcRenderer } = window.require("electron");

  const handleCheckForUpdates = async () => {
    setCheckingUpdate(true);
    setUpdateMessage("Checking for updates…");
    try {
      const result = await ipcRenderer.invoke("check-for-app-updates");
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

  useEffect(() => () => announcementController.current?.abort(), []);
  useEffect(() => {
    localStorage.setItem("bus-assignment-read-count", String(readCount));
  }, [readCount]);

  const hasAssignments = reports.some((report) => report.buses?.length);

  // Empties the tables only. Saved assignments are stored separately and stay.
  const handleClearAll = () => {
    setConfirmingClear(false);
    const previous = { assignedBuses, assignedBusesDay, assignedBusesCollege, mergePlans };
    stopAnnouncement();
    setAssignedBuses([]);
    setAssignedBusesDay([]);
    setAssignedBusesCollege([]);
    setMergePlans((plans) =>
      Object.fromEntries(Object.entries(plans).map(([key, plan]) => [key, { ...plan, assignments: [] }]))
    );
    toast.success("All assignments cleared. Saved assignments were kept.", {
      duration: 8000,
      action: {
        label: "Undo",
        onClick: () => {
          setAssignedBuses(previous.assignedBuses);
          setAssignedBusesDay(previous.assignedBusesDay);
          setAssignedBusesCollege(previous.assignedBusesCollege);
          setMergePlans(previous.mergePlans);
        },
      },
    });
  };

  const handleClick = () => {
    setprePrintShow(true);
  };

  const stopAnnouncement = () => {
    announcementController.current?.abort();
    setAnnouncementPlaying(false);
  };

  const cyclePlaybackSpeed = () => {
    const speeds = [1, 1.25, 1.5, 1.75, 2];
    const currentIndex = speeds.indexOf(playbackSpeedRef.current);
    const nextSpeed = speeds[(currentIndex + 1) % speeds.length];
    playbackSpeedRef.current = nextSpeed;
    setPlaybackSpeed(nextSpeed);
  };

  const handleAnnouncement = async () => {
    if (announcementController.current) {
      stopAnnouncement();
      return;
    }

    const controller = new AbortController();
    announcementController.current = controller;
    setAnnouncementPlaying(true);
    let warningsShown = false;
    try {
      while (!controller.signal.aborted) {
        const localBuses = current.buses || [];
        let displayedBuses = [];
        let displayedAssignments = null;
        try {
          displayedAssignments = await ipcRenderer.invoke("get-displayed-assignments");
          displayedBuses = Array.isArray(displayedAssignments)
            ? displayedAssignments
            : displayedAssignments?.buses || [];
        } catch (error) {
          console.warn("Using the visible home assignment for audio playback:", error);
        }
        if (controller.signal.aborted) break;
        const reportBuses = displayedAssignments === null || displayedAssignments === undefined
          ? localBuses
          : displayedBuses;
        if (!reportBuses.length) {
          toast.error("There are no bus assignments to announce.");
          break;
        }

        const playbackStatus = await playAnnouncement(reportBuses, { signal: controller.signal, rateMultiplier: playbackSpeedRef.current });
        if (controller.signal.aborted || playbackStatus.stopped) break;

        setReadCount((current) => {
          return current + 1;
        });
        if (!warningsShown) {
          if (playbackStatus.hasMixedGender) toast.warning("Boys and girls are mixed. Audio is not selected.");
          if (playbackStatus.missingGender.length) toast.error("Missing gender voice clip: " + playbackStatus.missingGender.join(", "));
          if (playbackStatus.missingNumber) toast.error('Missing voice clip: assign a recording to “Number” in Settings → Audio.');
          if (playbackStatus.missingBusNumbers?.length) toast.error("Missing bus-number audio for: " + playbackStatus.missingBusNumbers.join(", ") + '. Assign clips named with each bus number in Settings → Audio.');
          if (playbackStatus.missingStands.length) toast.warning("No voice clip assigned to: " + playbackStatus.missingStands.join(", "));
          warningsShown = true;
        }
      }
    } catch (error) {
      if (!controller.signal.aborted) toast.error(error.message || "Unable to play the announcement.");
    } finally {
      if (announcementController.current === controller) {
        announcementController.current = null;
        setAnnouncementPlaying(false);
      }
    }
  };

  const fetchBuses = async () => {
    try {
      const res = await ipcRenderer.invoke("fetch-buses");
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

  const fetchRoutes2 = async () => {
    try {
      const res = await ipcRenderer.invoke("fetch-routes-morning");
      if (res?.error) {
        toast.error(`Failed to load morning routes: ${res.error}`);
        return;
      }
      setStands2(res.data || []);
    } catch (err) {
      console.error("Error fetching routes:", err);
      toast.error("Failed to load morning route data.");
    }
  };
  const fetchRoutes3 = async () => {
    try {
      const res = await ipcRenderer.invoke("fetch-routes-college");
      if (res?.error) {
        toast.error(`Failed to load college routes: ${res.error}`);
        return;
      }
      setStands3(res.data || []);
    } catch (err) {
      console.error("Error fetching routes:", err);
      toast.error("Failed to load college route data.");
    }
  };

  const fetchRoutes = async () => {
    try {
      const res = await ipcRenderer.invoke("fetch-routes");
      if (res?.error) {
        toast.error(`Failed to load day routes: ${res.error}`);
        return;
      }
      const routeData = res.data || [];
      setStands(routeData);
    } catch (err) {
      console.error("Error fetching routes:", err);
      toast.error("Failed to load day route data.");
    }
  };

  useEffect(() => {
    (async () => {
      await fetchBuses();
      await fetchRoutes();
      await fetchRoutes2();
      await fetchRoutes3();
    })();
  }, []);


  const handlePrint = async () => {
    const report = current;
    if (!report.buses?.length) {
      toast.error("No buses assigned to the " + report.shift + " Shift");
      return;
    }

    try {
      const result = await ipcRenderer.invoke("export-assignment-pdf", report);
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
            Bus Manager <span className="">Pro</span>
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
            <DocumentText className="h-4 w-4" />
          </MotionButton>
          <MotionButton label={`Fast-forward speed ${playbackSpeed}×`} variant="ghost" size="md"
            onClick={cyclePlaybackSpeed}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="pb-btn"
            title={`Fast-forward speed: ${playbackSpeed}×. Click to cycle speeds.`}
          >
            {playbackSpeed}×
          </MotionButton>
          <MotionButton label={announcementPlaying ? "Stop bus assignments" : "Play bus assignments"} variant="ghost" size="md"
            isIconOnly
            icon={announcementPlaying ? <MediaStopSolid className="h-4 w-4" /> : <PlayMiniSolid className="h-4 w-4" />}
            onClick={handleAnnouncement}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="pb-btn pb-btn-icon"
            title={announcementPlaying ? "Stop bus assignment announcement" : "Play bus assignment announcement"}
          />
          <span className="pb-counter" role="status" aria-live="polite">Tables read: {readCount}</span>

          <motion.div
            transition={{ duration: 0.12, ease: "easeOut" }}
          >
            <Link
              to={"/settings"}
              className="pb-btn pb-btn-icon"
            >
              <EllipsisVertical className="h-4 w-4" />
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

        <div className="pb-box overflow-hidden">
          <div ref={printRef} className="p-2">
        <AssignmentTable
          key={current.key}
          assignedBuses={current.buses}
          mode="automation"
          simpleMotion
        />
        <AnimatePresence>
          {prePrintShow && <PrePrint setprePrintShow={setprePrintShow} />}
        </AnimatePresence>
      </div>
        </div>
        <div className="mt-4">
          <SavedAssignments shift={current.key} onLoaded={showTable} />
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
