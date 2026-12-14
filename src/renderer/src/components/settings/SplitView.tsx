import type { ReactNode } from 'react'
import { Divider } from '@astryxdesign/core/Divider'
import { Layout, LayoutContent, LayoutPanel } from '@astryxdesign/core/Layout'
import { StackItem } from '@astryxdesign/core/Stack'
import { VStack } from '@astryxdesign/core/VStack'

/**
 * A fixed-width list beside its details, each scrolling on its own. Wide content
 * such as a zoomed waveform scrolls inside the details and never squeezes the list.
 */
export function SplitView({ label, header, list, children }: {
  label: string
  /** Title and actions above the list; stays put while the list scrolls. */
  header: ReactNode
  list: ReactNode
  children: ReactNode
}) {
  return (
    <Layout
      height="fill"
      start={
        <LayoutPanel width={280} hasDivider isScrollable={false} padding={0} label={label}>
          <VStack height="100%">
            <VStack gap={3} padding={3}>{header}</VStack>
            <Divider />
            <StackItem size="fill" isScrollable className="min-h-0">
              <VStack gap={3} padding={2}>{list}</VStack>
            </StackItem>
          </VStack>
        </LayoutPanel>
      }
      content={<LayoutContent isScrollable padding={6}>{children}</LayoutContent>}
    />
  )
}
