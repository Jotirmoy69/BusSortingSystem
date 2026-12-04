import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";
import { Switch } from "@headlessui/react";
import { AnimatePresence, motion } from "framer-motion";
import { HiOutlineTrash, HiPencil } from "./MedusaIcons";

const SHIFT_LABELS = { morning: "Morning", day: "Day", college: "College" };

const spring = { type: "spring", stiffness: 420, damping: 38 };

const PresetRow = ({ preset, onLoad, onRename, onDelete, onToggleReserve }) => {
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
      className="flex flex-wrap items-center gap-3 sm:gap-4 py-3 border-b border-slate-100 last:border-0"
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
            className="premium-input py-1.5 text-sm font-bold"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraft(preset.name);
              setEditing(true);
            }}
            title="Click to rename"
            className="group flex items-center gap-2 text-left font-bold text-slate-900"
          >
            {preset.name}
            <HiPencil className="text-slate-300 group-hover:text-indigo-500 transition-colors" />
          </button>
        )}
        <p className="text-xs text-slate-400 mt-0.5">
          <span className="font-semibold text-indigo-500">{SHIFT_LABELS[preset.shift] || preset.shift}</span>
          {" · "}
          {preset.assignments.length} buses · {students} students
        </p>
      </div>

      <label className="flex items-center gap-2 select-none cursor-pointer">
        <Switch
          checked={preset.reserve}
          onChange={(value) => onToggleReserve(preset.id, value)}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
            preset.reserve ? "bg-indigo-600" : "bg-slate-200"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
              preset.reserve ? "translate-x-4.5" : "translate-x-0.5"
            }`}
          />
        </Switch>
        <span className="text-xs font-semibold text-slate-600">Reserve buses</span>
      </label>

      <div className="flex items-center gap-2">
        <Button label="Load" variant="secondary" size="md" onClick={() => onLoad(preset)}>
          Load
        </Button>
        <Button
          label="Delete preset"
          variant="ghost"
          size="md"
          icon={<HiOutlineTrash size={18} />}
          isIconOnly
          onClick={() => onDelete(preset)}
          className="text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
        />
      </div>
    </motion.li>
  );
};

/** Save, rename, load and delete bus-assignment presets. */
const PresetPanel = ({
  shiftLabel,
  canSave,
  presets,
  reservedBusCount,
  onSave,
  onLoad,
  onRename,
  onDelete,
  onToggleReserve,
}) => (
  <div className="premium-card p-4 sm:p-5 mb-4 sm:mb-6 md:mb-8">
    <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
      <div>
        <h2 className="text-sm font-black uppercase tracking-widest text-slate-500">Presets</h2>
        <p className="text-xs text-slate-400 mt-0.5">
          Save an assignment to reuse it later. Every shift can use all buses unless a preset's
          <span className="font-semibold"> Reserve buses</span> switch is on.
          {reservedBusCount > 0 && (
            <span className="text-indigo-600 font-semibold">
              {" "}
              {reservedBusCount} bus{reservedBusCount !== 1 ? "es" : ""} currently held back.
            </span>
          )}
        </p>
      </div>
      <Button
        label={`Save ${shiftLabel} as preset`}
        variant="primary"
        size="md"
        isDisabled={!canSave}
        onClick={onSave}
      >
        {`Save ${shiftLabel} as preset`}
      </Button>
    </div>

    {presets.length === 0 ? (
      <p className="text-sm text-slate-400 italic py-4">
        No presets yet. Run the assigner, then save the result here.
      </p>
    ) : (
      <ul>
        <AnimatePresence initial={false}>
          {presets.map((preset) => (
            <PresetRow
              key={preset.id}
              preset={preset}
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
