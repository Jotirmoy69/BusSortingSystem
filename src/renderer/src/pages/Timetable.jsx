import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { CalendarClock, Monitor, Settings } from "lucide-react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Layout, LayoutContent, LayoutPanel } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Spinner } from "@astryxdesign/core/Spinner";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { Token } from "@astryxdesign/core/Token";
import { VStack } from "@astryxdesign/core/VStack";
import AppNav from "../components/AppNav";
import RouteSheet from "../components/RouteSheet";
import ConfirmDeleteDialog from "../components/ConfirmDeleteDialog";
import Announcements from "../components/audio/Announcements";
import { dateKey, nowMinutes, readPlans, removePlan, writePlan } from "../components/timetable/plans";
import { useAppContext } from "../context/context";
import useNarrow from "../hooks/useNarrow";
import { DEFAULT_ROUND_TRIP, departures, planDay, shiftTrips, toMinutes, toTime } from "../utils/timetable";
import "../styles/primer.css";

const withoutId = ({ id: _id, stops: _stops, ...rest }) => rest;

/** Times a shift still needs before it can be put in the timetable. */
const MissingTimes = ({ shift, onSave }) => {
  const [leave, setLeave] = useState(shift.inboundDepartSchool || "");
  const [start, setStart] = useState(shift.schoolStartTime || "");
  const [home, setHome] = useState(shift.outboundDepartSchool || shift.schoolEndTime || "");
  const bad = (value) => value !== "" && toMinutes(value) === null;

  return (
    <VStack gap={2}>
      <Text weight="bold">{`${shift.name}: enter times as 07:45`}</Text>
      <TextInput label="Buses leave to collect" value={leave} onChange={setLeave} />
      <TextInput label="Classes start" value={start} onChange={setStart} />
      <TextInput label="Buses leave for home" value={home} onChange={setHome} />
      <Button
        label="Save times"
        size="sm"
        isDisabled={(!leave && !home) || bad(leave) || bad(start) || bad(home)}
        onClick={() =>
          onSave(shift, {
            inboundDepartSchool: leave ? leave.padStart(5, "0") : null,
            schoolStartTime: start ? start.padStart(5, "0") : null,
            outboundDepartSchool: home ? home.padStart(5, "0") : null,
          })
        }
      />
    </VStack>
  );
};

