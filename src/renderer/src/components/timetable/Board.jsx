import { useEffect, useState } from "react";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { useAppContext } from "../../context/context";
import RouteSheet from "../RouteSheet";
import { departures, toTime } from "../../utils/timetable";
import { dateKey, nowMinutes, readPlans } from "./plans";

/** The display board in Timetable mode: always shows the next departure of today. */
export default function Board() {
  const { shifts, loadShiftData } = useAppContext();
  const [, setTick] = useState(0);

  useEffect(() => {
    loadShiftData();
    const timer = setInterval(() => setTick((n) => n + 1), 20000);
    return () => clearInterval(timer);
  }, [loadShiftData]);

  const plan = readPlans()[dateKey()];
  // a departure stays up for five minutes after its time
  const next = departures(shifts).find((trip) => trip.at + 5 >= nowMinutes() && plan?.shifts[trip.key]);

  return (
    <VStack gap={4} padding={4}>
      {next ? (
        <>
          <Heading level={1}>{`${next.name} ${next.direction === "in" ? "to school" : "home"}, ${toTime(next.at)}`}</Heading>
          <RouteSheet assignedBuses={plan.shifts[next.key].assignments} standClass="text-xl" busClass="text-2xl" />
          <Text type="supporting">This Application is Developed By hylith.com</Text>
        </>
      ) : (
        <Heading level={2}>No more buses planned for today</Heading>
      )}
    </VStack>
  );
}
