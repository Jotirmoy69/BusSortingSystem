import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Volume2 } from 'lucide-react'
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu'
import { HStack } from '@astryxdesign/core/HStack'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import type { AnnouncedBus, Announcements as Data } from '../../../../shared/types'
import { call } from '../settings/shared'
import AnnouncementPlayer from './AnnouncementPlayer'

const COUNT_KEY = 'bus-assignment-read-count'

export interface AnnouncedTable {
  key: string
  shift: string
  buses: AnnouncedBus[]
}

/** The "Play announcements" menu and the player for the table picked from it. */
export default function Announcements({ tables }: { tables: AnnouncedTable[] }) {
  const [picked, setPicked] = useState<string | null>(null)
  const [data, setData] = useState<Data | null>(null)
  const [readCount, setReadCount] = useState(() => Number(localStorage.getItem(COUNT_KEY)) || 0)

  const playable = tables.filter((table) => table.buses.length > 0)
  const table = playable.find((t) => t.key === picked)
  // The tables are rebuilt on every render, so compare what they hold.
  const signature = table ? JSON.stringify(table.buses) : ''

  useEffect(() => {
    setData(null)
    if (!signature) return
    let stale = false
    call(window.api.audio.announcements(JSON.parse(signature))).then((result) => {
      if (stale || !result?.data) return
      setData(result.data)
      if (!result.data.groups.length) toast.error('There are no stands to announce.')
    })
    return () => {
      stale = true
    }
  }, [signature])

  const onPass = () =>
    setReadCount((count) => {
      localStorage.setItem(COUNT_KEY, String(count + 1))
      return count + 1
    })

  if (!playable.length) return null

  return (
    <VStack gap={2}>
      <HStack>
        <DropdownMenu
          button={{ label: table ? `Play ${table.shift}` : 'Play announcements', icon: <Volume2 size={14} />, size: 'sm' }}
          items={playable.map((t) => ({ label: `Play ${t.shift}`, onClick: () => setPicked(t.key) }))}
        />
      </HStack>
      {table && data && (
        <AnnouncementPlayer key={`${table.key}:${signature}`} announcements={data} label={`Play ${table.shift}`} onPass={onPass} />
      )}
      <Text type="supporting" color="secondary">Tables read: {readCount}</Text>
    </VStack>
  )
}
