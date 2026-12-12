import { Button } from "@astryxdesign/core/Button";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Switch } from "@headlessui/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { readFirstSheetRows, rowsToRoutes, rowsToBuses } from "../utils/excel";
import { useAppContext } from "../context/context";
import { FaArrowLeftLong, ImCross, IoClose, HiOutlineTrash, HiOutlineX, HiOutlineSun, HiOutlineClock, HiOutlineAcademicCap, HiOutlineTruck, HiOutlinePencil, HiOutlineCog } from "../components/MedusaIcons";
import React, { useEffect, useState, useRef } from "react";
import DropdownMenuSelect from "../components/DropdownMenuSelect";
import AudioLibrary from "../components/AudioLibrary";
import { Eye, MediaPlay } from "@medusajs/icons";
import useTableStyle from "../hooks/useTableStyle";
import ShiftRoutePanel from "../components/ShiftRoutePanel";
import ShiftUpdatePanel from "../components/ShiftUpdatePanel";
import ImportDialog from "../components/ImportDialog";
import ConfirmDeleteDialog from "../components/ConfirmDeleteDialog";
import { panelVariants } from "../components/panelMotion";
import "../styles/primer.css";


const Settings = () => {
  const navigate = useNavigate();
  const [input, setInput] = useState("");
  const [input2, setInput2] = useState("");
  const [inputCollege, setInputCollege] = useState("");
  const [routeName, setRouteName] = useState("");
  const [routeName2, setRouteName2] = useState("");
  const [routeNameCollege, setRouteNameCollege] = useState("");
  const [routes, setRoutes] = useState([]);
  const [routes2, setRoutes2] = useState([]);
  const [routesCollege, setRoutesCollege] = useState([]);
  const [standName, setStandName] = useState([]);
  const [standName2, setStandName2] = useState([]);
  const [standNameCollege, setStandNameCollege] = useState([]);
  const [boysCount, setBoysCount] = useState("");
  const [boysCount2, setBoysCount2] = useState("");
  const [girlsCount, setGirlsCount] = useState("");
  const [boysCountCollege, setBoysCountCollege] = useState("");
  const [girlsCountCollege, setGirlsCountCollege] = useState("");
  const [isShow, setIsShow] = useState(0);
  const [direction, setDirection] = useState(1);
  const [totalBusCapacity, setTotalBusCapacity] = useState(0);
  const [activeBusCapacity, setActiveBusCapacity] = useState(0);
  const [totalDayStudents, setTotalDayStudents] = useState(0);
  const [totalMorningStudents, setTotalMorningStudents] = useState(0);
  const [totalCollegeStudents, setTotalCollegeStudents] = useState(0);
  const [lastUpdatedDay, setLastUpdatedDay] = useState(null);
  const [lastUpdatedMorning, setLastUpdatedMorning] = useState(null);
  const [lastUpdatedCollege, setLastUpdatedCollege] = useState(null);
  const [daySeatsNeeded, setDaySeatsNeeded] = useState(0);
  const [morningSeatsNeeded, setMorningSeatsNeeded] = useState(0);
  const [collegeSeatsNeeded, setCollegeSeatsNeeded] = useState(0);
  const [dummy, setDummy] = useState(false);
  const [dummy2, setDummy2] = useState(false);
  const [dummy3, setDummy3] = useState(false);
  const [dummyCollege, setDummyCollege] = useState(false);
  const [selectedRoute, setSelectedRoute] = useState("");
  const [updatedStands, setUpdatedStands] = useState([]);
  const [newStandName, setNewStandName] = useState("");
  const [newBoysCount, setNewBoysCount] = useState("");
  const [newGirlsCount, setNewGirlsCount] = useState("");
  const [selectedRouteMorning, setSelectedRouteMorning] = useState("");
  const [updatedStandsMorning, setUpdatedStandsMorning] = useState([]);
  const [newStandNameMorning, setNewStandNameMorning] = useState("");
  const [newBoysCountMorning, setNewBoysCountMorning] = useState("");
  const [selectedRouteCollege, setSelectedRouteCollege] = useState("");
  const [updatedStandsCollege, setUpdatedStandsCollege] = useState([]);
  const [newStandNameCollege, setNewStandNameCollege] = useState("");
  const [newBoysCountCollege, setNewBoysCountCollege] = useState("");
  const [newGirlsCountCollege, setNewGirlsCountCollege] = useState("");
  const [busNumber, setBusNumber] = useState("");
  const [busCapacity, setBusCapacity] = useState("");
  const [buses, setBuses] = useState([]);
  const [pendingDelete, setPendingDelete] = useState(null); // { kind, name }
  const mainContentRef = useRef(null);
  const [tableStyle, setTableStyle] = useTableStyle();
  const { setActiveBuses } = useAppContext();
  const tabs = [
    { id: 0, label: "Day Shift", icon: HiOutlineSun },
    { id: 4, label: "Morning Shift", icon: HiOutlineClock },
    { id: 6, label: "College Shift", icon: HiOutlineAcademicCap },
    { id: 1, label: "Bus Management", icon: HiOutlineTruck },
    { id: 2, label: "Day Update", icon: HiOutlinePencil },
    { id: 5, label: "Morning Update", icon: HiOutlinePencil },
    { id: 7, label: "College Update", icon: HiOutlinePencil },
    { id: 3, label: "Maintenance", icon: HiOutlineCog },
    { id: 8, label: "Audio", icon: MediaPlay },
    { id: 9, label: "Appearance", icon: Eye },
  ];

  const selectTab = (id) => {
    if (id === isShow) return;
    const order = (t) => tabs.findIndex((x) => x.id === t);
    setDirection(order(id) > order(isShow) ? 1 : -1);
    setIsShow(id);
  };

  const getIpcRenderer = () => {
    if (window.require) {
      return window.require("electron").ipcRenderer;
    }
    return {
      invoke: () => {
        console.error("Electron IPC not available");
        return Promise.resolve({ data: [] });
      },
    };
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
  useEffect(() => {
    const collegeStudentsTotal = routesCollege.reduce(
      (acc, route) => acc + (route.totalBoys || 0) + (route.totalGirls || 0),
      0
    );
    setTotalCollegeStudents(collegeStudentsTotal);
  }, [routesCollege]);

  const calculateSeatCapacity = () => {
    const daySeatsNeeded = Math.max(0, totalDayStudents - activeBusCapacity);
    const morningSeatsNeeded = Math.max(0, totalMorningStudents - activeBusCapacity);
    const collegeSeatsNeeded = Math.max(0, totalCollegeStudents - activeBusCapacity);
    
    setDaySeatsNeeded(daySeatsNeeded);
    setMorningSeatsNeeded(morningSeatsNeeded);
    setCollegeSeatsNeeded(collegeSeatsNeeded);
  };

  useEffect(() => {
    calculateSeatCapacity();
  }, [totalDayStudents, totalMorningStudents, totalCollegeStudents, activeBusCapacity]);

  useEffect(() => {
    calculateSeatCapacity();
  }, [isShow]);

  useEffect(() => {
    calculateSeatCapacity();
  }, [routes, routes2, routesCollege]);

  useEffect(() => {
    calculateSeatCapacity();
  }, [buses]);

  useEffect(() => {
    fetchBuses();
    fetchRoutes();
    fetchRoutes2();
    fetchRoutesCollege();
  }, []);

  useEffect(() => {
    if (selectedRouteCollege && isShow === 7) {
      const route = routesCollege.find((r) => r.name === selectedRouteCollege);
      if (route) {
        setUpdatedStandsCollege([...route.stands]);
      }
    }
  }, [selectedRouteCollege, isShow]);

  useEffect(() => {
    const busCapacityTotal = buses.reduce(
      (acc, bus) => acc + (bus.capacity || 0),
      0
    );
    setTotalBusCapacity(busCapacityTotal);

    const activeCapacity = buses.reduce(
      (acc, bus) => acc + (bus.isActive ? bus.capacity || 0 : 0),
      0
    );
    setActiveBusCapacity(activeCapacity);

    const dayStudentsTotal = routes.reduce(
      (acc, route) => acc + (route.totalBoys || 0) + (route.totalGirls || 0),
      0
    );
    setTotalDayStudents(dayStudentsTotal);

    const morningStudentsTotal = routes2.reduce(
      (acc, route) => acc + (route.totalBoys || 0),
      0
    );
    setTotalMorningStudents(morningStudentsTotal);
  }, [routes, routes2, buses]);

  useEffect(() => {
    if (selectedRoute && isShow === 2) {
      const route = routes.find((r) => r.name === selectedRoute);
      if (route) {
        setUpdatedStands([...route.stands]);
      }
    }
  }, [selectedRoute, isShow]);

  useEffect(() => {
    if (selectedRouteMorning && isShow === 5) {
      const route = routes2.find((r) => r.name === selectedRouteMorning);
      if (route) {
        setUpdatedStandsMorning([...route.stands]);
      }
    }
  }, [selectedRouteMorning, isShow]);

  const handleKeyDownCollege = (e) => {
    if (e.key === "Enter" || e.key === "NumpadEnter" || e.key === ",") {
      e.preventDefault();
      const forbiddenCharsRegex =
        /[!@#$%^&*()_+{}:"<>?|~`0-9\-=[\];'/><.,\\]/g;
      let cleanedInput = inputCollege.replace(forbiddenCharsRegex, "").trim();
      const words = cleanedInput.split(/\s+/);
      cleanedInput = words.length === 1 ? words[0] : words.join(" ");
      const newStand = cleanedInput.toLowerCase();

      if (!cleanedInput) {
        toast.error("Only space or empty name cannot be used");
        return;
      }

      if (!boysCountCollege || isNaN(parseInt(boysCountCollege))) {
        toast.error("Enter number of boys (must be a number)");
        return;
      }

      if (!girlsCountCollege || isNaN(parseInt(girlsCountCollege))) {
        toast.error("Enter number of girls (must be a number)");
        return;
      }

      const isDuplicateInCurrent = standNameCollege.some(
        (stand) => stand.name.trim().toLowerCase() === newStand
      );

      if (isDuplicateInCurrent) {
        toast.error("This stand name has already been added");
        return;
      }

      const isDuplicateInRoutes = routesCollege.some((route) =>
        route.stands.some(
          (stand) => stand.name.trim().toLowerCase() === newStand
        )
      );

      if (isDuplicateInRoutes) {
        toast.error("This stand name already exists in another route");
        return;
      }

      setStandNameCollege((prev) => [
        ...prev,
        {
          name: cleanedInput,
          boys: parseInt(boysCountCollege),
          girls: parseInt(girlsCountCollege),
        },
      ]);

      setBoysCountCollege("");
      setGirlsCountCollege("");
      setInputCollege("");
    }
  };


  const handleRemoveStandCollege = (index) => {
    setStandNameCollege((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddRouteCollege = async () => {
    const routeNameValue = routeNameCollege.trim().toLowerCase();

    if (!routeNameValue) {
      toast.error("Enter the route name");
      return;
    }

    if (!standNameCollege.length) {
      toast.error("Add at least one stand");
      return;
    }

    if (
      routesCollege.some((route) => route.name.toLowerCase() === routeNameValue)
    ) {
      toast.error("This route name already exists");
      return;
    }

    try {
      const totalBoys = standNameCollege.reduce(
        (acc, curr) => acc + curr.boys,
        0
      );
      const totalGirls = standNameCollege.reduce(
        (acc, curr) => acc + curr.girls,
        0
      );

      const ipcRenderer = getIpcRenderer();
      await ipcRenderer.invoke("insert-route-college", {
        name: routeNameCollege.trim(),
        stands: [...standNameCollege],
        totalBoys,
        totalGirls,
      });

      await fetchRoutesCollege();
      setRouteNameCollege("");
      setStandNameCollege([]);
      setBoysCountCollege("");
      setGirlsCountCollege("");
      toast.success("College shift route has been added");
    } catch (err) {
      console.error("Error inserting college route:", err);
      toast.error("Failed to add route");
    }
  };

  const handleDeleteRouteCollege = (index) => {
    const route = routesCollege[index];
    if (route) setPendingDelete({ kind: "route-college", name: route.name });
  };

  const fetchRoutesCollege = async () => {
    try {
      const ipcRenderer = getIpcRenderer();
      const res = await ipcRenderer.invoke("fetch-routes-college");
      setRoutesCollege(res.data || []);
    } catch (err) {
      console.error("Error fetching college routes:", err);
      toast.error("Failed to load college routes");
    }
  };

  // Shared by the three shift imports: read sheet -> build routes -> save -> refresh.
  const importRoutes = async (e, { hasGirls, channel, setRoutes, refetch, setLastUpdated, message }) => {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;

    try {
      const rows = await readFirstSheetRows(file);
      const parsedData = rowsToRoutes(rows, { hasGirls });

      setRoutes(parsedData);
      await getIpcRenderer().invoke(channel, parsedData);
      refetch();
      setLastUpdated(new Date());
      toast.success(message);
    } catch (err) {
      console.error("Import failed:", err);
      toast.error("Could not read that file. Please check the format.");
    } finally {
      input.value = "";
    }
  };

  const handleCollegeUpload = (e) =>
    importRoutes(e, {
      hasGirls: true,
      channel: "insert-route-college-dummy",
      setRoutes: setRoutesCollege,
      refetch: fetchRoutesCollege,
      setLastUpdated: setLastUpdatedCollege,
      message: "College shift data has been applied from Excel!",
    });

  const handleDayShiftUpload = (e) =>
    importRoutes(e, {
      hasGirls: true,
      channel: "insert-route-dummy",
      setRoutes,
      refetch: fetchRoutes,
      setLastUpdated: setLastUpdatedDay,
      message: "Day shift data applied from Excel successfully!",
    });

  const handleFileUpload = (e) =>
    importRoutes(e, {
      hasGirls: false,
      channel: "insert-route-morning-dummy",
      setRoutes: setRoutes2,
      refetch: fetchRoutes2,
      setLastUpdated: setLastUpdatedMorning,
      message: "Data applied from Excel Successfully!",
    });


  const handleUpdateRouteCollege = async () => {
    if (!selectedRouteCollege) {
      toast.error("Please select a route");
      return;
    }

    if (!updatedStandsCollege.length) {
      toast.error("Add at least one stand");
      return;
    }

    try {
      const totalBoys = updatedStandsCollege.reduce(
        (acc, curr) => acc + Number(curr.boys || 0),
        0
      );
      const totalGirls = updatedStandsCollege.reduce(
        (acc, curr) => acc + Number(curr.girls || 0),
        0
      );

      const ipcRenderer = getIpcRenderer();
      const result = await ipcRenderer.invoke("update-route-college", {
        name: selectedRouteCollege,
        stands: updatedStandsCollege,
        totalBoys,
        totalGirls,
      });

      if (result?.success) {
        await fetchRoutesCollege();
        setSelectedRouteCollege("");
        setUpdatedStandsCollege([]);
        setNewStandNameCollege("");
        setNewBoysCountCollege("");
        setNewGirlsCountCollege("");
        toast.success("College route has been updated");
      } else {
        const errorMsg = result?.error || "Failed to update route";
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Error updating college route:", err);
      toast.error(err.message || "An error occurred while updating the route");
    }
  };

  const handleAddNewStandCollege = () => {
    const trimmedName = newStandNameCollege.trim().toLowerCase();

    if (!trimmedName) {
      toast.error("Enter the stand name");
      return;
    }

    if (!newBoysCountCollege || isNaN(parseInt(newBoysCountCollege))) {
      toast.error("Enter number of boys (must be a number)");
      return;
    }

    if (!newGirlsCountCollege || isNaN(parseInt(newGirlsCountCollege))) {
      toast.error("Enter number of girls (must be a number)");
      return;
    }

    const isDuplicate = updatedStandsCollege.some(
      (stand) => stand.name.toLowerCase() === trimmedName
    );

    if (isDuplicate) {
      toast.error("This stand name already exists");
      return;
    }

    const isDuplicateInOtherRoutes = routesCollege.some(
      (route) =>
        route.name !== selectedRouteCollege &&
        route.stands.some((stand) => stand.name.toLowerCase() === trimmedName)
    );

    if (isDuplicateInOtherRoutes) {
      toast.error("This stand name already exists in another route");
      return;
    }

    setUpdatedStandsCollege((prev) => [
      ...prev,
      {
        name: newStandNameCollege.trim(),
        boys: parseInt(newBoysCountCollege),
        girls: parseInt(newGirlsCountCollege),
      },
    ]);

    setNewStandNameCollege("");
    setNewBoysCountCollege("");
    setNewGirlsCountCollege("");
  };

  const handleUpdateStandCountCollege = (index, type, value) => {
    const newValue = parseInt(value);
    if (isNaN(newValue)) return;

    setUpdatedStandsCollege((prev) =>
      prev.map((stand, i) =>
        i === index ? { ...stand, [type]: newValue } : stand
      )
    );
  };

  const handleRemoveUpdatedStandCollege = (index) => {
    setUpdatedStandsCollege((prev) => prev.filter((_, i) => i !== index));
  };


  const handleBusUpload = async (e) => {
    const input = e.target;
    const file = input.files[0];
    if (!file) return;

    try {
      const busData = rowsToBuses(await readFirstSheetRows(file));
      toast.success("Bus data uploaded successfully!");
      await getIpcRenderer().invoke("insert-bus-dummy", busData);
      fetchBuses();
    } catch (err) {
      console.error("Bus import failed:", err);
      toast.error("Could not read that file. Please check the format.");
    } finally {
      input.value = "";
    }
  };


  const fetchRoutes = async () => {
    try {
      const ipcRenderer = getIpcRenderer();
      const res = await ipcRenderer.invoke("fetch-routes");
      setRoutes(res.data || []);
    } catch (err) {
      console.error("Error fetching routes:", err);
      toast.error("Failed to load routes");
    }
  };

  const fetchRoutes2 = async () => {
    try {
      const ipcRenderer = getIpcRenderer();
      const res = await ipcRenderer.invoke("fetch-routes-morning");
      setRoutes2(res.data || []);
    } catch (err) {
      console.error("Error fetching routes:", err);
      toast.error("Failed to load routes");
    }
  };

  const fetchBuses = async () => {
    try {
      const ipcRenderer = getIpcRenderer();
      const res = await ipcRenderer.invoke("fetch-buses");
      setBuses(res.data || []);
      setActiveBuses(res.data || []);
    } catch (err) {
      console.error("Error fetching buses:", err);
      toast.error("Failed to load buses");
    }
  };

  useEffect(() => {
    fetchRoutes();
    fetchRoutes2();
  }, []);

  useEffect(() => {
    if (isShow === 1 || isShow === 2 || isShow === 5) {
      fetchBuses();
    }
  }, [isShow]);


  const handleKeyDown = (e) => {
    if (e.key === "Enter" || e.key === "NumpadEnter" || e.key === ",") {
      e.preventDefault();
      const forbiddenCharsRegex =
        /[!@#$%^&*()_+{}:"<>?|~`0-9\-=[\];'/><.,\\]/g;
      let cleanedInput = input.replace(forbiddenCharsRegex, "").trim();
      const words = cleanedInput.split(/\s+/);
      cleanedInput = words.length === 1 ? words[0] : words.join(" ");
      const newStand = cleanedInput.toLowerCase();

      if (!cleanedInput) {
        toast.error("Space-only or empty names are not allowed");
        return;
      }

      if (!boysCount || isNaN(parseInt(boysCount))) {
        toast.error("Enter number of boys (must be a number)");
        return;
      }

      if (!girlsCount || isNaN(parseInt(girlsCount))) {
        toast.error("Enter number of girls (must be a number)");
        return;
      }

      const isDuplicateInCurrent = standName.some(
        (stand) => stand.name.trim().toLowerCase() === newStand
      );

      if (isDuplicateInCurrent) {
        toast.error("This stand name has already been added");
        return;
      }

      const isDuplicateInRoutes = routes.some((route) =>
        route.stands.some(
          (stand) => stand.name.trim().toLowerCase() === newStand
        )
      );

      if (isDuplicateInRoutes) {
        toast.error("This stand name already exists in another route");
        return;
      }

      setStandName((prev) => [
        ...prev,
        {
          name: cleanedInput,
          boys: parseInt(boysCount),
          girls: parseInt(girlsCount),
        },
      ]);

      setBoysCount("");
      setGirlsCount("");
      setInput("");
    }
  };

  const handleKeyDown2 = (e) => {
    if (e.key === "Enter" || e.key === "NumpadEnter" || e.key === ",") {
      e.preventDefault();
      const forbiddenCharsRegex =
        /[!@#$%^&*()_+{}:"<>?|~`0-9\-=[\];'/><.,\\]/g;
      let cleanedInput = input2.replace(forbiddenCharsRegex, "").trim();
      const words = cleanedInput.split(/\s+/);
      cleanedInput = words.length === 1 ? words[0] : words.join(" ");
      const newStand = cleanedInput.toLowerCase();

      if (!cleanedInput) {
        toast.error("Space-only or empty names are not allowed");
        return;
      }

      if (!boysCount2 || isNaN(parseInt(boysCount2))) {
        toast.error("Enter number of boys (must be a number)");
        return;
      }

      const isDuplicateInCurrent = standName2.some(
        (stand) => stand.name.trim().toLowerCase() === newStand
      );

      if (isDuplicateInCurrent) {
        toast.error("This stand name has already been added");
        return;
      }

      const isDuplicateInRoutes = routes2.some((route) =>
        route.stands.some(
          (stand) => stand.name.trim().toLowerCase() === newStand
        )
      );

      if (isDuplicateInRoutes) {
        toast.error("This stand name already exists in another route");
        return;
      }

      setStandName2((prev) => [
        ...prev,
        {
          name: cleanedInput,
          boys: parseInt(boysCount2),
        },
      ]);

      setBoysCount2("");
      setInput2("");
    }
  };


  const handleRemoveStand = (index) => {
    setStandName((prev) => prev.filter((_, i) => i !== index));
  };

  const handleRemoveStand2 = (index) => {
    setStandName2((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddRoute = async () => {
    const routeNameValue = routeName.trim().toLowerCase();

    if (!routeNameValue) {
      toast.error("Enter route name");
      return;
    }

    if (!standName.length) {
      toast.error("Add at least one stand");
      return;
    }

    if (routes.some((route) => route.name.toLowerCase() === routeNameValue)) {
      toast.error("This route name already exists");
      return;
    }

    try {
      const totalBoys = standName.reduce((acc, curr) => acc + curr.boys, 0);
      const totalGirls = standName.reduce((acc, curr) => acc + curr.girls, 0);

      const ipcRenderer = getIpcRenderer();
      await ipcRenderer.invoke("insert-route", {
        name: routeName.trim(),
        stands: [...standName],
        totalBoys,
        totalGirls,
      });

      await fetchRoutes();
      setRouteName("");
      setStandName([]);
      setBoysCount("");
      setGirlsCount("");
      toast.success("Route added successfully");
    } catch (err) {
      console.error("Error inserting route:", err);
      toast.error("Failed to add route");
    }
  };

  const handleAddRoute2 = async () => {
    const routeNameValue = routeName2.trim().toLowerCase();

    if (!routeNameValue) {
      toast.error("Enter route name");
      return;
    }

    if (!standName2.length) {
      toast.error("Add at least one stand");
      return;
    }

    if (routes2.some((route) => route.name.toLowerCase() === routeNameValue)) {
      toast.error("This route name already exists");
      return;
    }

    try {
      const totalBoys = standName2.reduce((acc, curr) => acc + curr.boys, 0);

      const ipcRenderer = getIpcRenderer();
      await ipcRenderer.invoke("insert-route-morning", {
        name: routeName2.trim(),
        stands: [...standName2],
        totalBoys,
      });

      await fetchRoutes2();
      setRouteName2("");
      setStandName2([]);
      setBoysCount2("");
      toast.success("Route added successfully");
    } catch (err) {
      console.error("Error inserting route:", err);
      toast.error("Failed to add route");
    }
  };

  const handleDeleteRoute = (index) => {
    const route = routes[index];
    if (route) setPendingDelete({ kind: "route-day", name: route.name });
  };

  const handleDeleteRoute2 = (index) => {
    const route = routes2[index];
    if (route) setPendingDelete({ kind: "route-morning", name: route.name });
  };

  const handleDeleteBus = (busNumber) => {
    setPendingDelete({ kind: "bus", name: busNumber });
  };

  const handleToggleBusStatus = async (busNumber, newStatus) => {
    try {
      const ipcRenderer = getIpcRenderer();
      await ipcRenderer.invoke("update-bus-status", {
        number: busNumber,
        isActive: newStatus,
      });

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

  const deleteKinds = {
    "route-day": { title: "Delete Route", channel: "delete-route", refetch: fetchRoutes, ok: "Route deleted successfully", fail: "Failed to delete route" },
    "route-morning": { title: "Delete Route", channel: "delete-route-morning", refetch: fetchRoutes2, ok: "Route deleted successfully", fail: "Failed to delete route" },
    "route-college": { title: "Delete Route", channel: "delete-route-college", refetch: fetchRoutesCollege, ok: "College route deleted successfully", fail: "Failed to delete route" },
    bus: { title: "Delete Bus", channel: "delete-bus", refetch: fetchBuses, ok: "Bus deleted successfully", fail: "Failed to delete bus" },
  };

  const cancelDeletion = () => {
    setPendingDelete(null);
    mainContentRef.current?.focus();
  };

  const confirmDeletion = async () => {
    if (!pendingDelete) return;
    const kind = deleteKinds[pendingDelete.kind];

    try {
      const result = await getIpcRenderer().invoke(kind.channel, pendingDelete.name);

      if (result?.success) {
        await kind.refetch();
        toast.success(kind.ok);
      } else {
        toast.error(kind.fail);
      }
    } catch (err) {
      console.error("Error deleting:", err);
      toast.error("Deletion failed");
    }

    cancelDeletion();
  };




  const handleAddBus = async () => {
    const totalBusCapacity = buses.reduce(
      (acc, bus) => acc + (bus.capacity || 0),
      0
    );
    setTotalBusCapacity(totalBusCapacity);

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
      const ipcRenderer = getIpcRenderer();
      await ipcRenderer.invoke("insert-bus", {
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

  const handleUpdateRoute = async () => {
    if (!selectedRoute) {
      toast.error("Please select a route");
      return;
    }

    if (!updatedStands.length) {
      toast.error("Add at least one stand");
      return;
    }

    try {
      const totalBoys = updatedStands.reduce(
        (acc, curr) => acc + Number(curr.boys || 0),
        0
      );
      const totalGirls = updatedStands.reduce(
        (acc, curr) => acc + Number(curr.girls || 0),
        0
      );

      const ipcRenderer = getIpcRenderer();
      const result = await ipcRenderer.invoke("update-route", {
        name: selectedRoute,
        stands: updatedStands,
        totalBoys,
        totalGirls,
      });

      if (result?.success) {
        await fetchRoutes();
        resetForm();
        toast.success("Route updated successfully");
      } else {
        const errorMsg = result?.error || "Failed to update route";
        toast.error(errorMsg);
      }
    } catch (err) {
      console.error("Error updating route:", err);
      toast.error("Route update failed");
    }
  };

  const resetForm = () => {
    setSelectedRoute("");
    setUpdatedStands([]);
    setNewStandName("");
    setNewBoysCount("");
    setNewGirlsCount("");
  };

  const handleAddNewStand = () => {
    const trimmedName = newStandName.trim().toLowerCase();

    if (!trimmedName) {
      toast.error("Enter stand name");
      return;
    }

    if (!newBoysCount || isNaN(parseInt(newBoysCount))) {
      toast.error("Enter number of boys (must be a number)");
      return;
    }

    if (!newGirlsCount || isNaN(parseInt(newGirlsCount))) {
      toast.error("Enter number of girls (must be a number)");
      return;
    }

    const isDuplicate = updatedStands.some(
      (stand) => stand.name.toLowerCase() === trimmedName
    );

    if (isDuplicate) {
      toast.error("This stand name already exists");
      return;
    }

    const isDuplicateInOtherRoutes = routes.some(
      (route) =>
        route.name !== selectedRoute &&
        route.stands.some((stand) => stand.name.toLowerCase() === trimmedName)
    );

    if (isDuplicateInOtherRoutes) {
      toast.error("This stand name already exists in another route");
      return;
    }

    setUpdatedStands((prev) => [
      ...prev,
      {
        name: newStandName.trim(),
        boys: parseInt(newBoysCount),
        girls: parseInt(newGirlsCount),
      },
    ]);

    setNewStandName("");
    setNewBoysCount("");
    setNewGirlsCount("");
  };

  const handleUpdateStandCount = (index, type, value) => {
    const newValue = parseInt(value);
    if (isNaN(newValue)) return;

    setUpdatedStands((prev) =>
      prev.map((stand, i) =>
        i === index ? { ...stand, [type]: newValue } : stand
      )
    );
  };

  const handleRemoveUpdatedStand = (index) => {
    setUpdatedStands((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateRouteMorning = async () => {
    if (!selectedRouteMorning) {
      toast.error("Please select a route");
      return;
    }

    if (!updatedStandsMorning.length) {
      toast.error("Add at least one stand");
      return;
    }

    try {
      const totalBoys = updatedStandsMorning.reduce(
        (acc, curr) => acc + curr.boys,
        0
      );

      const ipcRenderer = getIpcRenderer();
      const result = await ipcRenderer.invoke("update-route-morning", {
        name: selectedRouteMorning,
        stands: updatedStandsMorning,
        totalBoys,
      });

      if (result?.success) {
        await fetchRoutes2();
        setSelectedRouteMorning("");
        setUpdatedStandsMorning([]);
        setNewStandNameMorning("");
        setNewBoysCountMorning("");
        toast.success("Morning shift route updated successfully");
      } else {
        toast.error("Failed to update route");
      }
    } catch (err) {
      console.error("Error updating morning route:", err);
      toast.error("Route update failed");
    }
  };

  const handleAddNewStandMorning = () => {
    const trimmedName = newStandNameMorning.trim().toLowerCase();

    if (!trimmedName) {
      toast.error("Enter stand name");
      return;
    }

    if (!newBoysCountMorning || isNaN(parseInt(newBoysCountMorning))) {
      toast.error("Enter number of boys (must be a number)");
      return;
    }

    const isDuplicate = updatedStandsMorning.some(
      (stand) => stand.name.toLowerCase() === trimmedName
    );

    if (isDuplicate) {
      toast.error("This stand name already exists");
      return;
    }

    const isDuplicateInOtherRoutes = routes2.some(
      (route) =>
        route.name !== selectedRouteMorning &&
        route.stands.some((stand) => stand.name.toLowerCase() === trimmedName)
    );

    if (isDuplicateInOtherRoutes) {
      toast.error("This stand name already exists in another route");
      return;
    }

    setUpdatedStandsMorning((prev) => [
      ...prev,
      {
        name: newStandNameMorning.trim(),
        boys: parseInt(newBoysCountMorning),
      },
    ]);

    setNewStandNameMorning("");
    setNewBoysCountMorning("");
  };

  const handleUpdateStandCountMorning = (index, value) => {
    const newValue = parseInt(value);
    if (isNaN(newValue)) return;

    setUpdatedStandsMorning((prev) =>
      prev.map((stand, i) =>
        i === index ? { ...stand, boys: newValue } : stand
      )
    );
  };

  const handleRemoveUpdatedStandMorning = (index) => {
    setUpdatedStandsMorning((prev) => prev.filter((_, i) => i !== index));
  };

  const handleResetDatabase = async () => {
    try {
      const ipcRenderer = getIpcRenderer();
      const result = await ipcRenderer.invoke("reset-database");

      if (result?.success) {
        await fetchRoutes();
        await fetchRoutes2();
        fetchRoutesCollege();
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
      className="pb pb-page flex min-h-screen"
    >
      <MotionConfig reducedMotion="user">
      <ConfirmDeleteDialog
        request={pendingDelete && { title: deleteKinds[pendingDelete.kind].title, name: pendingDelete.name }}
        onCancel={cancelDeletion}
        onConfirm={confirmDeletion}
      />

      {/* Navigation (Sidebar) */}
      <aside className="pb-sidebar w-64 sm:w-72 fixed h-screen z-20 flex flex-col">
        <div className="px-5 py-4 flex items-center gap-3">
          <div className="pb-box w-12 h-12 p-1.5 shrink-0">
            <img src="bcpsc.png" alt="Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <h2 className="text-base font-semibold">System Config</h2>
            <p className="pb-muted text-xs">Management Portal</p>
          </div>
        </div>

        <nav className="flex-1 px-3 py-2 overflow-y-auto no-scrollbar">
          <div className="space-y-0.5">
            <p className="pb-nav-heading">Operational Shifts</p>
          {tabs.slice(0, 3).map((tab) => (
              <Button label={tab.label} variant="ghost" size="md"
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              icon={React.createElement(tab.icon, { size: 16 })}
              className={`pb-nav-item ${isShow === tab.id ? "pb-nav-item--active" : ""}`}
              />
          ))}
          </div>

          <div className="mt-5 space-y-0.5">
            <p className="pb-nav-heading">Configuration</p>
            {tabs.slice(3).map((tab) => (
              <Button label={tab.label} variant="ghost" size="md"
              key={tab.id}
              onClick={() => selectTab(tab.id)}
              icon={React.createElement(tab.icon, { size: 16 })}
              className={`pb-nav-item ${isShow === tab.id ? "pb-nav-item--active" : ""}`}
              />
            ))}
          </div>
        </nav>

        <div className="p-3">
          <Button size="md"
            label="Exit Settings"
            onClick={() => navigate("/")}
            variant="primary"
            icon={<FaArrowLeftLong />}
            className="pb-btn pb-btn-block"
          >
            Exit Settings
          </Button>
      </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 ml-64 sm:ml-72 min-h-screen relative">
        {/* Top Floating Info Bar */}
        <div className="pb-topbar fixed top-0 right-0 left-64 sm:left-72 z-30 h-14 px-6 flex items-center justify-end">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2">
              <span className="pb-muted text-xs">Last Data Update</span>
              <div className="pb-counter">
                {isShow === 0 && (lastUpdatedDay ? lastUpdatedDay.toLocaleTimeString() : "No data")}
                {isShow === 4 && (lastUpdatedMorning ? lastUpdatedMorning.toLocaleTimeString() : "No data")}
                {isShow === 6 && (lastUpdatedCollege ? lastUpdatedCollege.toLocaleTimeString() : "No data")}
                {![0, 4, 6].includes(isShow) && "System Ready"}
              </div>
            </div>
            
            <div className="hidden"></div>

            <div className="flex items-center gap-2">
              <span className="pb-muted text-xs">Seat Optimization</span>
              <div className={`pb-counter ${
                (isShow === 0 && daySeatsNeeded > 0) || (isShow === 4 && morningSeatsNeeded > 0) || (isShow === 6 && collegeSeatsNeeded > 0)
                  ? "pb-text-danger" : "pb-text-success"
              }`}>
                {isShow === 0 && (daySeatsNeeded > 0 ? `${daySeatsNeeded} Required` : "Optimized")}
                {isShow === 4 && (morningSeatsNeeded > 0 ? `${morningSeatsNeeded} Required` : "Optimized")}
                {isShow === 6 && (collegeSeatsNeeded > 0 ? `${collegeSeatsNeeded} Required` : "Optimized")}
                {![0, 4, 6].includes(isShow) && "Functional"}
              </div>
            </div>
          </div>
        </div>

        <div className="mx-auto max-w-5xl px-6 pb-10 pt-20">
      <AnimatePresence mode="wait" custom={direction} initial={false}>
            {isShow === 6 && (
              <ShiftRoutePanel
                key="college-shift"
                direction={direction}
                shiftName="College"
                subtitle="Manage routes and student counts for higher education units"
                routePlaceholder="e.g., North-Bound Express"
                onImport={() => setDummyCollege(true)}
                routeName={routeNameCollege}
                onRouteNameChange={setRouteNameCollege}
                boysCount={boysCountCollege}
                onBoysCountChange={setBoysCountCollege}
                girlsCount={girlsCountCollege}
                onGirlsCountChange={setGirlsCountCollege}
                stands={standNameCollege}
                standInput={inputCollege}
                onStandInputChange={setInputCollege}
                onStandInputKeyDown={handleKeyDownCollege}
                onRemoveStand={handleRemoveStandCollege}
                onCreateRoute={handleAddRouteCollege}
                routes={routesCollege}
                onDeleteRoute={handleDeleteRouteCollege}
              />
            )}


            {isShow === 7 && (
              <ShiftUpdatePanel
                key="college-update"
                direction={direction}
                shiftName="College"
                subtitle="Synchronize student headcounts for existing college routes"
                routes={routesCollege}
                selectedRoute={selectedRouteCollege}
                onSelectRoute={setSelectedRouteCollege}
                stands={updatedStandsCollege}
                onStandCountChange={handleUpdateStandCountCollege}
                onRemoveStand={handleRemoveUpdatedStandCollege}
                newStandName={newStandNameCollege}
                onNewStandNameChange={setNewStandNameCollege}
                newBoysCount={newBoysCountCollege}
                onNewBoysCountChange={setNewBoysCountCollege}
                newGirlsCount={newGirlsCountCollege}
                onNewGirlsCountChange={setNewGirlsCountCollege}
                onAddStand={handleAddNewStandCollege}
                onSave={handleUpdateRouteCollege}
                onDiscard={() => {
                  setSelectedRouteCollege("");
                  setUpdatedStandsCollege([]);
                }}
              />
            )}


            {isShow === 0 && (
              <ShiftRoutePanel
                key="day-shift"
                direction={direction}
                shiftName="Day"
                subtitle="Configure primary day-shift routes and student allocations"
                routePlaceholder="e.g., Route Alpha"
                onImport={() => setDummy3(true)}
                routeName={routeName}
                onRouteNameChange={setRouteName}
                boysCount={boysCount}
                onBoysCountChange={setBoysCount}
                girlsCount={girlsCount}
                onGirlsCountChange={setGirlsCount}
                stands={standName}
                standInput={input}
                onStandInputChange={setInput}
                onStandInputKeyDown={handleKeyDown}
                onRemoveStand={handleRemoveStand}
                onCreateRoute={handleAddRoute}
                routes={routes}
                onDeleteRoute={handleDeleteRoute}
              />
            )}


            {isShow === 1 && (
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
                  <Button label="Import Fleet (.xlsx)" variant="secondary" size="md"
                    onClick={() => setDummy2(true)}
                    className="pb-btn"
                  >
                    Import Fleet (.xlsx)
                  </Button>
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

            {isShow === 2 && (
              <ShiftUpdatePanel
                key="day-update"
                direction={direction}
                shiftName="Day"
                subtitle="Adjust headcounts for specific Day shift routes"
                routes={routes}
                selectedRoute={selectedRoute}
                onSelectRoute={setSelectedRoute}
                stands={updatedStands}
                onStandCountChange={handleUpdateStandCount}
                onRemoveStand={handleRemoveUpdatedStand}
                newStandName={newStandName}
                onNewStandNameChange={setNewStandName}
                newBoysCount={newBoysCount}
                onNewBoysCountChange={setNewBoysCount}
                newGirlsCount={newGirlsCount}
                onNewGirlsCountChange={setNewGirlsCount}
                onAddStand={handleAddNewStand}
                onSave={handleUpdateRoute}
                onDiscard={() => {
                  setSelectedRoute("");
                  setUpdatedStands([]);
                }}
              />
            )}


            {isShow === 4 && (
              <ShiftRoutePanel
                key="morning-shift"
                direction={direction}
                shiftName="Morning"
                subtitle="Manage early morning transit routes and student headcounts"
                routePlaceholder="e.g., Morning Route 1"
                hasGirls={false}
                onImport={() => setDummy(!dummy)}
                routeName={routeName2}
                onRouteNameChange={setRouteName2}
                boysCount={boysCount2}
                onBoysCountChange={setBoysCount2}
                stands={standName2}
                standInput={input2}
                onStandInputChange={setInput2}
                onStandInputKeyDown={handleKeyDown2}
                onRemoveStand={handleRemoveStand2}
                onCreateRoute={handleAddRoute2}
                routes={routes2}
                onDeleteRoute={handleDeleteRoute2}
              />
            )}

            {isShow === 5 && (
              <ShiftUpdatePanel
                key="morning-update"
                direction={direction}
                shiftName="Morning"
                subtitle="Adjust student headcounts for early morning transit lines"
                hasGirls={false}
                routes={routes2}
                selectedRoute={selectedRouteMorning}
                onSelectRoute={(value) => {
                  setSelectedRouteMorning(value);
                  if (value) {
                    const route = routes2.find((r) => r.name === value);
                    setUpdatedStandsMorning(route ? [...route.stands] : []);
                  }
                }}
                stands={updatedStandsMorning}
                onStandCountChange={(index, _type, value) =>
                  handleUpdateStandCountMorning(index, value)
                }
                onRemoveStand={handleRemoveUpdatedStandMorning}
                newStandName={newStandNameMorning}
                onNewStandNameChange={setNewStandNameMorning}
                newBoysCount={newBoysCountMorning}
                onNewBoysCountChange={setNewBoysCountMorning}
                onAddStand={handleAddNewStandMorning}
                onSave={handleUpdateRouteMorning}
                onDiscard={() => {
                  setSelectedRouteMorning("");
                  setUpdatedStandsMorning([]);
                }}
              />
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
                <div className="hidden">
                  <HiOutlineX size={48} />
                </div>
                <h1 className="pb-title pb-page-header">System Maintenance</h1>
                <p className="pb-muted mb-6 text-sm">
                  Warning: Performing a hard reset will permanently purge all route configurations, fleet data, and current assignments. This action is irreversible.
                </p>
                
                <div className="pb-flash pb-flash-danger p-4 flex items-center justify-between gap-4">
                  <h3 className="pb-text-danger text-sm font-semibold">Dangerous Operations</h3>
                  <Button label="Nuke Entire Database" variant="destructive" size="md"
                    onClick={handleResetDatabase}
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
              <motion.div key="audio-library" custom={direction} variants={panelVariants} initial="enter" animate="center" exit="exit">
                <AudioLibrary
                  availableBusNumbers={[...new Set(buses
                    .map((bus) => String(bus.number ?? bus.busNumber ?? bus.id ?? "").trim())
                    .filter(Boolean))]
                    .sort((first, second) => first.localeCompare(second, undefined, { numeric: true, sensitivity: "base" }))}
                  availableStands={[...routes, ...routes2, ...routesCollege]
                    .flatMap((route) => route.stands || [])
                    .map((stand) => typeof stand === "string" ? stand : stand.name || stand.originalName)
                    .filter(Boolean)
                    .filter((stand, index, all) => all.indexOf(stand) === index)}
                />
              </motion.div>
            )}
      </AnimatePresence>
        </div>
      </main>


      <ImportDialog isOpen={dummyCollege} onClose={() => setDummyCollege(false)} label="Upload College XLSX" onFile={handleCollegeUpload} />
      <ImportDialog isOpen={dummy} onClose={() => setDummy(false)} label="Upload Morning Shift XLSX" onFile={handleFileUpload} />
      <ImportDialog isOpen={dummy2} onClose={() => setDummy2(false)} label="Upload Buses XLSX" onFile={handleBusUpload} />
      <ImportDialog isOpen={dummy3} onClose={() => setDummy3(false)} label="Upload Day Shift XLSX" onFile={handleDayShiftUpload} />

      </MotionConfig>
    </div>
  );
};

export default Settings;
