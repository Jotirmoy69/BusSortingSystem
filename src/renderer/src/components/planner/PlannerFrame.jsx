import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Layout, LayoutContent, LayoutHeader } from "@astryxdesign/core/Layout";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { VStack } from "@astryxdesign/core/VStack";
import AppNav from "../AppNav";
import useNarrow from "../../hooks/useNarrow";
import "../../styles/primer.css";

/**
 * The planner screen: the app bar, Manual | Automatic tabs and three panels
 * (setup, work, results). Layout follows raiyanruhan/schoolbusmanagement.
 */
export default function PlannerFrame({ action, start, content, end }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const narrow = useNarrow();

  useEffect(() => {
    const handleEsc = (event) => {
      if (event.key === "Escape") navigate("/");
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [navigate]);

  return (
    <VStack className="pb h-screen" data-color-mode="light">
      <Layout
        height="fill"
        header={
          <LayoutHeader hasDivider padding={0}>
            <VStack>
              <AppNav
                title="Planner"
                tools={
                  <>
                    {action}
                    <Button label="Settings" variant="ghost" size="sm" onClick={() => navigate("/settings")} />
                  </>
                }
              />
              <HStack className="px-4">
                <TabList value={pathname} onChange={(path) => navigate(path)}>
                  <Tab value="/manual" label="Manual" />
                  <Tab value="/automation" label="Automatic" />
                </TabList>
              </HStack>
            </VStack>
          </LayoutHeader>
        }
        start={narrow ? undefined : start}
        content={
          narrow ? (
            <LayoutContent isScrollable padding={0}>
              <VStack>
                {start}
                {content}
                {end}
              </VStack>
            </LayoutContent>
          ) : (
            content
          )
        }
        end={narrow ? undefined : end}
      />
    </VStack>
  );
}
