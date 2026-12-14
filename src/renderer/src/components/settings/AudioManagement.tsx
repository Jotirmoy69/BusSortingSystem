import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { toast } from 'sonner'
import { Bus as BusIcon, CheckCircle2, FolderDown, FolderUp, MapPin, Users, Volume2, type LucideIcon } from 'lucide-react'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Card } from '@astryxdesign/core/Card'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { List, ListItem } from '@astryxdesign/core/List'
import { Spinner } from '@astryxdesign/core/Spinner'
import { Text } from '@astryxdesign/core/Text'
import { VStack } from '@astryxdesign/core/VStack'
import type { AudioClip, AudioClipType, Bus, RouteRecord, RunGender } from '../../../../shared/types'
import AudioRecorder from '../audio/AudioRecorder'
import RouteStopEditor from '../audio/RouteStopEditor'
import { importAudioFolder } from '../audio/importFolder'
import { call, Confirm, plural, type Confirmation } from './shared'

type Selection =
  | { type: 'GREETING' }
  | { type: 'GENDER'; gender: RunGender }
  | { type: 'ROUTE'; routeId: number }
  | { type: 'BUS'; number: string }

const GENDERS: Record<RunGender, string> = { BOYS: 'Boys', GIRLS: 'Girls', MIXED: 'Mixed' }

const refOf = (selection: Selection): string | null =>
  selection.type === 'GENDER' ? selection.gender
    : selection.type === 'ROUTE' ? String(selection.routeId)
      : selection.type === 'BUS' ? selection.number : null

function Panel({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <Card width="100%">
      <VStack gap={3}>
        <VStack gap={1}>
          <Heading level={3}>{title}</Heading>
          <Text type="supporting" color="secondary">{subtitle}</Text>
        </VStack>
        {children}
      </VStack>
    </Card>
  )
}

