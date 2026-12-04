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
    <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100">
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-lg font-semibold text-gray-800">Bus Selection</h2>
        <span className="text-xs font-medium px-2 py-1 bg-purple-100 text-purple-800 rounded-full">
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
              buttonClassName="w-full p-3 rounded-lg border border-gray-200 bg-gray-50 focus:border-purple-500 focus:ring-1 focus:ring-purple-500"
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
              <p className="text-red-500 text-sm mt-2">No buses available for assignment</p>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="bus-selected"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="bg-gradient-to-r from-purple-50 to-indigo-50 rounded-lg p-5 border border-purple-100"
          >
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-xl font-bold text-gray-800 flex items-center gap-2">
                  <span className="bg-purple-600 text-white p-1 px-2.5 rounded-lg">
                    {selected.number}
                  </span>
                  <span>{selected.capacity || 0} Seats</span>
                </h3>
                <p className="text-sm text-gray-500 mt-1">{summaryText}</p>
              </div>

              <Button
                label="Change bus"
                variant="ghost"
                size="md"
                icon={<HiPencil className="text-lg" />}
                isIconOnly
                onClick={onClear}
                className="p-2 rounded-full hover:bg-purple-100 text-gray-500 hover:text-purple-700"
              />
            </div>

            <div className="mt-5">
              <div className="flex justify-between text-sm font-medium mb-1">
                <span className="text-gray-600">{occupancyTitle}</span>
                <span className={isOver ? "text-red-600" : "text-gray-600"}>{occupancyText}</span>
              </div>

              <div className="h-2 w-full bg-gray-200 rounded-full overflow-hidden">
                <motion.div
                  className={`h-full ${
                    isOver ? "bg-red-500" : "bg-gradient-to-r from-purple-500 to-indigo-600"
                  }`}
                  initial={{ width: "0%" }}
                  animate={{ width: `${occupancyPercentage}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                />
              </div>

              {isOver && warningText && (
                <p className="text-red-600 text-xs font-medium mt-2">{warningText}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default BusSelectionCard;
