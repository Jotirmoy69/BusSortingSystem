import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Slash } from "lucide-react";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Text } from "@astryxdesign/core/Text";
import "../styles/primer.css";

/**
 * The navigation bar of every screen except the display board, after the TopBar
 * of raiyanruhan/schoolbusmanagement. Each page passes its own tools.
 * Without a title it is the home screen's bar.
 */
export default function AppNav({ title, tools }: { title?: string; tools?: ReactNode }) {
  const navigate = useNavigate();

  return (
    <HStack as="nav" gap={3} vAlign="center" justify="between" className="pb-appbar shrink-0 h-13 px-5">
      <HStack gap={3} vAlign="center">
        {title ? (
          <>
            <Button label="Home" variant="ghost" size="sm" icon={<ArrowLeft size={16} />} onClick={() => navigate("/")} />
            <Slash size={16} aria-hidden="true" className="opacity-40" />
            <Text color="secondary">{title}</Text>
          </>
        ) : (
          <>
            <img src="./bcpsc.png" className="w-7 h-7 object-contain" alt="BCPSC Logo" />
            <Text weight="semibold">Bus Management System</Text>
          </>
        )}
      </HStack>
      {tools && <HStack gap={2} vAlign="center">{tools}</HStack>}
    </HStack>
  );
}
