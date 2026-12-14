import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { toast } from 'sonner'
import WaveSurfer from 'wavesurfer.js'
import RecordPlugin from 'wavesurfer.js/plugins/record'
import { Check, Mic, Pause, Pencil, Play, RotateCcw, Square, Upload } from 'lucide-react'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { HStack } from '@astryxdesign/core/HStack'
import { List, ListItem } from '@astryxdesign/core/List'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import type { AudioClip, AudioClipType } from '../../../../shared/types'
import { call } from '../settings/shared'
import { decodeToAudioBuffer, isFullRange, renderTrimmedRange, themeColor } from './audioTrim'
import TrimWaveform, { type TrimWaveformHandle } from './TrimWaveform'

interface Props {
  type: AudioClipType
  /** Route id, bus number or gender. Null for the greeting. */
  refId: string | null
  existingClip: AudioClip | null
  onSaved: (clip: AudioClip) => void
  /** Stop names in order, shown as a reading guide for a route clip. */
  stopNames?: string[]
}

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`

function StopGuide({ title, names }: { title: string; names?: string[] }) {
  if (!names?.length) return null
  return (
    <Banner status="info" title={title} collapsible={false}>
      <List listStyle="decimal" density="compact">
        {names.map((name) => <ListItem key={name} label={name} />)}
      </List>
    </Banner>
  )
}

export default function AudioRecorder({ type, refId, existingClip, onSaved, stopNames }: Props) {
  const [mode, setMode] = useState<'idle' | 'recording' | 'pending'>('idle')
  const [pending, setPending] = useState<Blob | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [paused, setPaused] = useState(false)
  const [saving, setSaving] = useState(false)
  const [playing, setPlaying] = useState(false)

  const waveRef = useRef<HTMLElement>(null)
  const recordRef = useRef<RecordPlugin | null>(null)
  const trimRef = useRef<TrimWaveformHandle>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const playerRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => () => playerRef.current?.pause(), [])

  useEffect(() => {
    const container = waveRef.current
    if (mode !== 'recording' || !container) return
    const ws = WaveSurfer.create({
      container,
      height: 64,
      waveColor: themeColor(container, '--color-text-secondary'),
      progressColor: themeColor(container, '--color-accent'),
    })
    const record = ws.registerPlugin(RecordPlugin.create({ scrollingWaveform: true, renderRecordedAudio: false }))
    recordRef.current = record
    setElapsed(0)
    setPaused(false)
    let discarded = false
    record.on('record-progress', setElapsed)
    record.on('record-end', (blob) => {
      if (discarded) return
      setPending(blob)
      setMode('pending')
    })
    record.startRecording().catch(() => {
      toast.error('Microphone access denied or unavailable')
      setMode('idle')
    })
    return () => {
      discarded = true
      ws.destroy()
      recordRef.current = null
    }
  }, [mode])

  const togglePause = () => {
    const record = recordRef.current
    if (!record) return
    if (record.isPaused()) record.resumeRecording()
    else record.pauseRecording()
    setPaused(!paused)
  }

  const edit = (blob: Blob) => {
    playerRef.current?.pause()
    setPending(blob)
    setMode('pending')
  }

  const onFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) edit(file)
  }

  const editExisting = async () => {
    try {
      edit(await (await fetch(existingClip!.url)).blob())
    } catch {
      toast.error('Could not load clip for editing')
    }
  }

  const discard = () => {
    setPending(null)
    setMode('idle')
  }

  const save = async () => {
    if (!pending || !trimRef.current) return
    setSaving(true)
    try {
      const { start, end } = trimRef.current.getRange()
      if (end <= start) throw new Error('the clip has not finished loading')
      let output = pending
      // An untouched webm is stored as it is; anything else is re-recorded as webm.
      if (!(isFullRange(start, end, trimRef.current.duration()) && pending.type.startsWith('audio/webm'))) {
        output = await renderTrimmedRange(await decodeToAudioBuffer(pending), start, end)
      }
      const result = await call(
        window.api.audio.saveClip({
          type,
          refId,
          buffer: await output.arrayBuffer(),
          durationMs: Math.round((end - start) * 1000),
        }),
        'Clip saved',
      )
      if (result?.data) {
        discard()
        onSaved(result.data)
      }
    } catch (error) {
      toast.error(`Failed to process audio: ${(error as Error).message}`)
    } finally {
      setSaving(false)
    }
  }

  const togglePlay = () => {
    if (playing) return playerRef.current?.pause()
    const player = new Audio(existingClip!.url)
    player.onplay = () => setPlaying(true)
    player.onpause = () => setPlaying(false)
    playerRef.current = player
    player.play().catch(() => toast.error('Could not play this clip'))
  }

  if (mode === 'pending' && pending) {
    return (
      <VStack gap={3}>
        <TrimWaveform ref={trimRef} source={pending} />
        <HStack gap={2}>
          <Button label="Discard" size="sm" variant="destructive" icon={<RotateCcw size={14} />} isDisabled={saving} onClick={discard} />
          <Button label="Save" size="sm" variant="primary" icon={<Check size={14} />} isLoading={saving} onClick={save} />
        </HStack>
      </VStack>
    )
  }

  if (mode === 'recording') {
    return (
      <VStack gap={2}>
        <HStack gap={2} align="center">
          <Text weight="semibold">{paused ? 'Paused' : 'Recording...'} {seconds(elapsed)}</Text>
          <Button label={paused ? 'Resume' : 'Pause'} size="sm" icon={paused ? <Play size={14} /> : <Pause size={14} />} onClick={togglePause} />
          <Button label="Stop" size="sm" variant="destructive" icon={<Square size={14} />} onClick={() => recordRef.current?.stopRecording()} />
        </HStack>
        <StopGuide title="Read these stops in order:" names={stopNames} />
        <Card variant="muted" padding={2}>
          <VStack ref={waveRef} />
        </Card>
      </VStack>
    )
  }

  return (
    <VStack gap={3}>
      <input ref={fileRef} type="file" accept="audio/*" hidden onChange={onFile} />
      {!existingClip && <StopGuide title="You'll read these stops in order:" names={stopNames} />}
      <HStack gap={2} align="center" wrap="wrap">
        {existingClip ? (
          <>
            <Button label={playing ? 'Pause' : 'Play'} size="sm" icon={playing ? <Pause size={14} /> : <Play size={14} />} onClick={togglePlay} />
            <Text type="supporting" color="secondary">{seconds(existingClip.durationMs)}</Text>
            <Button label="Re-record" size="sm" icon={<Mic size={14} />} onClick={() => setMode('recording')} />
            <Button label="Upload New" size="sm" icon={<Upload size={14} />} onClick={() => fileRef.current?.click()} />
            <Button label="Trim" size="sm" icon={<Pencil size={14} />} clickAction={editExisting} />
          </>
        ) : (
          <>
            <Button label="Record" size="sm" variant="primary" icon={<Mic size={14} />} onClick={() => setMode('recording')} />
            <Button label="Upload File" size="sm" icon={<Upload size={14} />} onClick={() => fileRef.current?.click()} />
          </>
        )}
      </HStack>
    </VStack>
  )
}
