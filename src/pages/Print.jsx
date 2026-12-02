import React, { useEffect, useState } from "react";
const { ipcRenderer } = window.require("electron");
import AssignmentTable from "../components/AssignmentTable";

function Print() {
  const [assignedBuses, setAssignedBuses] = useState([]);

  useEffect(() => {
    const handleAssignedBuses = (_event, data) => {
      const buses = Array.isArray(data) ? data : Array.isArray(data?.buses) ? data.buses : [];
      setAssignedBuses(buses);
    };

    ipcRenderer.once("assigned-buses-data", handleAssignedBuses);
    return () => {
      ipcRenderer.removeListener("assigned-buses-data", handleAssignedBuses);
    };
  }, []);

  return (
    <main className="min-h-screen px-4 py-6 sm:px-10 print:px-0 print:py-0">
      <AssignmentTable assignedBuses={assignedBuses} mode="manual" />
    </main>
  );
}

export default Print;
 
