import { Button } from "@astryxdesign/core/Button";
import { motion } from "framer-motion";
import { ImCross, HiOutlineTrash } from "./MedusaIcons";
import { panelVariants } from "./panelMotion";

const LABEL = "pb-label";
const SECTION_TITLE = "pb-section-title";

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
      className=""
    >
      <div className="pb-page-header flex justify-between items-center gap-4">
        <div>
          <h1 className="pb-title">{shiftName} Shift</h1>
          <p className="pb-subtitle">{subtitle}</p>
        </div>
        <Button
          label={`Import ${shiftName} Data (.xlsx)`}
          variant="secondary"
          size="md"
          onClick={onImport}
          className="pb-btn"
        >
          {`Import ${shiftName} Data (.xlsx)`}
        </Button>
      </div>

      <div className="space-y-5">
        <section>
          <h3 className={SECTION_TITLE}>
            Route Entry
          </h3>
          <div className="space-y-1.5">
            <label className={LABEL}>Route Designation</label>
            <input
              value={routeName}
              onChange={(e) => onRouteNameChange(e.target.value)}
              type="text"
              className="pb-input"
              placeholder={routePlaceholder}
            />
          </div>
        </section>

        <section
          className={`grid grid-cols-1 gap-4 ${hasGirls ? "md:grid-cols-2" : ""}`}
        >
          <div className="space-y-1.5">
            <label className={LABEL}>
              {hasGirls ? "Boys Capacity" : "Total Students"}
            </label>
            <input
              type="number"
              min="0"
              value={boysCount}
              onChange={(e) => onBoysCountChange(e.target.value)}
              className="pb-input"
              placeholder="0"
            />
          </div>
          {hasGirls && (
            <div className="space-y-1.5">
              <label className={LABEL}>Girls Capacity</label>
              <input
                type="number"
                min="0"
                value={girlsCount}
                onChange={(e) => onGirlsCountChange(e.target.value)}
                className="pb-input"
                placeholder="0"
              />
            </div>
          )}
        </section>

        <section>
          <label className={`${LABEL} mb-1.5`}>Stands (Press Enter to add)</label>
          <div className="pb-tokenbox flex flex-wrap items-center gap-1.5 min-h-11 p-1.5">
            {stands.map((stand, index) => (
              <motion.div
                key={`${stand.name}-${index}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.15, ease: "easeOut" }}
                className="pb-token flex items-center gap-2 pl-3 pr-1"
              >
                <span className="text-sm font-medium">{stand.name}</span>
                <span className="pb-counter">
                  {hasGirls ? `${stand.boys}B / ${stand.girls}G` : `${stand.boys} Pax`}
                </span>
                <Button
                  label="Remove stand"
                  variant="ghost"
                  size="md"
                  icon={<ImCross size={10} />}
                  isIconOnly
                  onClick={() => onRemoveStand(index)}
                  className="pb-btn pb-btn-icon pb-btn-danger"
                />
              </motion.div>
            ))}
            <input
              type="text"
              value={standInput}
              onChange={(e) => onStandInputChange(e.target.value)}
              onKeyDown={onStandInputKeyDown}
              className="flex-1 min-w-[180px] px-1.5 bg-transparent border-none outline-none text-sm"
              placeholder="Add stand..."
            />
          </div>
        </section>

        <div className="">
          <Button
            label={`Establish ${shiftName} Route`}
            variant="primary"
            size="md"
            onClick={onCreateRoute}
            className="pb-btn pb-btn-primary"
          >
            {`Establish ${shiftName} Route`}
          </Button>
        </div>

        <section className="pb-divider">
          <h3 className={SECTION_TITLE}>
            Route Registry
          </h3>

          <div className="pb-table-wrap">
            <table className="pb-table">
              <thead className="">
                <tr>
                  <th className="">Designation</th>
                  <th className="">Stands Coverage</th>
                  {hasGirls ? (
                    <>
                      <th className="text-center">B</th>
                      <th className="text-center">G</th>
                    </>
                  ) : (
                    <th className="text-center">Total Students</th>
                  )}
                  <th className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="">
                {routes.length > 0 ? (
                  routes.map((route, index) => (
                    <tr key={route.name ?? index} className="">
                      <td className="font-semibold">{route.name}</td>
                      <td className="">
                        <div className="flex flex-wrap gap-1">
                          {route.stands.map((s, si) => (
                            <span
                              key={si}
                              className="pb-counter"
                            >
                              {s.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="text-center">
                        {route.totalBoys}
                      </td>
                      {hasGirls && (
                        <td className="text-center">
                          {route.totalGirls}
                        </td>
                      )}
                      <td className="text-center">
                        <Button
                          label="Delete"
                          variant="ghost"
                          size="md"
                          icon={<HiOutlineTrash size={18} />}
                          isIconOnly
                          onClick={() => onDeleteRoute(index)}
                          className="pb-btn pb-btn-icon pb-btn-danger"
                        />
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={columnCount}
                      className="pb-muted !py-10 text-center"
                    >
                      No {shiftName} routes registered
                    </td>
                  </tr>
                )}
              </tbody>
              {routes.length > 0 && (
                <tfoot className="">
                  <tr>
                    <td className="">{shiftName} Summary</td>
                    <td className=""></td>
                    <td className="text-center">{sum("totalBoys")}</td>
                    {hasGirls && (
                      <td className="text-center">{sum("totalGirls")}</td>
                    )}
                    <td className=""></td>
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
