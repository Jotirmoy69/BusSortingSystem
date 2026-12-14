import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react'
import WaveSurfer from 'wavesurfer.js'
import RegionsPlugin, { type Region } from 'wavesurfer.js/plugins/regions'
import HoverPlugin from 'wavesurfer.js/plugins/hover'
import TimelinePlugin from 'wavesurfer.js/plugins/timeline'
import { Maximize2, Pause, Play } from 'lucide-react'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { HStack } from '@astryxdesign/core/HStack'
import { Spinner } from '@astryxdesign/core/Spinner'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import { themeColor } from './audioTrim'

export interface TrimWaveformHandle {
  getRange: () => { start: number; end: number }
  duration: () => number
}

const seconds = (value: number) => `${Number.isFinite(value) ? value.toFixed(1) : '0.0'}s`

/** A waveform with one draggable region, to review or re-trim a clip before saving. */
export default function TrimWaveform({ source, ref }: { source: Blob; ref: Ref<TrimWaveformHandle> }) {
  const containerRef = useRef<HTMLElement>(null)
  const wsRef = useRef<WaveSurfer | null>(null)
  const regionRef = useRef<Region | null>(null)
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [range, setRange] = useState({ start: 0, end: 0 })
  const [duration, setDuration] = useState(0)

  useImperativeHandle(ref, () => ({ getRange: () => range, duration: () => duration }))

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    setReady(false)

    const regions = RegionsPlugin.create()
    const ws = WaveSurfer.create({
      container,
      height: 64,
      waveColor: themeColor(container, '--color-text-secondary'),
      progressColor: themeColor(container, '--color-accent'),
      cursorColor: themeColor(container, '--color-text-primary'),
      plugins: [regions, HoverPlugin.create(), TimelinePlugin.create({ height: 16 })],
    })
    wsRef.current = ws
    void ws.loadBlob(source)

    ws.on('play', () => setPlaying(true))
    ws.on('pause', () => setPlaying(false))
    ws.on('finish', () => setPlaying(false))
    ws.on('ready', () => {
      const end = ws.getDuration()
      setDuration(end)
      setRange({ start: 0, end })
      regionRef.current = regions.addRegion({ start: 0, end, drag: true, resize: true })
      setReady(true)
    })
    regions.on('region-updated', (region) => setRange({ start: region.start, end: region.end }))

    return () => {
      ws.destroy()
      wsRef.current = null
      regionRef.current = null
    }
  }, [source])

  const reset = () => {
    regionRef.current?.setOptions({ start: 0, end: duration })
    setRange({ start: 0, end: duration })
  }
  const trimmed = duration > 0 && (range.start > 0.05 || range.end < duration - 0.05)

  return (
    <VStack gap={2}>
      <Card variant="muted" padding={2}>
        <VStack ref={containerRef} />
        {!ready && <Spinner size="sm" />}
      </Card>
      <HStack gap={2} align="center" wrap="wrap">
        <Button
          label={playing ? 'Pause' : 'Preview'}
          size="sm"
          icon={playing ? <Pause size={14} /> : <Play size={14} />}
          isDisabled={!ready}
          onClick={() => (playing ? wsRef.current?.pause() : void regionRef.current?.play(true))}
        />
        <Text type="supporting" color="secondary">
          {seconds(Math.max(0, range.end - range.start))} selected{duration > 0 && ` of ${seconds(duration)}`}. Drag the
          edges to trim.
        </Text>
        {trimmed && <Button label="Use full clip" size="sm" variant="ghost" icon={<Maximize2 size={14} />} onClick={reset} />}
      </HStack>
    </VStack>
  )
}
