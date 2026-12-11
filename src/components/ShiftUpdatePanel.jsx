import { Button } from "@astryxdesign/core/Button";
import { motion } from "framer-motion";
import { ImCross } from "./MedusaIcons";
import DropdownMenuSelect from "./DropdownMenuSelect";
import { panelVariants } from "./panelMotion";

const LABEL = "pb-label";
const FIELD = "pb-input";
const COUNT_FIELD = "pb-input";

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
    className=""
  >
    <div className="pb-page-header">
      <h1 className="pb-title">{shiftName} Route Sync</h1>
      <p className="pb-subtitle">{subtitle}</p>
    </div>

    <div className="space-y-5">
      <section className="max-w-xl">
        <label className={`${LABEL} mb-1.5`}>Active Route</label>
        <DropdownMenuSelect
          label="Active Route"
          value={selectedRoute}
          onChange={onSelectRoute}
          placeholder="Choose route to update..."
          buttonClassName="pb-select"
          options={[
            { value: "", label: "Choose route to update..." },
            ...routes.map((route) => ({ value: route.name, label: route.name })),
          ]}
        />
      </section>

      {selectedRoute && (
        <div className="space-y-5 animate-in fade-in duration-200">
          <section>
            <h3 className="pb-section-title">
              Configured Locations
            </h3>
            <div className="pb-box grid grid-cols-1 divide-y divide-[var(--pb-border-muted)]">
              {stands.map((stand, index) => (
                <motion.div
                  key={index}
                  layout
                  transition={{ layout: { type: "spring", bounce: 0, duration: 0.2 } }}
                  className="flex items-center justify-between gap-4 px-4 py-2"
                >
                  <div className="text-sm font-semibold">{stand.name}</div>
                  <div className="flex items-center gap-4">
                    <div className="flex items-center gap-2">
                      <span className="pb-muted text-xs font-semibold">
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
                      <div className="flex items-center gap-2">
                        <span className="pb-muted text-xs font-semibold">G</span>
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
                      className="pb-btn pb-btn-icon pb-btn-danger"
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </section>

          <section className="pb-box-subtle p-4">
            <h3 className="pb-section-title">
              Register New Stand
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2">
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
                  className="pb-btn pb-btn-block"
                >
                  Add Stand
                </Button>
              </div>
            </div>
          </section>

          <div className="pb-divider flex gap-2">
            <Button
              label="Push Synchronized Data"
              variant="primary"
              size="md"
              onClick={onSave}
              className="pb-btn pb-btn-primary"
            >
              Push Synchronized Data
            </Button>
            <Button
              label="Discard"
              variant="secondary"
              size="md"
              onClick={onDiscard}
              className="pb-btn"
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
