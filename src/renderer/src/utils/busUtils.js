export const getBusId = (bus) => {
  return String(bus?.id ?? bus?.number ?? bus?._id ?? bus?.busNumber ?? "");
};

export const getBusNumber = (bus) => {
  return String(bus?.number ?? bus?.id ?? bus?._id ?? bus?.busNumber ?? "");
};

export const normalizeStandName = (name) => {
  return String(name || "")
    .trim()
    .replace(/\s*\((boys|girls)\s+part\s+\d+\)\s*$/i, "")
    .replace(/\s*\(part\s+\d+\)\s*$/i, "")
    .replace(/\s*\((boys|girls)\s+part\)\s*$/i, "")
    .replace(/\s*\(part\)\s*$/i, "");
};

export const getAvailableBuses = (activeBuses, assignedBuses, editingBusId = "") => {
  const editingId = String(editingBusId);
  const assignedIds = (assignedBuses || []).map((b) => getBusId(b));
  const assignedFiltered = assignedIds.filter((id) => id !== editingId);
  
  return (activeBuses || []).filter((bus) => {
    const id = getBusId(bus);
    return !assignedFiltered.includes(id);
  });
};

export const calculateOccupancy = (selectedStudents, capacity) => {
  if (!capacity || capacity === 0) return 0;
  return Math.min(100, (selectedStudents / capacity) * 100);
};

export const getStudentCount = (stand, gender) => {
  if (gender === "boys") {
    return Number(stand.boys || 0);
  }
  return Number(stand.girls || 0);
};


