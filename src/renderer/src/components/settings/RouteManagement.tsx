import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { PencilSquare, Trash } from '@medusajs/icons'
import { toast } from 'sonner'
import { createReorderable } from '@astryxdesign/core'
import { Button } from '@astryxdesign/core/Button'
import { Spinner } from '@astryxdesign/core/Spinner'
import { Card } from '@astryxdesign/core/Card'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { FormLayout } from '@astryxdesign/core/FormLayout'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { IconButton } from '@astryxdesign/core/IconButton'
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout'
import { List, ListItem } from '@astryxdesign/core/List'
import { NumberInput } from '@astryxdesign/core/NumberInput'
import { Selector } from '@astryxdesign/core/Selector'
import { Switch } from '@astryxdesign/core/Switch'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { Token } from '@astryxdesign/core/Token'
import { VStack } from '@astryxdesign/core/VStack'
import {
  ROUTE_COLORS, type RouteColor, type RouteInput, type RouteRecord, type StopInput, type StopRecord,
} from '../../../../shared/types'
import { readFirstSheetRows, rowsToGeography } from '../../utils/excel'
import { call, Confirm, ExcelPicker, plural, type Confirmation } from './shared'
import { SplitView } from './SplitView'

const capitalize = (word: string) => word[0].toUpperCase() + word.slice(1)

const newRoute = (count: number): RouteInput => ({
  name: '',
  nameBn: null,
  color: ROUTE_COLORS[count % ROUTE_COLORS.length],
  isActive: true,
  notes: null,
  inboundMinutes: 0,
  outboundMinutes: 0,
})

const routeInput = ({ id, stops, ...route }: RouteRecord): RouteInput => route
const stopInput = ({ name, nameBn, isActive }: StopRecord): StopInput => ({ name, nameBn, isActive })

function RouteDialog({ title, initial, onSave, onClose }: {
  title: string
  initial: RouteInput
  onSave: (route: RouteInput) => Promise<boolean>
  onClose: () => void
}) {
  const [form, setForm] = useState(initial)
  const set = (change: Partial<RouteInput>) => setForm((prev) => ({ ...prev, ...change }))
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (await onSave(form)) onClose()
  }
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width={480}>
      <Layout
        header={<DialogHeader title={title} onOpenChange={onClose} />}
        content={
          <LayoutContent isScrollable>
            <form id="route-form" onSubmit={submit}>
          <FormLayout>
            <TextInput label="Route name" value={form.name} onChange={(name) => set({ name })} isRequired hasAutoFocus />
            <TextInput label="Bengali name" value={form.nameBn ?? ''} onChange={(nameBn) => set({ nameBn })} isOptional />
            <Selector
              label="Color"
              value={form.color}
              options={ROUTE_COLORS.map((color) => ({ value: color, label: capitalize(color) }))}
              onChange={(color) => set({ color: color as RouteColor })}
            />
            <NumberInput
              label="Inbound travel time" units="min" min={0} max={600} isIntegerOnly
              value={form.inboundMinutes} onChange={(inboundMinutes) => set({ inboundMinutes })}
            />
            <NumberInput
              label="Outbound travel time" units="min" min={0} max={600} isIntegerOnly
              value={form.outboundMinutes} onChange={(outboundMinutes) => set({ outboundMinutes })}
            />
            <TextInput label="Notes" value={form.notes ?? ''} onChange={(notes) => set({ notes })} isOptional />
            <Switch label="Active" value={form.isActive} onChange={(isActive) => set({ isActive })} />
          </FormLayout>
            </form>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} justify="end">
              <Button label="Cancel" variant="secondary" onClick={onClose} />
              <Button label="Save route" variant="primary" type="submit" form="route-form" />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  )
}

function StopDialog({ title, initial, onSave, onClose }: {
  title: string
  initial: StopInput
  onSave: (stop: StopInput) => Promise<boolean>
  onClose: () => void
}) {
  const [form, setForm] = useState(initial)
  const set = (change: Partial<StopInput>) => setForm((prev) => ({ ...prev, ...change }))
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (await onSave(form)) onClose()
  }
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width={420}>
      <DialogHeader title={title} onOpenChange={onClose} />
      <form onSubmit={submit}>
        <VStack gap={4} padding={4}>
          <FormLayout>
            <TextInput label="Stop name" value={form.name} onChange={(name) => set({ name })} isRequired hasAutoFocus />
            <TextInput label="Bengali name" value={form.nameBn ?? ''} onChange={(nameBn) => set({ nameBn })} isOptional />
          </FormLayout>
          <HStack gap={2} justify="end">
            <Button label="Cancel" variant="secondary" onClick={onClose} />
            <Button label="Save stop" variant="primary" type="submit" />
          </HStack>
        </VStack>
      </form>
    </Dialog>
  )
}

