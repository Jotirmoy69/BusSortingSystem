import { useAppContext } from "../context/context";
import GenderShiftAssignment from "./GenderShiftAssignment";

export default function College() {
  const { stands3, assignedBusesCollege, setAssignedBusesCollege } = useAppContext();

  return (
    <GenderShiftAssignment
      title="College Bus Assignment"
      subtitle="Assign stands to buses for college transport"
      resetLabel="college"
      routeLabel="College Assignment"
      tableMode="college"
      extraFields={(gender) => ({ gender })}
      stands={stands3}
      assignedBuses={assignedBusesCollege}
      setAssignedBuses={setAssignedBusesCollege}
    />
  );
}
