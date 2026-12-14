import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import WaveSurfer from 'wavesurfer.js'
import RegionsPlugin, { type Region } from 'wavesurfer.js/plugins/regions'
import HoverPlugin from 'wavesurfer.js/plugins/hover'
import TimelinePlugin from 'wavesurfer.js/plugins/timeline'
import ZoomPlugin from 'wavesurfer.js/plugins/zoom'
import { MapPin, Pause, Play, Save, Trash2 } from 'lucide-react'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { HStack } from '@astryxdesign/core/HStack'
import { DropdownMenu } from '@astryxdesign/core/DropdownMenu'
import { List, ListItem } from '@astryxdesign/core/List'
import { Spinner } from '@astryxdesign/core/Spinner'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import { call, plural } from '../settings/shared'
import { themeColor } from './audioTrim'

export interface StopMark {
  id: number
  name: string
}

/** Marks where each stop is spoken in a route's clip. `stops` are in route order. */
export default function RouteStopEditor({ routeId, clipUrl, stops }: {
  routeId: number
  clipUrl: string
  stops: StopMark[]
}) {
  const containerRef = useRef<HTMLElement>(null)
  const wsRef = useRef<WaveSurfer | null>(null)
  const regionsByStop = useRef(new Map<number, Region>())
  const stopsRef = useRef(stops)
  stopsRef.current = stops

  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [marked, setMarked] = useState<Set<number>>(new Set())
  const [saving, setSaving] = useState(false)

  const refresh = () => setMarked(new Set(regionsByStop.current.keys()))
  const label = (region: Region, stopId: number) =>
    region.setOptions({ content: stopsRef.current.find((stop) => stop.id === stopId)?.name ?? '' })

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    setReady(false)
    regionsByStop.current.clear()
    refresh()

    const regions = RegionsPlugin.create()
    const ws = WaveSurfer.create({
      container,
      url: clipUrl,
      height: 88,
      waveColor: themeColor(container, '--color-text-secondary'),
      progressColor: themeColor(container, '--color-accent'),
      cursorColor: themeColor(container, '--color-text-primary'),
      plugins: [regions, HoverPlugin.create(), TimelinePlugin.create({ height: 16 }), ZoomPlugin.create({ scale: 0.5, maxZoom: 400 })],
    })
    wsRef.current = ws
    let destroyed = false
    let stopDragging = () => {}
    ws.on('play', () => setPlaying(true))
    ws.on('pause', () => setPlaying(false))
    ws.on('finish', () => setPlaying(false))

    ws.on('ready', async () => {
      const result = await window.api.audio.stopTimestamps(routeId)
      if (destroyed) return
      if (result.error) {
        toast.error(result.error)
        return
      }
      for (const mark of result.data) {
        const stop = stopsRef.current.find((s) => s.id === mark.stopId)
        if (!stop) continue
        const region = regions.addRegion({ start: mark.startMs / 1000, end: mark.endMs / 1000, content: stop.name })
        regionsByStop.current.set(stop.id, region)
      }
      refresh()

      // Listened to only now, so the saved marks above are not treated as new ones.
      // Each drag marks the next unmarked stop in route order.
      regions.on('region-created', (region) => {
        const next = stopsRef.current.find((stop) => !regionsByStop.current.has(stop.id))
        if (!next) {
          region.remove()
          toast.error('All stops are already marked. Clear one first to mark it again.')
          return
        }
        regionsByStop.current.set(next.id, region)
        label(region, next.id)
        refresh()
      })
      stopDragging = regions.enableDragSelection({})
      setReady(true)
    })

    return () => {
      destroyed = true
      stopDragging()
      ws.destroy()
      wsRef.current = null
    }
  }, [clipUrl, routeId])

  const clear = (stopId: number) => {
    regionsByStop.current.get(stopId)?.remove()
    regionsByStop.current.delete(stopId)
    refresh()
  }

  /** Moves a mark to another stop, swapping when that stop already has one. */
  const reassign = (from: number, to: number) => {
    const region = regionsByStop.current.get(from)
    if (!region || from === to) return
    const other = regionsByStop.current.get(to)
    regionsByStop.current.delete(from)
    regionsByStop.current.set(to, region)
    label(region, to)
    if (other) {
      regionsByStop.current.set(from, other)
      label(other, from)
    }
    refresh()
  }

  const save = async () => {
    setSaving(true)
    const list = [...regionsByStop.current].map(([stopId, region]) => ({
      stopId,
      startMs: Math.round(region.start * 1000),
      endMs: Math.round(region.end * 1000),
    }))
    await call(window.api.audio.saveStopTimestamps(routeId, list), `Saved ${plural(list.length, 'stop mark')}`)
    setSaving(false)
  }

  const next = stops.find((stop) => !marked.has(stop.id))

  return (
    <VStack gap={3}>
      <HStack gap={2} align="center" wrap="wrap">
        <Button
          label={playing ? 'Pause' : 'Play full clip'}
          size="sm"
          icon={playing ? <Pause size={14} /> : <Play size={14} />}
          isDisabled={!ready}
          onClick={() => void wsRef.current?.playPause()}
        />
        {!ready && <Spinner size="sm" />}
        <Text type="supporting" color="secondary">Drag on the waveform to mark stops. Scroll to zoom.</Text>
        <Button
          label={`Save Timestamps (${marked.size}/${stops.length})`}
          size="sm"
          variant="primary"
          icon={<Save size={14} />}
          isLoading={saving}
          isDisabled={!ready || marked.size === 0}
          onClick={save}
        />
      </HStack>

      <Card variant="muted" padding={2}>
        <VStack ref={containerRef} />
      </Card>

      {next && <Text type="supporting" weight="semibold">Next drag will mark: {next.name}</Text>}

      <List hasDividers density="compact">
        {stops.map((stop) => (
          <ListItem
            key={stop.id}
            label={stop.name}
            isSelected={stop.id === next?.id}
            startContent={<MapPin size={14} />}
            endContent={marked.has(stop.id) ? (
              <HStack gap={2} align="center">
                <Button label="Play" size="sm" variant="ghost" icon={<Play size={12} />} onClick={() => void regionsByStop.current.get(stop.id)?.play(true)} />
                <DropdownMenu
                  button={{ label: 'Reassign', size: 'sm', variant: 'ghost' }}
                  items={stops.filter((s) => s.id !== stop.id).map((s) => ({ label: s.name, onClick: () => reassign(stop.id, s.id) }))}
                />
                <Button label="Clear" size="sm" variant="destructive" icon={<Trash2 size={12} />} onClick={() => clear(stop.id)} />
              </HStack>
            ) : (
              <Text type="supporting" color="secondary">{stop.id === next?.id ? 'Up next' : 'Not marked'}</Text>
            )}
          />
        ))}
      </List>

      {stops.length > 0 && !next && (
        <Text type="supporting">All stops marked. This route can be split for any bus assignment.</Text>
      )}
    </VStack>
  )
}
