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
  <div className="pb-page-header flex flex-col md:flex-row justify-between items-start md:items-center gap-4 pr-16">
    <div>
      <h1 className="pb-title">{title}</h1>
      <p className="pb-subtitle">{subtitle}</p>
    </div>

    <div className="flex flex-wrap gap-2 items-center">
      {showOverload && (
        <div className="pb-box-subtle px-3 py-1 items-center flex gap-3 max-w-md">
          <label className="text-sm w-44">
            Overload Allowed: <span className="font-semibold">{overload}</span>
          </label>
          <input
            type="range"
            min="0"
            max="50"
            step="1"
            value={overload}
            onChange={(e) => onOverloadChange(Number(e.target.value))}
            className="w-32"
          />
        </div>
      )}

      <MotionButton
        label={saving ? "Saving..." : "Save Assignment"}
        variant="ghost"
        size="md"
        onClick={onSave}
        isDisabled={saving || isSaveDisabled}
        className="pb-btn pb-btn-primary"
      >
        {saving ? "Saving..." : "Save Assignment"}
      </MotionButton>

      <MotionButton
        label="Reset All"
        variant="secondary"
        size="md"
        onClick={onReset}
        className="pb-btn pb-btn-danger"
      >
        <HiOutlineTrash className="text-lg" />
        <span>Reset All</span>
      </MotionButton>
    </div>
  </div>
);

export default AssignmentTopBar;
