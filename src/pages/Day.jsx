import { useAppContext } from "../context/context";
import GenderShiftAssignment from "./GenderShiftAssignment";

export default function DayShift() {
  const { stands, assignedBusesDay, setAssignedBusesDay } = useAppContext();

  return (
    <GenderShiftAssignment
      title="Day Shift Bus Assignment"
      subtitle="Assign stands to buses for day shift"
      resetLabel="day shift"
      routeLabel="Day Shift Assignment"
      tableMode="day-shift"
      extraFields={() => ({ shift: "day" })}
      stands={stands}
      assignedBuses={assignedBusesDay}
      setAssignedBuses={setAssignedBusesDay}
    />
  );
}
