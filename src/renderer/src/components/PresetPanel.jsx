import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@headlessui/react";
import { AnimatePresence, motion } from "framer-motion";
import { HiOutlineTrash, HiPencil } from "./MedusaIcons";
import { useAppContext } from "../context/context";
import { getShiftLabel } from "../utils/mergeShifts";

const spring = { type: "spring", stiffness: 420, damping: 38 };

const PresetRow = ({ preset, onLoad, onRename, onDelete, onToggleReserve, showReserve }) => {
  const { shifts } = useAppContext();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(preset.name);

  const students = preset.assignments.reduce((s, b) => s + Number(b.assigned || 0), 0);

  const commit = () => {
    setEditing(false);
    if (draft.trim() && draft.trim() !== preset.name) onRename(preset.id, draft);
    else setDraft(preset.name);
  };

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -16 }}
      transition={spring}
      className="flex flex-wrap items-center gap-3 sm:gap-4 py-2 border-b border-[var(--pb-border-muted)] last:border-0"
    >
      <div className="flex-1 min-w-[180px]">
        {editing ? (
          <input
            autoFocus
            value={draft}
            maxLength={40}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commit();
              if (e.key === "Escape") {
                setDraft(preset.name);
                setEditing(false);
              }
            }}
            className="pb-input"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(preset.name);
              setEditing(true);
            }}
            title="Click to rename"
            className="group flex items-center gap-2 text-left text-sm font-semibold"
          >
            {preset.name}
            <HiPencil className="pb-muted" />
          </button>
        )}
        <p className="pb-muted text-xs mt-0.5">
          <span className="font-semibold">{getShiftLabel(preset.shift, shifts)}</span>
          {" · "}
          {preset.assignments.length} buses · {students} students
        </p>
      </div>

      {showReserve && <label className="flex items-center gap-2 select-none cursor-pointer">
        <Switch
          checked={preset.reserve}
          onChange={(value) => onToggleReserve(preset.id, value)}
          className="pb-switch relative inline-flex h-5 w-9 shrink-0 items-center rounded-full"
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
              preset.reserve ? "translate-x-4.5" : "translate-x-0.5"
            }`}
          />
        </Switch>
        <span className="text-xs font-semibold">Reserve buses</span>
      </label>}

      <div className="flex items-center gap-2">
        <Button label="Load" className="pb-btn" variant="secondary" size="md" onClick={() => onLoad(preset)}>
          Load
        </Button>
        <Button
          label="Delete preset"
          variant="ghost"
          size="md"
          icon={<HiOutlineTrash size={18} />}
          isIconOnly
          onClick={() => onDelete(preset)}
          className="pb-btn pb-btn-icon pb-btn-danger"
        />
      </div>
    </motion.li>
  );
};

/** Save, rename, load and delete saved bus assignments. */
const PresetPanel = ({
  shiftLabel,
  canSave,
  presets,
  reservedBusCount,
  showReserve,
  onSave,
  onLoad,
  onRename,
  onDelete,
  onToggleReserve,
}) => (
  <div className="pb-box p-4 mb-4">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
      <div>
        <h2 className="pb-card-title">Saved assignments</h2>
        <p className="pb-muted text-xs mt-0.5">
          Save an assignment to load it again later.
          {showReserve && (
            <>
              {" "}Every shift can use all buses unless a saved one's
              <span className="font-semibold"> Reserve buses</span> switch is on.
            </>
          )}          {reservedBusCount > 0 && (
            <span className="font-semibold">
              {" "}
              {reservedBusCount} bus{reservedBusCount !== 1 ? "es" : ""} currently held back.
            </span>
          )}
        </p>
      </div>
      <Button
        label={`Save ${shiftLabel}`}
        variant="primary"
        className="pb-btn pb-btn-primary"
        size="md"
        isDisabled={!canSave}
        onClick={onSave}
      >
        {`Save ${shiftLabel}`}
      </Button>
    </div>

    {presets.length === 0 ? (
      <p className="pb-muted text-sm py-3">
        Nothing saved yet. Assign some buses, then save them here.
      </p>
    ) : (
      <ul className="max-h-72 overflow-y-auto custom-scrollbar">
        <AnimatePresence initial={false}>
          {presets.map((preset) => (
            <PresetRow
              key={preset.id}
              preset={preset}
              showReserve={showReserve}
              onLoad={onLoad}
              onRename={onRename}
              onDelete={onDelete}
              onToggleReserve={onToggleReserve}
            />
          ))}
        </AnimatePresence>
      </ul>
    )}
  </div>
);

export default PresetPanel;
