import { useState } from 'react'
import { toast } from 'sonner'
import { Download, FolderDown, Upload } from 'lucide-react'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import { call, Confirm, plural, type Confirmation } from './shared'

export default function DataBackup() {
  const [confirm, setConfirm] = useState<Confirmation | null>(null)

  const exportAll = async () => {
    const result = await call(window.api.data.exportAll({ ...localStorage }))
    if (result && !result.canceled) toast.success(`Saved ${result.path}`)
  }

  const exportAudio = async () => {
    const result = await call(window.api.audio.exportFolder())
    if (result && !result.canceled) toast.success(`Saved ${plural(result.clips!, 'clip')} to ${result.path}`)
  }

  const restore = async () => {
    const result = await call(window.api.data.restoreAll())
    if (!result?.storage) return
    localStorage.clear()
    for (const [key, value] of Object.entries(result.storage)) localStorage.setItem(key, value)
    // Everything on screen came from the old data.
    window.location.reload()
  }

  return (
    <Card width="100%">
      <VStack gap={3}>
        <VStack gap={1}>
          <Heading level={3}>Backup and move</Heading>
          <Text type="supporting" color="secondary">
            One file with buses, routes, shifts, counts, recordings, stop marks and saved assignments. Restore it on
            this computer or another.
          </Text>
        </VStack>
        <HStack gap={2} wrap="wrap">
          <Button label="Export all data" variant="primary" icon={<Download size={14} />} clickAction={exportAll} />
          <Button label="Export audio folder" icon={<FolderDown size={14} />} clickAction={exportAudio} />
          <Button
            label="Restore from backup"
            icon={<Upload size={14} />}
            onClick={() => setConfirm({
              title: 'Restore from backup?',
              description: 'Everything in this app is replaced by what the backup file holds. Export first if you want to keep the current data.',
              actionLabel: 'Choose file',
              run: restore,
            })}
          />
        </HStack>
      </VStack>
      <Confirm request={confirm} onClose={() => setConfirm(null)} />
    </Card>
  )
}