export default function RouteManagement() {
  const [routes, setRoutes] = useState<RouteRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  // 'new' adds; a record edits it.
  const [routeDialog, setRouteDialog] = useState<'new' | RouteRecord | null>(null)
  const [stopDialog, setStopDialog] = useState<'new' | StopRecord | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)

  const reload = useCallback(async () => {
    const result = await window.api.route.list()
    setRoutes(result.data ?? [])
    setLoading(false)
  }, [])
  useEffect(() => {
    reload()
  }, [reload])

  const selected = routes.find((route) => route.id === selectedId) ?? routes[0]
  const stopCount = routes.reduce((sum, route) => sum + route.stops.length, 0)

  const saveRoute = async (form: RouteInput) => {
    let ok: boolean
    if (routeDialog === 'new') {
      const result = await call(window.api.route.create(form), 'Route added')
      if (result?.id) setSelectedId(result.id)
      ok = result !== null
    } else {
      ok = (await call(window.api.route.update((routeDialog as RouteRecord).id, form), 'Route saved')) !== null
    }
    await reload()
    return ok
  }

  const saveStop = async (form: StopInput) => {
    const request = stopDialog === 'new'
      ? window.api.stop.create(selected.id, form)
      : window.api.stop.update((stopDialog as StopRecord).id, form)
    const ok = (await call(request, 'Stop saved')) !== null
    await reload()
    return ok
  }

  const reorder = createReorderable<number>({
    onReorder: async ({ key, to }) => {
      const ids = selected.stops.map((stop) => stop.id).filter((id) => id !== key)
      ids.splice(to, 0, key)
      // Show the new order at once; the reload confirms or undoes it.
      const stops = ids.map((id) => selected.stops.find((stop) => stop.id === id)!)
      setRoutes((prev) => prev.map((route) => (route.id === selected.id ? { ...route, stops } : route)))
      await call(window.api.stop.reorder(selected.id, ids))
      await reload()
    },
  })

  const importFile = async (file: File) => {
    const rows = rowsToGeography(await readFirstSheetRows(file))
    const result = await call(window.api.route.import(rows))
    if (!result) return
    await reload()
    const { routesCreated = 0, stopsCreated = 0, stopsSkipped = 0 } = result
    toast.success(
      `Added ${plural(routesCreated, 'route')} and ${plural(stopsCreated, 'stop')}; ${stopsSkipped} already there.`,
    )
  }

  const confirmClear = () => setConfirmation({
    title: 'Delete all routes?',
    description: `This deletes ${plural(routes.length, 'route')}, ${plural(stopCount, 'stop')} and the student counts `
      + 'of every shift. Shifts, buses and saved assignments are kept.',
    actionLabel: 'Delete all',
    run: async () => {
      await call(window.api.route.clear(), 'All routes deleted')
      await reload()
    },
  })

  const confirmDeleteRoute = (route: RouteRecord) => setConfirmation({
    title: `Delete route "${route.name}"?`,
    description: `This also deletes its ${plural(route.stops.length, 'stop')} and their student counts in every shift.`,
    actionLabel: 'Delete route',
    run: async () => {
      await call(window.api.route.remove(route.id), 'Route deleted')
      await reload()
    },
  })

  const confirmDeleteStop = (stop: StopRecord) => setConfirmation({
    title: `Delete stop "${stop.name}"?`,
    description: 'This also deletes its student counts in every shift.',
    actionLabel: 'Delete stop',
    run: async () => {
      await call(window.api.stop.remove(stop.id), 'Stop deleted')
      await reload()
    },
  })

  const header = (
    <>
      <VStack gap={1}>
        <Heading level={2}>Routes</Heading>
        <Text type="supporting">Permanent routes and stops, shared by every shift.</Text>
      </VStack>
      <ExcelPicker label="Import stop, route" onFile={importFile} />
      <HStack gap={2} wrap="wrap">
        <Button label="Add route" variant="primary" size="sm" onClick={() => setRouteDialog('new')} />
        <Button label="Delete all" variant="destructive" size="sm" isDisabled={!routes.length} onClick={confirmClear} />
      </HStack>
    </>
  )
  const list = (
    <List hasDividers>
      {routes.map((route) => (
        <ListItem
          key={route.id}
          label={route.name}
          description={`${plural(route.stops.length, 'stop')}${route.isActive ? '' : ', inactive'}`}
          startContent={<Token label={route.color} isLabelHidden color={route.color} />}
          isSelected={route.id === selected?.id}
          onClick={() => setSelectedId(route.id)}
        />
      ))}
    </List>
  )

  return (
    <SplitView label="Routes" header={header} list={list}>
      {loading ? (
        <Spinner label="Loading routes" />
      ) : !selected ? (
        <EmptyState title="No routes yet" description="Add a route, or import an Excel file." />
      ) : (
          <Card width="100%">
            <VStack gap={4}>
              <HStack gap={3} justify="between" vAlign="start" wrap="wrap">
                <VStack gap={1}>
                  <Heading level={2}>{selected.name}</Heading>
                  {selected.nameBn && <Text type="supporting">{selected.nameBn}</Text>}
                  <Text type="supporting">
                    Inbound {selected.inboundMinutes} min, Outbound {selected.outboundMinutes} min
                  </Text>
                  {selected.notes && <Text type="supporting">{selected.notes}</Text>}
                </VStack>
                <HStack gap={2} vAlign="center">
                  <Switch
                    label="Active"
                    value={selected.isActive}
                    onChange={async (isActive) => {
                      await call(window.api.route.update(selected.id, { ...routeInput(selected), isActive }))
                      await reload()
                    }}
                  />
                  <Button label="Edit route" variant="secondary" onClick={() => setRouteDialog(selected)} />
                  <Button label="Delete route" variant="destructive" onClick={() => confirmDeleteRoute(selected)} />
                </HStack>
              </HStack>

              <HStack gap={2} justify="between" vAlign="center">
                <Heading level={3}>Stops</Heading>
                <Button label="Add stop" variant="secondary" onClick={() => setStopDialog('new')} />
              </HStack>
              {selected.stops.length === 0 ? (
                <EmptyState title="No stops on this route" isCompact />
              ) : (
                <List hasDividers reorderable={reorder}>
                  {selected.stops.map((stop) => (
                    <ListItem
                      key={stop.id}
                      itemKey={stop.id}
                      label={stop.name}
                      description={[stop.nameBn, !stop.isActive && 'Inactive'].filter(Boolean).join(', ') || undefined}
                      endContent={
                        <HStack gap={2} vAlign="center">
                          <Switch
                            label={`${stop.name} is active`}
                            isLabelHidden
                            value={stop.isActive}
                            onChange={async (isActive) => {
                              await call(window.api.stop.update(stop.id, { ...stopInput(stop), isActive }))
                              await reload()
                            }}
                          />
                          <IconButton
                            label={`Edit ${stop.name}`} variant="ghost" icon={<PencilSquare />}
                            onClick={() => setStopDialog(stop)}
                          />
                          <IconButton
                            label={`Delete ${stop.name}`} variant="ghost" icon={<Trash />}
                            onClick={() => confirmDeleteStop(stop)}
                          />
                        </HStack>
                      }
                    />
                  ))}
                </List>
              )}
            </VStack>
          </Card>
      )}

      {routeDialog && (
        <RouteDialog
          title={routeDialog === 'new' ? 'New route' : 'Edit route'}
          initial={routeDialog === 'new' ? newRoute(routes.length) : routeInput(routeDialog)}
          onSave={saveRoute}
          onClose={() => setRouteDialog(null)}
        />
      )}
      {stopDialog && selected && (
        <StopDialog
          title={stopDialog === 'new' ? `New stop on ${selected.name}` : 'Edit stop'}
          initial={stopDialog === 'new' ? { name: '', nameBn: null, isActive: true } : stopInput(stopDialog)}
          onSave={saveStop}
          onClose={() => setStopDialog(null)}
        />
      )}
      <Confirm request={confirmation} onClose={() => setConfirmation(null)} />
    </SplitView>
  )
}