const Timetable = ({ onClassic }) => {
  const navigate = useNavigate();
  const narrow = useNarrow();
  const { shifts, routesByShift, loadShiftData, planDate, showDay } = useAppContext();
  const [buses, setBuses] = useState([]);
  const [routes, setRoutes] = useState([]);
  const day = planDate === dateKey(1) ? "tomorrow" : "today";
  const setDay = (target) => showDay(dateKey(target === "today" ? 0 : 1));
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [plans, setPlans] = useState(readPlans);
  const [picked, setPicked] = useState(null);
  const [planning, setPlanning] = useState(false);
  const [askTomorrow, setAskTomorrow] = useState(false);
  const [showRoutes, setShowRoutes] = useState(false);

  const load = useCallback(async () => {
    const [busList, routeList] = await Promise.all([window.api.bus.list(), window.api.route.list()]);
    setBuses(busList.data || []);
    setRoutes(routeList.data || []);
    await loadShiftData();
  }, [loadShiftData]);

  useEffect(() => {
    load().catch(() => toast.error("Failed to load buses, routes or shifts"));
  }, [load]);

  // left open past midnight: go back to today
  useEffect(() => {
    if (planDate !== dateKey() && planDate !== dateKey(1)) showDay(dateKey());
  }, [planDate, showDay]);

  const date = dateKey(day === "today" ? 0 : 1);
  const plan = plans[date];
  const now = day === "today" ? nowMinutes() : 0;
  const trips = departures(shifts);
  const next = trips.find((trip) => trip.at >= now);
  const chosen = trips.find((t) => `${t.key}-${t.direction}` === picked) || next || trips[0];
  const table = chosen && plan?.shifts[chosen.key];
  const active = buses.filter((bus) => bus.isActive);
  const busNumber = (id) => buses.find((bus) => String(bus.id ?? bus.number) === id)?.number ?? id;
  const busKey = (bus) => String(bus.id ?? bus.number);

  const run = async (target, changes = {}) => {
    const targetDate = dateKey(target === "today" ? 0 : 1);
    const previous = readPlans()[targetDate];
    setPlanning(true);
    await new Promise((done) => setTimeout(done, 50));
    try {
      const result = planDay({
        shifts,
        routesByShift,
        buses: active,
        minutes: Object.fromEntries(routes.map((route) => [route.name, route])),
        now: target === "today" ? nowMinutes() : 0,
        previous,
        broken: previous?.broken,
        secondTrips: previous?.secondTrips ?? true,
        ...changes,
      });
      setPlans(writePlan(targetDate, result));
      showDay(targetDate);
    } catch (err) {
      console.error("Timetable planning failed:", err);
      toast.error(`Planning failed: ${err.message || "Unknown error"}`);
    } finally {
      setPlanning(false);
    }
  };

  const reset = () => {
    setConfirmingReset(false);
    setPlans(removePlan(date));
    showDay(date);
    setPicked(null);
    toast.success(`Plan for ${day} cleared`);
  };

  const handlePlan = () => {
    if (day === "today" && trips.some((trip) => trip.at < nowMinutes())) return setAskTomorrow(true);
    run(day);
  };

  const saveTimes = async (shift, times) => {
    const { id, ...input } = shift;
    const result = await window.api.shift.update(id, { ...input, ...times });
    if (result?.error) return toast.error(result.error);
    await load();
  };

  const saveRoundTrip = async (route, minutes) => {
    const result = await window.api.route.update(route.id, {
      ...withoutId(route),
      inboundMinutes: minutes,
      outboundMinutes: minutes,
    });
    if (result?.error) return toast.error(result.error);
    await load();
  };

  const untimed = shifts.filter((shift) => !shiftTrips(shift).length);
  const untimedRoutes = routes.filter((route) => route.isActive && !route.inboundMinutes && !route.outboundMinutes);
  const backBy = chosen && trips.find((t) => t.key === chosen.key && t.direction === "in")?.deadline;
  // counted from the table itself, so edits made in Classic mode show here
  const students = (routesByShift[chosen?.key] || []).reduce((sum, r) => sum + r.totalBoys + (r.totalGirls ?? 0), 0);
  const seated = table ? table.assignments.reduce((sum, bus) => sum + bus.assigned, 0) : 0;
  const left = table ? Math.max(0, students - seated) : 0;

  const timeline = (
    <VStack gap={3}>
      <SegmentedControl label="Day" value={day} onChange={setDay}>
        <SegmentedControlItem value="today" label="Today" />
        <SegmentedControlItem value="tomorrow" label="Tomorrow" />
      </SegmentedControl>
      <List density="compact" hasDividers>
        {trips.map((trip) => {
          const id = `${trip.key}-${trip.direction}`;
          const done = trip.at < now;
          return (
            <ListItem
              key={id}
              label={`${toTime(trip.at)}  ${trip.name}`}
              description={trip.direction === "in" ? "To school" : "Home"}
              isSelected={chosen === trip || id === picked}
              endContent={<Token label={done ? "Left" : trip === next ? "Next" : "Later"} color={trip === next ? "green" : "default"} />}
              onClick={() => setPicked(id)}
            />
          );
        })}
      </List>
      {!trips.length && <Text type="supporting">No shift has times yet.</Text>}
    </VStack>
  );

  const view = planning ? (
    <VStack hAlign="center" justify="center" className="h-full">
      <Spinner size="lg" label="Planning the day..." />
    </VStack>
  ) : table ? (
    <VStack gap={4}>
      <VStack>
        <Heading level={2}>{`${chosen.name} ${chosen.direction === "in" ? "to school" : "home"}, ${toTime(chosen.at)}`}</Heading>
        <Text type="supporting">{`${table.assignments.length} bus trips, ${seated} students seated, ${left} without a seat`}</Text>
      </VStack>
      <Announcements tables={[{ key: chosen.key, shift: chosen.name, buses: table.assignments }]} />
      <RouteSheet assignedBuses={table.assignments} />
    </VStack>
  ) : (
    <VStack hAlign="center" justify="center" className="h-full">
      <EmptyState
        icon={<CalendarClock size={40} />}
        title={plan ? "Nothing planned for this departure" : `No plan for ${day} yet`}
        description="Press Plan timetable to assign every departure at once"
      />
    </VStack>
  );

  const problems = (
    <VStack gap={4}>
      <Heading level={3}>To check</Heading>
      {table?.error && <Banner status="error" title={table.error} />}
      {left > 0 && (
        <Banner status="error" title={`${left} students have no seat`}
          description={[
            plan.secondTrips && !table.assignments.some((bus) => bus.trip === 2) && backBy &&
              `No bus can make a second trip and be back by ${toTime(backBy)}. Raise the overload or move that time.`,
            (table.unassigned || []).map((u) => `${u.stand}${u.gender ? ` (${u.gender})` : ""} ${u.students}`).join(", "),
          ].filter(Boolean).join(" ")}
          endContent={!plan.secondTrips && <Button label="Allow second trips" size="sm" onClick={() => run(day, { secondTrips: true })} />}
        />
      )}
      {untimed.map((shift) => <MissingTimes key={shift.id} shift={shift} onSave={saveTimes} />)}
      {untimedRoutes.length > 0 && (
        <Banner status="warning" title={`${untimedRoutes.length} routes have no round-trip time`}
          description={`Taken as ${DEFAULT_ROUND_TRIP} minutes each.`}
          endContent={<Button label="Set times" size="sm" onClick={() => setShowRoutes(true)} />}
        />
      )}
      <Switch label="Second trips" value={plan?.secondTrips ?? true} isDisabled={!plan || planning}
        onChange={(secondTrips) => run(day, { secondTrips })} />
      <Selector label="A bus broke down" placeholder="Pick a bus" hasSearch value={null} isDisabled={!plan || planning}
        onChange={(id) => run(day, { broken: [...(plan.broken || []), id] })}
        options={active.filter((bus) => !plan?.broken?.includes(busKey(bus))).map((bus) => ({ value: busKey(bus), label: `Bus ${bus.number}` }))}
      />
      {(plan?.broken || []).map((id) => (
        <Banner key={id} status="info" title={`Bus ${busNumber(id)} is out for ${day}`}
          endContent={<Button label="It is fixed" size="sm" onClick={() => run(day, { broken: plan.broken.filter((b) => b !== id) })} />}
        />
      ))}
    </VStack>
  );

  return (
    <VStack className="pb h-screen" data-color-mode="light">
      <AppNav
        tools={<>
          <Button label={narrow ? "Plan" : "Plan timetable"} variant="primary" size="sm" isDisabled={planning || !trips.length} onClick={handlePlan} />
          <Button label="Reset" variant="ghost" size="sm" isDisabled={planning || !plan} onClick={() => setConfirmingReset(true)}
            tooltip="Clear the plan of the day shown" />
          <Button label="Display board" variant="secondary" size="sm" icon={<Monitor size={16} />} isIconOnly={narrow} tooltip="Display board"
            onClick={() => window.api.display.open({ buses: [], shift: "__timetable__" })} />
          <Button label="Classic mode" variant="ghost" size="sm" onClick={onClassic} />
          <Button label="Settings" variant="ghost" size="sm" icon={<Settings size={16} />} isIconOnly tooltip="Settings" onClick={() => navigate("/settings")} />
        </>}
      />
      <Layout
        height="fill"
        start={narrow ? undefined : <LayoutPanel width={260} hasDivider isScrollable padding={4} label="Departures">{timeline}</LayoutPanel>}
        content={
          <LayoutContent isScrollable padding={4}>
            {narrow ? <VStack gap={6}>{timeline}{view}{problems}</VStack> : view}
          </LayoutContent>
        }
        end={narrow ? undefined : <LayoutPanel width={300} hasDivider isScrollable padding={4} label="Problems">{problems}</LayoutPanel>}
      />

      <ConfirmDeleteDialog
        request={confirmingReset ? {
          title: `Reset the plan for ${day}?`,
          message: "This clears the tables of that day in both modes, and the broken-bus list. Shifts, routes, buses and saved assignments are kept.",
          confirmLabel: "Reset",
        } : null}
        onCancel={() => setConfirmingReset(false)}
        onConfirm={reset}
      />

      <Dialog isOpen={askTomorrow} onOpenChange={setAskTomorrow} width={440}>
        <VStack gap={4} padding={4}>
          <DialogHeader title="Buses have already left" onOpenChange={setAskTomorrow} />
          <Text>Some departures today have passed. Plan tomorrow instead, or redo only what is left of today?</Text>
          <HStack gap={2} justify="end">
            <Button label="Rest of today" variant="secondary" onClick={() => { setAskTomorrow(false); run("today"); }} />
            <Button label="Plan tomorrow" variant="primary" onClick={() => { setAskTomorrow(false); run("tomorrow"); }} />
          </HStack>
        </VStack>
      </Dialog>

      <Dialog isOpen={showRoutes} onOpenChange={setShowRoutes} width={420}>
        <VStack gap={3} padding={4}>
          <DialogHeader title="Round trip per route" onOpenChange={setShowRoutes} />
          {routes.filter((r) => r.isActive).map((route) => (
            <NumberInput key={route.id} label={route.name} units="minutes" min={0} max={300} isIntegerOnly
              value={route.inboundMinutes} onChange={(minutes) => saveRoundTrip(route, minutes)} />
          ))}
          <Button label="Done" variant="primary" onClick={() => setShowRoutes(false)} />
        </VStack>
      </Dialog>
    </VStack>
  );
};

export default Timetable;
