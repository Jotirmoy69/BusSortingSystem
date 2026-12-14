import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Bus, CircleCheck, TriangleAlert, Users, Zap } from "lucide-react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { LayoutContent, LayoutPanel } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import ConfirmDeleteDialog from "../components/ConfirmDeleteDialog";
import PlannerFrame from "../components/planner/PlannerFrame";
import RouteSheet from "../components/RouteSheet";
import SavedAssignments from "../components/SavedAssignments";
import { useAppContext } from "../context/context";
import usePresets from "../hooks/usePresets";
import { computeAssignmentSummary } from "../utils/assignmentUtils";
import { runSort, getExcludedBusIds } from "../utils/sortEngine";

const Stat = ({ icon, value, label }) => (
  <HStack gap={1} vAlign="center">
    {icon}
    <Text weight="bold">{value}</Text>
    <Text type="supporting">{label}</Text>
  </HStack>
);

const Automation = () => {
  const [selectedKey, setSelectedKey] = useState("");
  // A generated plan, kept here until it is approved.
  const [plan, setPlan] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [confirming, setConfirming] = useState(null);
  const { presets } = usePresets();
  const { activeBuses, setActiveBuses, shifts, routesByShift, loadShiftData, assignments, setShiftAssignments } =
    useAppContext();

  const shift = shifts.find((s) => String(s.id) === selectedKey) || shifts[0];
  const key = shift ? String(shift.id) : "";
  const overload = shift?.defaultOverload ?? 0;
  const current = assignments[key] || [];

  useEffect(() => {
    (async () => {
      const res = await window.api.bus.list();
      setActiveBuses((res.data || []).filter((bus) => bus.isActive === true));
      await loadShiftData();
    })().catch((err) => {
      console.error("Error fetching assignment data:", err);
      toast.error("Failed to load buses or routes");
    });
  }, [loadShiftData, setActiveBuses]);

  // Buses held back by saved assignments of other shifts with "Reserve buses" on.
  const reserved = getExcludedBusIds(
    presets.filter((p) => p.reserve && !p.shift.split("+").includes(key)).map((p) => p.assignments)
  );

  const selectShift = (value) => {
    setSelectedKey(value);
    setPlan(null);
  };

  const handleGenerate = async () => {
    const routes = routesByShift[key] || [];
    if (!activeBuses?.length) return toast.error("No active buses loaded. Check Settings or reload the app.");
    if (!routes.length) return toast.error(`No ${shift.name} shift route data loaded. Set student counts in Settings.`);

    setGenerating(true);
    setPlan(null);
    // let the spinner paint before the sorter takes the thread
    await new Promise((done) => setTimeout(done, 50));
    try {
      const result = runSort({
        buses: activeBuses,
        routes,
        genderMode: shift.genderMode,
        overload,
        excludeBusIds: reserved,
      });
      if (result.error && !result.assignments.length) toast.error(result.error);
      else setPlan(result);
    } catch (err) {
      console.error("Assignment failed:", err);
      toast.error(`Assignment failed: ${err.message || "Unknown error"}`);
    } finally {
      setGenerating(false);
    }
  };

  const handleApprove = () => {
    setShiftAssignments(key, plan.assignments);
    toast.success(`${shift.name} shift saved: ${plan.stats.totalBuses} buses, ${plan.stats.totalAssigned} students`);
    setPlan(null);
  };

  const handleConfirmed = () => {
    if (confirming === "clear") setShiftAssignments(key, []);
    else setPlan(null);
    setConfirming(null);
  };

  const summary = plan && computeAssignmentSummary(plan.assignments, overload);
  const overSeats = plan ? plan.assignments.filter((b) => b.assigned > b.capacity).length : 0;
  const left = plan ? plan.stats.totalStudents - plan.stats.totalAssigned : 0;

  return (
    <PlannerFrame
      action={
        current.length > 0 && (
          <Button label="Clear shift plan" variant="destructive" size="sm" onClick={() => setConfirming("clear")} />
        )
      }
      start={
        <LayoutPanel width={288} hasDivider isScrollable padding={4} label="Setup">
          <VStack gap={5}>
            <VStack gap={2}>
              <Text weight="bold">Shift</Text>
              <List density="compact">
                {shifts.map((s) => (
                  <ListItem key={s.id} label={s.name} isSelected={key === String(s.id)} onClick={() => selectShift(String(s.id))} />
                ))}
              </List>
              {!shifts.length && <Text type="supporting">No active shifts</Text>}
            </VStack>
            <Banner
              status="info"
              title="From shift settings"
              description={`Gender separation and overload (+${overload}) come from Settings, Shifts.${
                reserved.length ? ` ${new Set(reserved).size} buses are reserved by saved assignments.` : ""
              }`}
            />
            <Button
              label={generating ? "Generating..." : "Generate Plan"}
              variant="primary"
              isDisabled={!shift || generating}
              onClick={handleGenerate}
            />
          </VStack>
        </LayoutPanel>
      }
      content={
        <LayoutContent isScrollable padding={4}>
          {generating ? (
            <VStack hAlign="center" justify="center" className="h-full">
              <Spinner size="lg" label="Generating plan..." />
            </VStack>
          ) : plan ? (
            <VStack gap={4}>
              <HStack gap={6} wrap="wrap">
                <Stat icon={<Bus size={16} />} value={summary.totalBuses} label="buses" />
                <Stat icon={<Users size={16} />} value={summary.totalAssigned} label="assigned" />
                {left > 0 && <Stat icon={<TriangleAlert size={16} />} value={left} label="unassigned" />}
                {overSeats > 0 && <Stat icon={<TriangleAlert size={16} />} value={overSeats} label="over seats" />}
              </HStack>
              <RouteSheet assignedBuses={plan.assignments} />
              {plan.unassigned.length > 0 && (
                <VStack gap={2}>
                  <Heading level={4}>Unassigned stops ({plan.unassigned.length})</Heading>
                  {plan.unassigned.map((item) => (
                    <Banner
                      key={`${item.route}-${item.stand}-${item.gender}`}
                      status="error"
                      title={`${item.stand}${item.gender ? ` (${item.gender})` : ""}: ${item.students} students`}
                      description={`${item.route}. ${item.reason}`}
                    />
                  ))}
                </VStack>
              )}
            </VStack>
          ) : current.length > 0 ? (
            <VStack gap={4}>
              <Heading level={3}>Current shift buses</Heading>
              <RouteSheet assignedBuses={current} />
            </VStack>
          ) : (
            <VStack hAlign="center" justify="center" className="h-full">
              <EmptyState icon={<Zap size={40} />} title="Configure and generate a plan" description="Select a shift, then click Generate Plan" />
            </VStack>
          )}
        </LayoutContent>
      }
      end={
        <LayoutPanel width={320} hasDivider isScrollable padding={4} label="Plan actions">
          <VStack gap={4}>
            <Heading level={3}>Plan actions</Heading>
            {plan ? (
              <VStack gap={2}>
                <Button label="Approve & Save" variant="primary" icon={<CircleCheck size={16} />} onClick={handleApprove} />
                <Button label="Discard Plan" variant="secondary" onClick={() => setConfirming("discard")} />
                {plan.error && <Banner status="error" title="Not everyone has a bus" description={plan.error} />}
                {!plan.error && <Banner status="success" title="Every student has a bus" />}
              </VStack>
            ) : (
              <Text type="supporting">Generate a plan to see actions</Text>
            )}
            {key && (
              <SavedAssignments
                shift={key}
                showReserve
                reservedBusCount={new Set(reserved).size}
                onLoaded={(loaded) => {
                  // Merged days have no entry here; they show on Home and in Manual.
                  if (shifts.some((s) => String(s.id) === loaded)) selectShift(loaded);
                }}
              />
            )}
          </VStack>
          <ConfirmDeleteDialog
            request={
              confirming && {
                title: confirming === "clear" ? `Clear ${shift?.name} assignments?` : "Discard plan?",
                message:
                  confirming === "clear"
                    ? "Removes every bus assigned for this shift. Saved assignments are not deleted."
                    : "Nothing from this plan will be saved.",
                confirmLabel: confirming === "clear" ? "Clear" : "Discard",
              }
            }
            onCancel={() => setConfirming(null)}
            onConfirm={handleConfirmed}
          />
        </LayoutPanel>
      }
    />
  );
};

export default Automation;
