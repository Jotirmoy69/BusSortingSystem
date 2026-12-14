import { Button } from "@astryxdesign/core/Button";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Switch } from "@headlessui/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { readFirstSheetRows, rowsToBuses } from "../utils/excel";
import { useAppContext } from "../context/context";
import { HiOutlineTrash, HiOutlineClock, HiOutlineAcademicCap, HiOutlineTruck, HiOutlineCog } from "../components/MedusaIcons";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import useNarrow from "../hooks/useNarrow";
import React, { useEffect, useState, useRef } from "react";
import DropdownMenuSelect from "../components/DropdownMenuSelect";
import DataBackup from "../components/settings/DataBackup";
import AudioManagement from "../components/settings/AudioManagement";
import { Eye, MediaPlay } from "@medusajs/icons";
import useTableStyle from "../hooks/useTableStyle";
import RouteManagement from "../components/settings/RouteManagement";
import ShiftManagement from "../components/settings/ShiftManagement";
import { deletePresetsOfShift } from "../hooks/usePresets";
import ImportDialog from "../components/ImportDialog";
import ConfirmDeleteDialog from "../components/ConfirmDeleteDialog";
import { panelVariants } from "../components/panelMotion";
import AppNav from "../components/AppNav";
import "../styles/primer.css";


const Settings = () => {
  const navigate = useNavigate();
  const [isShow, setIsShow] = useState(0);
  // the sidebar folds to icons when the window is narrow, or on request
  const narrow = useNarrow(900);
  const [folded, setFolded] = useState(null);
  const collapsed = folded ?? narrow;
  const [direction, setDirection] = useState(1);
  const [dummy2, setDummy2] = useState(false);
  const [busNumber, setBusNumber] = useState("");
  const [busCapacity, setBusCapacity] = useState("");
  const [buses, setBuses] = useState([]);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(null); // { name }
  const mainContentRef = useRef(null);
  const [tableStyle, setTableStyle] = useTableStyle();
  const { setActiveBuses } = useAppContext();
  const tabs = [
    { id: 0, label: "Routes", icon: HiOutlineAcademicCap },
    { id: 1, label: "Shifts", icon: HiOutlineClock },
    { id: 2, label: "Bus Management", icon: HiOutlineTruck },
    { id: 3, label: "Maintenance", icon: HiOutlineCog },
    { id: 8, label: "Audio", icon: MediaPlay },
    { id: 9, label: "Appearance", icon: Eye },
  ];
  const totalBusCapacity = buses.reduce((acc, bus) => acc + (bus.capacity || 0), 0);
  const activeBusCapacity = buses.reduce((acc, bus) => acc + (bus.isActive ? bus.capacity || 0 : 0), 0);

  const selectTab = (id) => {
    if (id === isShow) return;
    const order = (t) => tabs.findIndex((x) => x.id === t);
    setDirection(order(id) > order(isShow) ? 1 : -1);
    setIsShow(id);
  };


  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === "Escape") {
        navigate("/");
      }
    };

    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [navigate]);
  const handleBusUpload = async (e) => {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;

    try {
      const busData = rowsToBuses(await readFirstSheetRows(file));
      await window.api.bus.import(busData);
      toast.success("Bus data uploaded successfully!");
      fetchBuses();
    } catch (err) {
      console.error("Bus import failed:", err);
      toast.error(err.message || "Could not read that file. Please check the format.");
    } finally {
      input.value = "";
    }
  };


  const fetchBuses = async () => {
    try {
      const res = await window.api.bus.list();
      setBuses(res.data || []);
      setActiveBuses(res.data || []);
    } catch (err) {
      console.error("Error fetching buses:", err);
      toast.error("Failed to load buses");
    }
  };

  useEffect(() => {
    fetchBuses();
  }, [isShow]);

  const handleDeleteBus = (busNumber) => {
    setPendingDelete({ name: busNumber });
  };

  const handleToggleBusStatus = async (busNumber, newStatus) => {
    try {
      await window.api.bus.setActive(busNumber, newStatus);

      setBuses((prev) =>
        prev.map((bus) =>
          bus.number === busNumber ? { ...bus, isActive: newStatus } : bus
        )
      );

      toast.success(`Bus ${newStatus ? "activated" : "deactivated"}`);
    } catch (err) {
      console.error("Error updating bus status:", err);
      toast.error("Failed to update status");
    }
  };

  const cancelDeletion = () => {
    setPendingDelete(null);
    mainContentRef.current?.focus();
  };

  const confirmDeletion = async () => {
    if (!pendingDelete) return;

    try {
      const result = await window.api.bus.remove(pendingDelete.name);

      if (result?.success) {
        await fetchBuses();
        toast.success("Bus deleted successfully");
      } else {
        toast.error("Failed to delete bus");
      }
    } catch (err) {
      console.error("Error deleting:", err);
      toast.error("Deletion failed");
    }

    cancelDeletion();
  };




  const handleAddBus = async () => {
    if (!busNumber.trim()) {
      toast.error("Enter bus number");
      return;
    }

    if (!busCapacity || parseInt(busCapacity) <= 0) {
      toast.error("Enter valid bus capacity");
      return;
    }

    const busExists = buses.some(
      (bus) => bus.number.toLowerCase() === busNumber.trim().toLowerCase()
    );

    if (busExists) {
      toast.error("This bus number already exists");
      return;
    }

    try {
      await window.api.bus.add({
        number: busNumber.trim(),
        capacity: parseInt(busCapacity),
        isActive: true,
      });

      await fetchBuses();
      setBusNumber("");
      setBusCapacity("");
      toast.success("Bus added successfully");
    } catch (err) {
      console.error("Error adding bus:", err);
      toast.error("Failed to add bus");
    }
  };

  const handleResetDatabase = async () => {
    setConfirmingReset(false);
    try {
      const shifts = await window.api.shift.list();
      const result = await window.api.data.reset();

      if (result?.success) {
        (shifts.data || []).forEach((shift) => deletePresetsOfShift(String(shift.id)));
        await fetchBuses();
        toast.success("Database reset successfully");
      } else {
        toast.error("Failed to reset database");
      }
    } catch (err) {
      console.error("Error resetting database:", err);
      toast.error("Database reset failed");
    }
  };

  return (
    <div
      ref={mainContentRef}
      tabIndex="-1"
      data-color-mode="light"
      className="pb pb-page flex flex-col h-screen"
    >
      <MotionConfig reducedMotion="user">
      <ConfirmDeleteDialog
        request={pendingDelete && { title: "Delete Bus", name: pendingDelete.name }}
        onCancel={cancelDeletion}
        onConfirm={confirmDeletion}
      />
      <ConfirmDeleteDialog
        request={confirmingReset ? {
          title: "Reset the whole database?",
          message: "This deletes every bus, route, stop, student count and saved assignment, and restores the default shifts.",
          confirmLabel: "Delete everything",
        } : null}
        onCancel={() => setConfirmingReset(false)}
        onConfirm={handleResetDatabase}
      />

      <AppNav
        title="Settings"
        tools={
          <>
            {isShow === 2 && (
              <Button label="Import Fleet (.xlsx)" variant="secondary" size="sm" onClick={() => setDummy2(true)} />
            )}
            <Button label="Planner" variant="primary" size="sm" onClick={() => navigate("/manual")} />
          </>
        }
      />
      <div className="flex flex-1 min-h-0">
      {/* Navigation (Sidebar) */}
      <aside className={`pb-sidebar ${collapsed ? "w-14" : "w-56"} shrink-0 flex flex-col transition-[width] duration-200`}>
        <nav className={`flex-1 ${collapsed ? "px-2" : "px-3"} py-2 overflow-y-auto no-scrollbar`}>
          <div className="space-y-0.5">
            {!collapsed && <p className="pb-nav-heading">Transport</p>}
          {tabs.slice(0, 2).map((tab) => (
              <Button label={tab.label} variant="ghost" size="md"
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              icon={React.createElement(tab.icon, { size: 16 })} isIconOnly={collapsed} tooltip={collapsed ? tab.label : undefined}
              className={`pb-nav-item ${isShow === tab.id ? "pb-nav-item--active" : ""}`}
              />
          ))}
          </div>

          <div className="mt-5 space-y-0.5">
            {!collapsed && <p className="pb-nav-heading">Configuration</p>}
            {tabs.slice(2).map((tab) => (
              <Button label={tab.label} variant="ghost" size="md"
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              icon={React.createElement(tab.icon, { size: 16 })} isIconOnly={collapsed} tooltip={collapsed ? tab.label : undefined}
              className={`pb-nav-item ${isShow === tab.id ? "pb-nav-item--active" : ""}`}
              />
            ))}
          </div>
        </nav>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 overflow-y-auto relative">
        <div className={isShow === 0 || isShow === 8 ? "h-full" : "mx-auto max-w-5xl px-6 py-8"}>
      <AnimatePresence mode="wait" custom={direction} initial={false}>
            {(isShow === 0 || isShow === 1) && (
              <motion.div key={isShow === 0 ? "routes" : "shifts"} className={isShow === 0 ? "h-full" : undefined} custom={direction} variants={panelVariants} initial="enter" animate="center" exit="exit">
                {isShow === 0
                  ? <RouteManagement />
                  : <ShiftManagement activeCapacity={activeBusCapacity} onShiftDeleted={deletePresetsOfShift} />}
              </motion.div>
            )}

            {isShow === 2 && (
        <motion.div
                key="bus-management"
                custom={direction}
                variants={panelVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className=""
              >
                <div className="pb-page-header flex justify-between items-center gap-4">
                  <div>
                    <h1 className="pb-title">Fleet Assets</h1>
                    <p className="pb-subtitle">Manage your transport vehicles and operational capacity</p>
                  </div>
                </div>

                <div className="space-y-8">
                  <section>
                    <h3 className="pb-section-title">
                      Vehicle Onboarding
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="pb-label">Plate / Unit Number</label>
                <input
                  type="text"
                  value={busNumber}
                  onChange={(e) => setBusNumber(e.target.value)}
                          className="pb-input"
                          placeholder="e.g., BUS-001"
                />
              </div>
                      <div className="space-y-1.5">
                        <label className="pb-label">Seating Capacity</label>
                <input
                  type="number"
                  value={busCapacity}
                  onChange={(e) => setBusCapacity(e.target.value)}
                          className="pb-input"
                          placeholder="40"
                  min="1"
                />
              </div>
            </div>
                    <div className="mt-4">
              <Button label="Register New Vehicle" variant="primary" size="md"
                onClick={handleAddBus}
                        className="pb-btn pb-btn-primary"
                      >
                        Register New Vehicle
              </Button>
            </div>
                  </section>

                  <section className="pb-divider">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="pb-section-title !mb-0">
                        Operational Fleet
                      </h3>
                      <div className="flex gap-2">
                        <span className="pb-counter">Active Cap: {activeBusCapacity} PAX</span>
                        <span className="pb-counter">Total Cap: {totalBusCapacity} PAX</span>
              </div>
            </div>

                    <div className="pb-table-wrap">
                      <table className="pb-table">
                        <thead className="">
                          <tr>
                            <th className="">Unit Identification</th>
                            <th className="">Payload (PAX)</th>
                            <th className="">Operational Status</th>
                            <th className="text-center">Actions</th>
                </tr>
              </thead>
                        <tbody className="">
                {buses.length > 0 ? (
                  buses.map((bus, index) => {
                              const isActive = typeof bus.isActive === "boolean" ? bus.isActive : true;
                    return (
                                <tr key={index} className="">
                                  <td className="font-semibold">{bus.number}</td>
                                  <td className="">{bus.capacity} Students</td>
                                  <td className="">
                                    <div className="flex items-center gap-3">
                          <Switch
                            checked={isActive}
                                        onChange={() => handleToggleBusStatus(bus.number, !isActive)}
                            className="pb-switch relative inline-flex h-6 w-11 items-center rounded-full"
                                      >
                                        <span className={`${isActive ? "translate-x-6" : "translate-x-1"} inline-block h-4 w-4 transform rounded-full bg-white transition-transform duration-200`} />
                          </Switch>
                                      <span className={`text-xs font-semibold ${isActive ? "pb-text-success" : "pb-muted"}`}>
                                        {isActive ? "Active" : "OOS"}
                          </span>
                                    </div>
                        </td>
                                  <td className="text-center">
                                    <Button label="Delete" variant="ghost" size="md" icon={<HiOutlineTrash size={18} />} isIconOnly
                            onClick={() => handleDeleteBus(bus.number)}
                                      className="pb-btn pb-btn-icon pb-btn-danger"
                          />
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                              <td colSpan="4" className="pb-muted !py-10 text-center">No vehicles registered in fleet</td>
                  </tr>
                )}
              </tbody>
            </table>
                    </div>
                  </section>
          </div>
        </motion.div>
            )}

            {isShow === 3 && (
              <motion.div
                key="maintenance"
                custom={direction}
                variants={panelVariants}
                initial="enter"
                animate="center"
                exit="exit"
                className=""
              >
                <h1 className="pb-title pb-page-header">System Maintenance</h1>
                <div className="mb-6">
                  <DataBackup />
                </div>
                <p className="pb-muted mb-6 text-sm">
                  Warning: Performing a hard reset will permanently purge all route configurations, fleet data, and current assignments. This action is irreversible.
                </p>
                
                <div className="pb-flash pb-flash-danger p-4 flex items-center justify-between gap-4">
                  <h3 className="pb-text-danger text-sm font-semibold">Dangerous Operations</h3>
                  <Button label="Nuke Entire Database" variant="destructive" size="md"
                    onClick={() => setConfirmingReset(true)}
                    className="pb-btn pb-btn-danger"
                  >
                    Nuke Entire Database
                  </Button>
                </div>
              </motion.div>
            )}
            {isShow === 9 && (
              <motion.div key="appearance" custom={direction} variants={panelVariants} initial="enter" animate="center" exit="exit">
                <h1 className="pb-title pb-page-header">Appearance</h1>
                <label className="pb-box p-4 flex items-center justify-between gap-4 cursor-pointer select-none">
                  <span>
                    <span className="block text-sm font-semibold">Primer table style</span>
                    <span className="pb-muted block text-xs">Changes the look of the assignment tables, including the display window.</span>
                  </span>
                  <Switch
                    checked={tableStyle === "primer"}
                    onChange={(on) => setTableStyle(on ? "primer" : "classic")}
                    className="pb-switch relative inline-flex h-5 w-9 shrink-0 items-center rounded-full"
                  >
                    <span className={`${tableStyle === "primer" ? "translate-x-4.5" : "translate-x-0.5"} inline-block h-4 w-4 rounded-full bg-white transition-transform duration-200`} />
                  </Switch>
                </label>
              </motion.div>
            )}
            {isShow === 8 && (
              <motion.div key="audio-library" className="h-full" custom={direction} variants={panelVariants} initial="enter" animate="center" exit="exit">
                <AudioManagement />
              </motion.div>
            )}
      </AnimatePresence>
        </div>
      </main>
      </div>


      <ImportDialog isOpen={dummy2} onClose={() => setDummy2(false)} label="Upload Buses XLSX" onFile={handleBusUpload} />

      </MotionConfig>
    </div>
  );
};

export default Settings;
