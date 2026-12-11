import { Button } from "@astryxdesign/core/Button";
import { AnimatePresence, motion } from "framer-motion";
import { HiPencil } from "./MedusaIcons";
import DropdownMenuSelect from "./DropdownMenuSelect";

/**
 * "Bus Selection" card: a bus picker, then (once a bus is chosen) its seats,
 * how many stands are selected, and an occupancy bar.
 */
const BusSelectionCard = ({
  buses, // all active buses (to resolve the picked value)
  availableBuses, // buses still free to assign
  selected,
  onSelect,
  onClear,
  summaryText,
  occupancyTitle = "Occupancy",
  occupancyText,
  totalSelected,
  occupancyPercentage,
  warningText,
}) => {
  const isBusSelected = Object.keys(selected).length > 0;
  const capacity = Number(selected.capacity || 0);
  const isOver = totalSelected > capacity;
  const noBuses = availableBuses.length === 0;

  return (
    <div className="pb-box p-4">
      <div className="flex justify-between items-center mb-4">
        <h2 className="pb-card-title">Bus Selection</h2>
        <span className="pb-counter">
          {availableBuses.length} available
        </span>
      </div>

      <AnimatePresence mode="wait">
        {!isBusSelected ? (
          <motion.div
            key="bus-select"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-4"
          >
            <DropdownMenuSelect
              label="Select a bus"
              value={selected.number ?? selected.id ?? ""}
              onChange={(value) => {
                const bus = (buses || []).find(
                  (b) => String(b.number) === value || String(b.id) === value
                );
                onSelect(bus || {});
              }}
              placeholder="Select a bus"
              buttonClassName="pb-select w-full"
              isDisabled={noBuses}
              searchable
              searchPlaceholder="Search buses..."
              options={[
                { value: "", label: "Select a bus" },
                ...availableBuses.map((bus) => ({
                  value: String(bus.number ?? bus.id),
                  label: `Bus #${bus.number ?? bus.id} • ${bus.capacity} seats`,
                })),
              ]}
            />

            {noBuses && (
              <p className="pb-text-danger text-sm mt-2">No buses available for assignment</p>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="bus-selected"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="pb-box-subtle p-4"
          >
            <div className="flex justify-between items-start">
              <div>
                <h3 className="pb-card-title flex items-center gap-2">
                  <span className="pb-counter">
                    {selected.number}
                  </span>
                  <span>{selected.capacity || 0} Seats</span>
                </h3>
                <p className="pb-muted text-sm mt-1">{summaryText}</p>
              </div>

              <Button
                label="Change bus"
                variant="ghost"
                size="md"
                icon={<HiPencil className="text-lg" />}
                isIconOnly
                onClick={onClear}
                className="pb-btn pb-btn-icon"
              />
            </div>

            <div className="mt-4">
              <div className="flex justify-between text-sm font-medium mb-1">
                <span className="pb-muted">{occupancyTitle}</span>
                <span className={isOver ? "pb-text-danger" : "pb-muted"}>{occupancyText}</span>
              </div>

              <div className="pb-progress">
                <motion.div
                  className={`pb-bar ${isOver ? "pb-bar-over" : ""}`}
                  initial={{ width: "0%" }}
                  animate={{ width: `${occupancyPercentage}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                />
              </div>

              {isOver && warningText && (
                <p className="pb-text-danger text-xs font-medium mt-2">{warningText}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default BusSelectionCard;
