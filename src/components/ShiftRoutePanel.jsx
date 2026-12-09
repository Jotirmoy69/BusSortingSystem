import { Button } from "@astryxdesign/core/Button";
import { motion } from "framer-motion";
import { ImCross, HiOutlineTrash } from "./MedusaIcons";
import { panelVariants } from "./panelMotion";

const MotionButton = motion.create(Button);

const LABEL = "text-xs font-bold text-slate-500 uppercase tracking-wider ml-1";
const SECTION_TITLE =
  "text-sm font-black uppercase tracking-widest text-slate-400 mb-6 flex items-center gap-2";

/**
 * One panel for creating and listing routes of a shift (Day / Morning / College).
 * Day and College track boys + girls; Morning tracks boys only (hasGirls = false).
 */
const ShiftRoutePanel = ({
  shiftName,
  subtitle,
  routePlaceholder,
  hasGirls = true,
  direction,
  onImport,
  routeName,
  onRouteNameChange,
  boysCount,
  onBoysCountChange,
  girlsCount,
  onGirlsCountChange,
  stands,
  standInput,
  onStandInputChange,
  onStandInputKeyDown,
  onRemoveStand,
  onCreateRoute,
  routes,
  onDeleteRoute,
}) => {
  const sum = (key) => routes.reduce((acc, route) => acc + (route[key] || 0), 0);
  const columnCount = hasGirls ? 5 : 4;

  return (
    <motion.div
      custom={direction}
      variants={panelVariants}
      initial="enter"
      animate="center"
      exit="exit"
      className="premium-card p-4 sm:p-6 md:p-8 lg:p-10"
    >
      <div className="flex justify-between items-center mb-10 pb-6 border-b border-slate-100">
        <div>
          <h1 className="text-3xl font-black text-slate-900">{shiftName} Shift</h1>
          <p className="text-slate-500 font-medium mt-1 text-sm italic">{subtitle}</p>
        </div>
        <MotionButton
          label={`Import ${shiftName} Data (.xlsx)`}
          variant="secondary"
          size="md"
          whileTap={{ scale: 0.97 }}
          onClick={onImport}
          className="premium-button-secondary border-indigo-100 text-indigo-600 hover:bg-indigo-50"
        >
          {`Import ${shiftName} Data (.xlsx)`}
        </MotionButton>
      </div>

      <div className="space-y-8">
        <section>
          <h3 className={SECTION_TITLE}>
            <span className="w-8 h-px bg-slate-200"></span>
            Route Entry
          </h3>
          <div className="space-y-2">
            <label className={LABEL}>Route Designation</label>
            <input
              value={routeName}
              onChange={(e) => onRouteNameChange(e.target.value)}
              type="text"
              className="premium-input text-lg font-bold"
              placeholder={routePlaceholder}
            />
          </div>
        </section>

        <section
          className={`grid grid-cols-1 gap-6 ${hasGirls ? "md:grid-cols-2" : ""}`}
        >
          <div className="space-y-2">
            <label className={LABEL}>
              {hasGirls ? "Boys Capacity" : "Total Students"}
            </label>
            <input
              type="number"
              min="0"
              value={boysCount}
              onChange={(e) => onBoysCountChange(e.target.value)}
              className="premium-input font-bold"
              placeholder="0"
            />
          </div>
          {hasGirls && (
            <div className="space-y-2">
              <label className={LABEL}>Girls Capacity</label>
              <input
                type="number"
                min="0"
                value={girlsCount}
                onChange={(e) => onGirlsCountChange(e.target.value)}
                className="premium-input font-bold"
                placeholder="0"
              />
            </div>
          )}
        </section>

        <section>
          <label className={`${LABEL} mb-2 block`}>Stands (Press Enter to add)</label>
          <div className="flex flex-wrap gap-2 p-3 bg-slate-50 border border-slate-200 rounded-2xl min-h-[60px] items-center focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500 transition-all">
            {stands.map((stand, index) => (
              <motion.div
                key={`${stand.name}-${index}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="flex items-center bg-white text-slate-700 gap-3 border border-slate-200 rounded-xl py-2 px-4 shadow-sm"
              >
                <span className="text-sm font-bold">{stand.name}</span>
                <span className="text-[10px] font-black text-indigo-500 bg-indigo-50 px-1.5 py-0.5 rounded uppercase">
                  {hasGirls ? `${stand.boys}B / ${stand.girls}G` : `${stand.boys} Pax`}
                </span>
                <Button
                  label="Remove stand"
                  variant="ghost"
                  size="md"
                  icon={<ImCross size={10} />}
                  isIconOnly
                  onClick={() => onRemoveStand(index)}
                  className="text-slate-300 hover:text-rose-500 transition-colors"
                />
              </motion.div>
            ))}
            <input
              type="text"
              value={standInput}
              onChange={(e) => onStandInputChange(e.target.value)}
              onKeyDown={onStandInputKeyDown}
              className="flex-1 min-w-[180px] bg-transparent border-none outline-none text-sm font-bold placeholder:text-slate-300"
              placeholder="Add stand..."
            />
          </div>
        </section>

        <div className="pt-4">
          <MotionButton
            label={`Establish ${shiftName} Route`}
            variant="primary"
            size="md"
            whileTap={{ scale: 0.98 }}
            onClick={onCreateRoute}
            className="premium-button-primary w-full py-4 text-base"
          >
            {`Establish ${shiftName} Route`}
          </MotionButton>
        </div>

        <section className="pt-10 border-t border-slate-100">
          <h3 className={SECTION_TITLE}>
            <span className="w-8 h-px bg-slate-200"></span>
            Route Registry
          </h3>

          <div className="overflow-hidden rounded-2xl border border-slate-100">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-500 font-bold uppercase text-[10px] tracking-widest border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4">Designation</th>
                  <th className="px-6 py-4">Stands Coverage</th>
                  {hasGirls ? (
                    <>
                      <th className="px-6 py-4 text-center">B</th>
                      <th className="px-6 py-4 text-center">G</th>
                    </>
                  ) : (
                    <th className="px-6 py-4 text-center">Total Students</th>
                  )}
                  <th className="px-6 py-4 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {routes.length > 0 ? (
                  routes.map((route, index) => (
                    <tr key={route.name ?? index} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-6 py-4 font-bold text-slate-900">{route.name}</td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {route.stands.map((s, si) => (
                            <span
                              key={si}
                              className="text-[10px] bg-white border border-slate-200 px-1.5 py-0.5 rounded text-slate-500 font-medium whitespace-nowrap"
                            >
                              {s.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center font-bold text-slate-600">
                        {route.totalBoys}
                      </td>
                      {hasGirls && (
                        <td className="px-6 py-4 text-center font-bold text-slate-600">
                          {route.totalGirls}
                        </td>
                      )}
                      <td className="px-6 py-4 text-center">
                        <Button
                          label="Delete"
                          variant="ghost"
                          size="md"
                          icon={<HiOutlineTrash size={18} />}
                          isIconOnly
                          onClick={() => onDeleteRoute(index)}
                          className="p-2 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                        />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={columnCount}
                      className="px-6 py-12 text-center text-slate-400 italic"
                    >
                      No {shiftName} routes registered
                    </td>
                  </tr>
                )}
              </tbody>
              {routes.length > 0 && (
                <tfoot className="bg-slate-50/50 font-black text-slate-900 border-t border-slate-100">
                  <tr>
                    <td className="px-6 py-4 text-indigo-600">{shiftName} Summary</td>
                    <td className="px-6 py-4"></td>
                    <td className="px-6 py-4 text-center text-indigo-600">{sum("totalBoys")}</td>
                    {hasGirls && (
                      <td className="px-6 py-4 text-center text-indigo-600">{sum("totalGirls")}</td>
                    )}
                    <td className="px-6 py-4"></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </section>
      </div>
    </motion.div>
  );
};

export default ShiftRoutePanel;
