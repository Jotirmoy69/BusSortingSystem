import React, { useEffect, useState } from "react";
import AssignmentTable from "../components/AssignmentTable";
import EmptyBoard from "../components/EmptyBoard";
import Board from "../components/timetable/Board";
import "../styles/primer.css";

function Print() {
  // null until the main window has sent the data, so no quote flashes first
  const [assignedBuses, setAssignedBuses] = useState(null);
  const [isTimetable, setTimetable] = useState(false);

  useEffect(() => {
    const handleAssignedBuses = (data) => {
      const buses = Array.isArray(data) ? data : Array.isArray(data?.buses) ? data.buses : [];
      setAssignedBuses(buses);
      setTimetable(data?.shift === "__timetable__");
    };

    return window.api.display.onData(handleAssignedBuses);
  }, []);

  if (isTimetable) {
    return (
      <main className="pb pb-page min-h-screen" data-color-mode="light">
        <Board />
      </main>
    );
  }

  return (
    <main className="pb pb-page flex h-dvh flex-col px-4 pt-4 pb-2 sm:px-10 print:block print:h-auto print:p-0" data-color-mode="light">
      {assignedBuses && (assignedBuses.length
        ? <AssignmentTable assignedBuses={assignedBuses} />
        : <EmptyBoard />)}
    </main>
  );
}

export default Print;
 
