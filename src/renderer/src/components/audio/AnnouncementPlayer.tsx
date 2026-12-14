import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Howl } from 'howler'
import { Pause, Play, Square } from 'lucide-react'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { HStack } from '@astryxdesign/core/HStack'
import { ProgressBar } from '@astryxdesign/core/ProgressBar'
import { StackItem } from '@astryxdesign/core/Stack'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import type { Announcements } from '../../../../shared/types'

interface Step {
  label: string
  url: string
  segment?: { startMs: number; endMs: number }
}

const SPEEDS = [1, 1.25, 1.5, 1.75, 2]

function buildSteps({ groups }: Announcements): Step[] {
  const steps: Step[] = []
  const greeting = groups.find((group) => group.greetingClipUrl)?.greetingClipUrl
  if (greeting) steps.push({ label: 'Greeting', url: greeting })
  for (const group of groups) {
    if (group.routeClipUrl) {
      for (const segment of group.routeSegments) {
        steps.push({ label: group.stopNames.join(', '), url: group.routeClipUrl, segment })
      }
    }
    for (const entry of group.entries) {
      if (entry.busClipUrl) steps.push({ label: `Bus ${entry.busNumber}`, url: entry.busClipUrl })
      if (entry.genderClipUrl) steps.push({ label: entry.gender, url: entry.genderClipUrl })
    }
  }
  return steps
}

/** What still has to be recorded before this announcement can play. */
function missing({ groups, unmatched }: Announcements): string[] {
  const list = new Set<string>()
  for (const group of groups) {
    if (!group.greetingClipUrl) list.add('greeting')
    if (!group.routeClipUrl) list.add(`route ${group.routeName}`)
    else if (!group.routeSegments.length) list.add(`stop marks for ${group.routeName}`)
    for (const entry of group.entries) {
      if (!entry.busClipUrl) list.add(`bus ${entry.busNumber}`)
      if (!entry.genderClipUrl) list.add(`${entry.gender.toLowerCase()} label`)
    }
  }
  for (const name of unmatched) list.add(`a route stop named ${name}`)
  return [...list]
}

/** Plays one table's announcement on a loop. Give it a new `key` when the table changes. */
export default function AnnouncementPlayer({ announcements, label, onPass }: {
  announcements: Announcements
  label: string
  /** Called each time the whole announcement has been read once. */
  onPass: () => void
}) {
  const steps = buildSteps(announcements)
  const [stepIndex, setStepIndex] = useState(-1)
  const [playing, setPlaying] = useState(false)
  const [progress, setProgress] = useState(0)
  const [speed, setSpeed] = useState(1)
  const howlRef = useRef<Howl | null>(null)
  const frameRef = useRef(0)
  const speedRef = useRef(1)
  // Failed loads in a row, so a set of broken files cannot loop forever.
  const errorsRef = useRef(0)

  const release = () => {
    cancelAnimationFrame(frameRef.current)
    howlRef.current?.unload()
    howlRef.current = null
  }
  const stop = () => {
    release()
    errorsRef.current = 0
    setPlaying(false)
    setStepIndex(-1)
    setProgress(0)
  }
  useEffect(() => release, [])

  const playStepAt = (index: number) => {
    release()
    const step = steps[index]
    const sprite = step.segment && {
      part: [step.segment.startMs, Math.max(step.segment.endMs - step.segment.startMs, 50)] as [number, number],
    }
    const next = () => {
      if (index + 1 < steps.length) return playStepAt(index + 1)
      onPass()
      playStepAt(0)
    }
    const track = () => {
      const howl = howlRef.current
      if (!howl) return
      setProgress(Math.min(1, Number(howl.seek()) / (howl.duration() || 1)))
      frameRef.current = requestAnimationFrame(track)
    }
    const howl = new Howl({
      src: [step.url],
      format: ['webm'],
      rate: speedRef.current,
      ...(sprite && { sprite }),
      onplay: () => {
        errorsRef.current = 0
        setPlaying(true)
        cancelAnimationFrame(frameRef.current)
        track()
      },
      onend: next,
      onloaderror: () => {
        errorsRef.current += 1
        if (errorsRef.current < steps.length) return next()
        stop()
        toast.error('Could not play: clip files are missing or unreadable')
      },
    })
    howlRef.current = howl
    setStepIndex(index)
    howl.play(sprite ? 'part' : undefined)
  }

  const play = () => {
    if (howlRef.current) howlRef.current.play()
    else playStepAt(0)
  }
  const pause = () => {
    howlRef.current?.pause()
    cancelAnimationFrame(frameRef.current)
    setPlaying(false)
  }
  const cycleSpeed = () => {
    speedRef.current = SPEEDS[(SPEEDS.indexOf(speedRef.current) + 1) % SPEEDS.length]
    howlRef.current?.rate(speedRef.current)
    setSpeed(speedRef.current)
  }

  const needed = missing(announcements)
  const complete = announcements.groups.length > 0 && announcements.groups.every((group) => group.isComplete) &&
    announcements.unmatched.length === 0

  return (
    <Card width="100%">
      <VStack gap={2}>
        <Text weight="semibold">{label}</Text>
        <HStack gap={2} align="center">
          {playing
            ? <Button label="Pause" size="sm" icon={<Pause size={14} />} onClick={pause} />
            : <Button label="Play Loop" size="sm" variant="primary" icon={<Play size={14} />} isDisabled={!complete} onClick={play} />}
          <Button label="Stop" size="sm" icon={<Square size={14} />} isDisabled={stepIndex === -1} onClick={stop} />
          <Button label={`${speed}×`} size="sm" variant="ghost" tooltip="Playback speed" onClick={cycleSpeed} />
          <StackItem size="fill">
            <ProgressBar label="Clip progress" isLabelHidden value={progress * 100} variant={playing ? 'accent' : 'neutral'} />
          </StackItem>
          <Text type="supporting" color="secondary" textWrap="nowrap">
            {stepIndex >= 0 ? `${stepIndex + 1}/${steps.length}` : `${steps.length} clips`}
          </Text>
        </HStack>
        {stepIndex >= 0 && <Text type="supporting" color="secondary">Now playing: {steps[stepIndex]?.label}</Text>}
        {needed.length > 0 && (
          <Banner status="warning" title="Missing recordings, finish them in the Audio tab in Settings." description={needed.join(', ')} />
        )}
      </VStack>
    </Card>
  )
}
