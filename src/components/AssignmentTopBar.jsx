import { Button } from "@astryxdesign/core/Button";
import { motion } from "framer-motion";
import { HiOutlineTrash } from "./MedusaIcons";

const MotionButton = motion.create(Button);

/** Page title, overload slider, and Save / Reset buttons for the assignment pages. */
const AssignmentTopBar = ({
  title,
  subtitle,
  showOverload = true,
  overload,
  onOverloadChange,
  saving = false,
  isSaveDisabled = false,
  onSave,
  onReset,
}) => (
  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
    <div>
      <h1 className="text-2xl md:text-3xl font-bold text-gray-800">{title}</h1>
      <p className="text-gray-500 text-sm">{subtitle}</p>
    </div>

    <div className="flex flex-wrap gap-3 items-center">
      {showOverload && (
        <div className="bg-gray-100 px-4 py-3 items-center rounded-lg flex gap-4 max-w-md">
          <label className="text-sm font-medium w-40 text-gray-700">
            Overload Allowed: <span className="font-bold">{overload}</span>
          </label>
          <input
            type="range"
            min="0"
            max="50"
            step="1"
            value={overload}
            onChange={(e) => onOverloadChange(Number(e.target.value))}
            className="w-32 accent-purple-500"
          />
        </div>
      )}

      <MotionButton
        label={saving ? "Saving..." : "Save Assignment"}
        variant="ghost"
        size="md"
        whileTap={{ scale: 0.97 }}
        onClick={onSave}
        isDisabled={saving || isSaveDisabled}
        className={`px-5 py-2.5 rounded-lg font-medium text-sm flex items-center gap-2 ${
          saving
            ? "bg-purple-400 cursor-not-allowed"
            : "bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-md hover:shadow-lg"
        }`}
      >
        {saving ? "Saving..." : "Save Assignment"}
      </MotionButton>

      <MotionButton
        label="Reset All"
        variant="secondary"
        size="md"
        whileTap={{ scale: 0.97 }}
        onClick={onReset}
        className="px-5 py-2.5 rounded-lg font-medium text-sm flex items-center gap-2 bg-white text-red-600 border border-red-200 hover:bg-red-50 shadow hover:shadow-md"
      >
        <HiOutlineTrash className="text-lg" />
        <span>Reset All</span>
      </MotionButton>
    </div>
  </div>
);

export default AssignmentTopBar;