export default function AudioManagement() {
  const [clips, setClips] = useState<AudioClip[]>([])
  const [routes, setRoutes] = useState<RouteRecord[]>([])
  const [buses, setBuses] = useState<Bus[]>([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState<Selection>({ type: 'GREETING' })

  const [confirm, setConfirm] = useState<Confirmation | null>(null)
  const [problems, setProblems] = useState<string[]>([])
  const folderRef = useRef<HTMLInputElement>(null)

  const load = () =>
    Promise.all([window.api.audio.list(), window.api.route.list(), window.api.bus.list()]).then(
      ([clipList, routeList, busList]) => {
        setClips(clipList.data ?? [])
        setRoutes(routeList.data ?? [])
        setBuses(busList.data ?? [])
        setLoading(false)
      },
    )

  useEffect(() => {
    void load()
  }, [])

  const exportFolder = async () => {
    const result = await call(window.api.audio.exportFolder())
    if (result && !result.canceled) toast.success(`Saved ${plural(result.clips!, 'clip')} to ${result.path}`)
  }

  const upload = async (files: File[]) => {
    setProblems([])
    try {
      const result = await importAudioFolder(files)
      toast.success(`Loaded ${result.loaded} of ${result.total} clips`)
      setProblems(result.problems)
    } catch (error) {
      toast.error((error as Error).message)
    }
    await load()
  }

  const onFolder = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    event.target.value = ''
    if (!files.length) return
    setConfirm({
      title: 'Upload audio folder?',
      description: 'Recordings and stop marks in the folder replace the ones saved for the same items. Route stops are reordered to match what each recording speaks.',
      actionLabel: 'Upload',
      run: () => upload(files),
    })
  }

  if (loading) return <Spinner />

  const findClip = (type: AudioClipType, refId: string | null) =>
    clips.find((clip) => clip.type === type && clip.refId === refId) ?? null
  const onSaved = (clip: AudioClip) => setClips((prev) => [...prev.filter((c) => c.id !== clip.id), clip])

  const activeRoutes = routes.filter((route) => route.isActive)
  const route = selected.type === 'ROUTE' ? routes.find((r) => r.id === selected.routeId) : undefined
  const stops = route?.stops.filter((stop) => stop.isActive) ?? []
  const refId = refOf(selected)
  const clip = findClip(selected.type, refId)
  const recorder = (stopNames?: string[]) => (
    <AudioRecorder
      key={`${selected.type}:${refId}`}
      type={selected.type}
      refId={refId}
      existingClip={clip}
      onSaved={onSaved}
      stopNames={stopNames}
    />
  )

  const row = (label: string, Icon: LucideIcon, selection: Selection) => (
    <ListItem
      key={`${selection.type}:${refOf(selection)}`}
      label={label}
      startContent={<Icon size={14} />}
      endContent={findClip(selection.type, refOf(selection)) ? <CheckCircle2 size={14} aria-label="Recorded" /> : undefined}
      isSelected={selected.type === selection.type && refId === refOf(selection)}
      onClick={() => setSelected(selection)}
    />
  )

  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={1}>Audio Clips</Heading>
        <Text color="secondary">Record the pieces the app stitches into announcements</Text>
      </VStack>
      <HStack gap={2}>
        <Button label="Export audio folder" icon={<FolderDown size={14} />} clickAction={exportFolder} />
        <Button label="Upload audio folder" icon={<FolderUp size={14} />} onClick={() => folderRef.current?.click()} />
        <input ref={folderRef} type="file" hidden multiple {...{ webkitdirectory: '' }} onChange={onFolder} />
      </HStack>
      {problems.length > 0 && (
        <Banner status="warning" title="Some items need attention" description={problems.join(', ')} />
      )}
      <Confirm request={confirm} onClose={() => setConfirm(null)} />
      <HStack gap={4} align="start">
        <Card width={260} padding={2}>
          <VStack gap={3}>
            <List header="General" density="compact">
              {row('Greeting', Volume2, { type: 'GREETING' })}
              {(Object.keys(GENDERS) as RunGender[]).map((gender) => row(GENDERS[gender], Users, { type: 'GENDER', gender }))}
            </List>
            <List header={`Routes (${activeRoutes.length})`} density="compact">
              {activeRoutes.map((r) => row(r.name, MapPin, { type: 'ROUTE', routeId: r.id }))}
            </List>
            <List header={`Buses (${buses.length})`} density="compact">
              {buses.map((bus) => row(`Bus ${bus.number}`, BusIcon, { type: 'BUS', number: bus.number }))}
            </List>
          </VStack>
        </Card>

        <VStack gap={4} width="100%">
          {selected.type === 'GREETING' && (
            <Panel title="Greeting" subtitle={'Plays first in every announcement, e.g. "আসসালামু আলাইকুম"'}>
              {recorder()}
            </Panel>
          )}
          {selected.type === 'GENDER' && (
            <Panel title={`${GENDERS[selected.gender]} label`} subtitle="Plays after each bus number, e.g. ছাত্র / ছাত্রী">
              {recorder()}
            </Panel>
          )}
          {selected.type === 'BUS' && (
            <Panel title={`Bus ${selected.number}`} subtitle={'e.g. "২২ নম্বর বাস"'}>
              {recorder()}
            </Panel>
          )}
          {route && (
            <>
              <Panel title={route.name} subtitle="Record the full stop list as one natural phrase, in stop order">
                {recorder(stops.map((stop) => stop.name))}
              </Panel>
              {clip && (
                <Panel
                  title="Mark stop boundaries"
                  subtitle="Mark where each stop is spoken, so the app can play any subset of stops"
                >
                  {stops.length === 0 ? (
                    <Text color="secondary">This route has no active stops yet.</Text>
                  ) : (
                    <RouteStopEditor key={clip.url} routeId={route.id} clipUrl={clip.url} stops={stops} />
                  )}
                </Panel>
              )}
            </>
          )}
        </VStack>
      </HStack>
    </VStack>
  )
}
