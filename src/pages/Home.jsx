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
const MotionButton = motion.create(Button);

const Home = () => {
  const printRef = useRef();
  const announcementController = useRef(null);
  const playbackSpeedRef = useRef(1);
  const [prePrintShow, setprePrintShow] = useState(false);
  const [table, setTable] = useState(0);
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
  } = useAppContext();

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
        const localBuses = [assignedBuses, assignedBusesDay, assignedBusesCollege][table] || [];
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
    const reports = [
      { shift: "Morning", buses: assignedBuses },
      { shift: "Day", buses: assignedBusesDay },
      { shift: "College", buses: assignedBusesCollege },
    ];
    const report = reports[table];

    if (!report) {
      toast.error("Select a valid shift before exporting");
      return;
    }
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
    <div className="min-h-screen bg-slate-50 font-[gilroy] text-slate-900 selection:bg-indigo-100">
      <MotionConfig reducedMotion="user">
      <nav className="fixed top-0 left-0 right-0 z-50 glass border-b border-slate-200/50 px-3 sm:px-4 md:px-6 py-2 sm:py-3 md:py-4 flex justify-between items-center">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 bg-slate-50 p-1.5 sm:p-2 md:p-2.5 rounded-2xl shadow-sm">
            <img src="./bcpsc.png" className="w-full h-full object-contain" alt="BCPSC Logo" />
          </div>
          <h1 className="text-base sm:text-lg md:text-xl font-bold tracking-tight text-slate-900 hidden sm:block">
            Bus Manager <span className="text-indigo-600">Pro</span>
          </h1>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <motion.div whileTap={{ scale: 0.98 }} transition={{ duration: 0.12, ease: "easeOut" }}>
            <Link
              to={"/manual"}
              className="px-3 sm:px-4 md:px-5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-white border border-slate-200 text-xs sm:text-sm text-slate-700 font-medium hover:border-indigo-600 hover:text-indigo-600 transition-all duration-300 shadow-sm"
            >
              Manual
            </Link>
          </motion.div>
          <motion.div whileTap={{ scale: 0.98 }} transition={{ duration: 0.12, ease: "easeOut" }}>
            <Link
              to={"/automation"}
              className="px-3 sm:px-4 md:px-5 py-1.5 sm:py-2 rounded-lg sm:rounded-xl bg-indigo-600 text-xs sm:text-sm text-white font-medium hover:bg-indigo-700 transition-all duration-300 shadow-md shadow-indigo-100"
            >
              Automatic
            </Link>
          </motion.div>
          
          <div className="h-4 sm:h-6 w-px bg-slate-200 mx-1 sm:mx-2"></div>
          
          <MotionButton label="Display Options" variant="ghost" size="md" icon={<Eye className="h-4 w-4 sm:h-5 sm:w-5" />} isIconOnly
            onClick={handleClick}
            whileHover={{ backgroundColor: "rgb(241 245 249)" }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="p-1.5 sm:p-2 md:p-2.5 rounded-lg sm:rounded-xl text-slate-500"
            title="Display Options"
          />
          <MotionButton label="Export PDF" variant="secondary" size="md"
            onClick={handlePrint}
            whileHover={{ backgroundColor: "rgb(241 245 249)" }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="p-1.5 sm:p-2 md:p-2.5 rounded-lg sm:rounded-xl text-slate-500"
            title="Export PDF"
          >
            <DocumentText className="h-4 w-4 sm:h-5 sm:w-5" />
          </MotionButton>
          <MotionButton label={`Fast-forward speed ${playbackSpeed}×`} variant="ghost" size="md"
            onClick={cyclePlaybackSpeed}
            whileHover={{ backgroundColor: "rgb(241 245 249)" }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="px-2 py-1.5 text-xs font-bold text-slate-600 sm:px-3 sm:py-2 sm:text-sm"
            title={`Fast-forward speed: ${playbackSpeed}×. Click to cycle speeds.`}
          >
            {playbackSpeed}×
          </MotionButton>
          <MotionButton label={announcementPlaying ? "Stop bus assignments" : "Play bus assignments"} variant="ghost" size="md"
            isIconOnly
            icon={announcementPlaying ? <MediaStopSolid className="h-4 w-4 sm:h-5 sm:w-5" /> : <PlayMiniSolid className="h-4 w-4 sm:h-5 sm:w-5" />}
            onClick={handleAnnouncement}
            whileHover={{ backgroundColor: "rgb(241 245 249)" }}
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="p-1.5 sm:p-2 md:p-2.5 rounded-lg sm:rounded-xl text-slate-500"
            title={announcementPlaying ? "Stop bus assignment announcement" : "Play bus assignment announcement"}
          />
          <span className="px-1 text-[10px] font-semibold text-slate-600 sm:px-2 sm:text-xs" role="status" aria-live="polite">Tables read: {readCount}</span>

          <motion.div
            whileTap={{ scale: 0.98 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
          >
            <Link
              to={"/settings"}
              className="p-1.5 sm:p-2 md:p-2.5 rounded-lg sm:rounded-xl text-slate-500 transition-colors duration-300"
            >
              <EllipsisVertical className="h-4 w-4 sm:h-5 sm:w-5" />
            </Link>
          </motion.div>
        </div>
      </nav>

      <main className="pt-20 sm:pt-24 md:pt-32 pb-6 sm:pb-8 md:pb-12 px-3 sm:px-4 md:px-6 max-w-7xl mx-auto">
        <div className="flex flex-col md:flex-row justify-between items-end mb-6 sm:mb-8 md:mb-10 gap-4 sm:gap-6">
          <div className="space-y-1 sm:space-y-2">
            <div className="inline-flex items-center px-2 sm:px-3 py-0.5 sm:py-1 rounded-full bg-indigo-50 text-indigo-600 text-[10px] sm:text-xs font-bold uppercase tracking-wider">
              Dashboard
            </div>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold tracking-tight text-slate-900">
              Live Assignments
            </h2>
            <p className="text-xs sm:text-sm md:text-base text-slate-500 max-w-md">
              Monitor and manage your bus assignments across all shifts in real-time.
            </p>
          </div>
          
          <div className="flex flex-col items-end gap-2">
            <div className="flex gap-2 bg-white p-1 sm:p-1.5 rounded-xl sm:rounded-2xl border border-slate-200 shadow-sm">
              {[0, 1, 2].map((i) => (
                <MotionButton label={i === 0 ? "Morning" : i === 1 ? "Day" : "College"} variant="ghost" size="md"
                  key={i}
                  onClick={() => { if (table !== i && announcementController.current) stopAnnouncement(); setTable(i); }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.12, ease: "easeOut" }}
                  className={`px-3 sm:px-4 md:px-6 py-1.5 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm font-bold transition-all duration-300 ${
                    table === i
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-100"
                      : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {i === 0 ? "Morning" : i === 1 ? "Day" : "College"}
                </MotionButton>
              ))}
            </div>
            <MotionButton
              label={checkingUpdate ? "Checking…" : "Check for updates"}
              variant="secondary"
              size="sm"
              isDisabled={checkingUpdate}
              onClick={handleCheckForUpdates}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.12, ease: "easeOut" }}
            />
            {updateMessage && <span className="max-w-xs text-right text-xs text-slate-500" role="status" aria-live="polite">{updateMessage}</span>}
          </div>
        </div>

        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl shadow-slate-200/50 overflow-hidden">
          <div ref={printRef} className="p-2">
        {table === 0 ? (
          <AssignmentTable assignedBuses={assignedBuses} mode="automation" simpleMotion />
        ) : table === 1 ? (
          <AssignmentTable assignedBuses={assignedBusesDay} mode="automation" simpleMotion />
        ) : table === 2 ? (
          <AssignmentTable
            assignedBuses={assignedBusesCollege}
            mode="automation"
            simpleMotion
          />
        ) : null}
        <AnimatePresence>
          {prePrintShow && <PrePrint setprePrintShow={setprePrintShow} />}
        </AnimatePresence>
      </div>
        </div>
      </main>
      </MotionConfig>
    </div>
  );
};

export default Home;
