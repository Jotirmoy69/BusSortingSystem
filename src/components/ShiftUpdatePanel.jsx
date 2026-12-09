import { Button } from "@astryxdesign/core/Button";
import { motion } from "framer-motion";
import { ImCross } from "./MedusaIcons";
import DropdownMenuSelect from "./DropdownMenuSelect";
import { panelVariants } from "./panelMotion";

const LABEL = "text-xs font-bold text-slate-500 uppercase tracking-wider ml-1";
const FIELD =
  "w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none";
const COUNT_FIELD =
  "bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-sm font-bold focus:ring-2 focus:ring-indigo-500/20 outline-none";

/**
 * One panel for editing an existing route of a shift (Day / Morning / College).
 * Day and College edit boys + girls; Morning edits boys only (hasGirls = false).
 */
const ShiftUpdatePanel = ({
  shiftName,
  subtitle,
  hasGirls = true,
  direction,
  routes,
  selectedRoute,
  onSelectRoute,
  stands,
  onStandCountChange, // (index, "boys" | "girls", value)
  onRemoveStand,
  newStandName,
  onNewStandNameChange,
  newBoysCount,
  onNewBoysCountChange,
  newGirlsCount,
  onNewGirlsCountChange,
  onAddStand,
  onSave,
  onDiscard,
}) => (
  <motion.div
    custom={direction}
    variants={panelVariants}
    initial="enter"
    animate="center"
    exit="exit"
    className="premium-card p-4 sm:p-6 md:p-8 lg:p-10"
  >
    <div className="mb-10 pb-6 border-b border-slate-100">
      <h1 className="text-3xl font-black text-slate-900">{shiftName} Route Sync</h1>
      <p className="text-slate-500 font-medium mt-1 text-sm italic">{subtitle}</p>
    </div>

    <div className="space-y-10">
      <section className="max-w-xl">
        <label className={`${LABEL} mb-2 block`}>Active Route</label>
        <DropdownMenuSelect
          label="Active Route"
          value={selectedRoute}
          onChange={onSelectRoute}
          placeholder="Choose route to update..."
          buttonClassName="premium-input text-lg font-bold"
          options={[
            { value: "", label: "Choose route to update..." },
            ...routes.map((route) => ({ value: route.name, label: route.name })),
          ]}
        />
      </section>

      {selectedRoute && (
        <div className="space-y-8 animate-in fade-in duration-200">
          <section>
            <h3 className="text-sm font-black uppercase tracking-widest text-slate-400 mb-6 flex items-center gap-2">
              <span className="w-8 h-px bg-slate-200"></span>
              Configured Locations
            </h3>
            <div className="grid grid-cols-1 gap-3">
              {stands.map((stand, index) => (
                <motion.div
                  key={index}
                  layout
                  transition={{ layout: { type: "spring", bounce: 0, duration: 0.2 } }}
                  className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200 rounded-2xl hover:border-indigo-200 transition-colors"
                >
                  <div className="font-bold text-slate-900">{stand.name}</div>
                  <div className="flex items-center gap-6">
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-black uppercase text-slate-400">
                        {hasGirls ? "B" : "Total PAX"}
                      </span>
                      <input
                        type="number"
                        min="0"
                        value={stand.boys}
                        onChange={(e) => onStandCountChange(index, "boys", e.target.value)}
                        className={`${hasGirls ? "w-20" : "w-24"} ${COUNT_FIELD}`}
                      />
                    </div>
                    {hasGirls && (
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-black uppercase text-slate-400">G</span>
                        <input
                          type="number"
                          min="0"
                          value={stand.girls}
                          onChange={(e) => onStandCountChange(index, "girls", e.target.value)}
                          className={`w-20 ${COUNT_FIELD}`}
                        />
                      </div>
                    )}
                    <Button
                      label="Remove stand"
                      variant="ghost"
                      size="md"
                      icon={<ImCross size={12} />}
                      isIconOnly
                      onClick={() => onRemoveStand(index)}
                      className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </section>

          <section className="bg-slate-50 p-8 rounded-3xl border border-slate-200/60">
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-600 mb-6">
              Register New Stand
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className={hasGirls ? "md:col-span-5" : "md:col-span-6"}>
                <input
                  type="text"
                  value={newStandName}
                  onChange={(e) => onNewStandNameChange(e.target.value)}
                  className={FIELD}
                  placeholder="Stand Name"
                />
              </div>
              <div className={hasGirls ? "md:col-span-2" : "md:col-span-3"}>
                <input
                  type="number"
                  value={newBoysCount}
                  onChange={(e) => onNewBoysCountChange(e.target.value)}
                  className={FIELD}
                  placeholder={hasGirls ? "B" : "PAX"}
                />
              </div>
              {hasGirls && (
                <div className="md:col-span-2">
                  <input
                    type="number"
                    value={newGirlsCount}
                    onChange={(e) => onNewGirlsCountChange(e.target.value)}
                    className={FIELD}
                    placeholder="G"
                  />
                </div>
              )}
              <div className="md:col-span-3">
                <Button
                  label="Add Stand"
                  variant="primary"
                  size="md"
                  onClick={onAddStand}
                  className="w-full py-2.5 bg-indigo-600 text-white rounded-xl font-bold text-sm hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
                >
                  Add Stand
                </Button>
              </div>
            </div>
          </section>

          <div className="flex gap-4 pt-6 border-t border-slate-100">
            <Button
              label="Push Synchronized Data"
              variant="primary"
              size="md"
              onClick={onSave}
              className="premium-button-primary flex-1 py-4"
            >
              Push Synchronized Data
            </Button>
            <Button
              label="Discard"
              variant="secondary"
              size="md"
              onClick={onDiscard}
              className="premium-button-secondary px-10"
            >
              Discard
            </Button>
          </div>
        </div>
      )}
    </div>
  </motion.div>
);

export default ShiftUpdatePanel;
