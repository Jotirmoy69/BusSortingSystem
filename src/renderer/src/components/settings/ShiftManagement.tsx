import { useCallback, useEffect, useState, type ComponentProps, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Banner } from '@astryxdesign/core/Banner'
import { Button } from '@astryxdesign/core/Button'
import { Spinner } from '@astryxdesign/core/Spinner'
import { Card } from '@astryxdesign/core/Card'
import { Dialog, DialogHeader } from '@astryxdesign/core/Dialog'
import { EmptyState } from '@astryxdesign/core/EmptyState'
import { FormLayout } from '@astryxdesign/core/FormLayout'
import { Heading } from '@astryxdesign/core/Heading'
import { HStack } from '@astryxdesign/core/HStack'
import { Layout, LayoutContent, LayoutFooter } from '@astryxdesign/core/Layout'
import { List, ListItem } from '@astryxdesign/core/List'
import { NumberInput } from '@astryxdesign/core/NumberInput'
import { Selector } from '@astryxdesign/core/Selector'
import { Switch } from '@astryxdesign/core/Switch'
import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { TextInput } from '@astryxdesign/core/TextInput'
import { TimeInput } from '@astryxdesign/core/TimeInput'
import { Token } from '@astryxdesign/core/Token'
import { VStack } from '@astryxdesign/core/VStack'
import {
  emptyShiftTimes, type GenderMode, type RouteRecord, type Shift, type ShiftInput, type ShiftTimeField,
  type StopConfig,
} from '../../../../shared/types'
import { readFirstSheetRows, rowsToShiftSheet } from '../../utils/excel'
import { call, Confirm, ExcelPicker, plural, type Confirmation } from './shared'

const TIME_LABELS: Record<ShiftTimeField, string> = {
  inboundDepartSchool: 'Buses depart school',
  inboundArriveStops: 'Buses reach stops (est.)',
  inboundArriveSchool: 'Buses back at school (deadline)',
  schoolStartTime: 'Classes start',
  schoolEndTime: 'Classes end',
  outboundDepartSchool: 'Buses depart school',
  outboundArriveStops: 'Buses finish drop-offs (deadline)',
}
const INBOUND: ShiftTimeField[] = ['inboundDepartSchool', 'inboundArriveStops', 'inboundArriveSchool', 'schoolStartTime']
const OUTBOUND: ShiftTimeField[] = ['schoolEndTime', 'outboundDepartSchool', 'outboundArriveStops']

const GENDER_MODES: { value: GenderMode; label: string }[] = [
  { value: 'COMBINED', label: 'Combined: boys and girls share buses' },
  { value: 'SEPARATED', label: 'Separated: separate buses' },
  { value: 'AUTO', label: 'Auto: separate when numbers and buses allow' },
]

const shiftInput = ({ id, ...shift }: Shift): ShiftInput => shift

function ShiftDialog({ title, initial, onSave, onClose }: {
  title: string
  initial: ShiftInput
  onSave: (shift: ShiftInput) => Promise<boolean>
  onClose: () => void
}) {
  const [form, setForm] = useState(initial)
  const set = (change: Partial<ShiftInput>) => setForm((prev) => ({ ...prev, ...change }))
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (await onSave(form)) onClose()
  }
  const times = (fields: ShiftTimeField[], heading: string) => (
    <VStack gap={2}>
      <Heading level={3}>{heading}</Heading>
      <FormLayout>
        {fields.map((field) => (
          <TimeInput
            key={field}
            label={TIME_LABELS[field]}
            value={(form[field] ?? undefined) as ComponentProps<typeof TimeInput>['value']}
            onChange={(value) => set({ [field]: value?.slice(0, 5) ?? null })}
            hasClear
          />
        ))}
      </FormLayout>
    </VStack>
  )
  return (
    <Dialog isOpen onOpenChange={(open) => !open && onClose()} purpose="form" width={560}>
      <Layout
        header={<DialogHeader title={title} onOpenChange={onClose} />}
        content={
          <LayoutContent isScrollable>
            <form id="shift-form" onSubmit={submit}>
              <VStack gap={4}>
          <FormLayout>
            <TextInput label="Shift name" value={form.name} onChange={(name) => set({ name })} isRequired hasAutoFocus />
            <TextInput label="Bengali name" value={form.nameBn ?? ''} onChange={(nameBn) => set({ nameBn })} isOptional />
            <NumberInput
              label="Sort order" min={0} isIntegerOnly
              value={form.sortOrder} onChange={(sortOrder) => set({ sortOrder })}
            />
            <Switch label="Active" value={form.isActive} onChange={(isActive) => set({ isActive })} />
            <Switch
              label="Record boys and girls separately"
              value={form.countsByGender}
              onChange={(countsByGender) =>
                set({ countsByGender, ...(!countsByGender && { genderMode: 'COMBINED' }) })}
            />
            <Selector
              label="Gender mode"
              value={form.genderMode}
              options={GENDER_MODES}
              isDisabled={!form.countsByGender}
              onChange={(genderMode) => set({ genderMode: genderMode as GenderMode })}
            />
            <NumberInput
              label="Default overload" units="students" description="Extra students on the largest bus. Smaller buses get the same share of their seats." min={0} max={500} isIntegerOnly
              value={form.defaultOverload} onChange={(defaultOverload) => set({ defaultOverload })}
            />
          </FormLayout>
          {times(INBOUND, 'Inbound (pickups to school)')}
          {times(OUTBOUND, 'Outbound (school to drop-offs)')}
              </VStack>
            </form>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack gap={2} justify="end">
              <Button label="Cancel" variant="secondary" onClick={onClose} />
              <Button label="Save shift" variant="primary" type="submit" form="shift-form" />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  )
}

function CountsPanel({ shift, routes, configs, onChange }: {
  shift: Shift
  routes: RouteRecord[]
  configs: Map<number, StopConfig>
  onChange: (config: StopConfig) => void
}) {
  const groups = routes
    .filter((route) => route.isActive)
    .map((route) => ({ ...route, stops: route.stops.filter((stop) => stop.isActive) }))
    .filter((route) => route.stops.length)
  if (!groups.length) {
    return <EmptyState title="No active stops" description="Add routes and stops first." isCompact />
  }
  const columns = shift.countsByGender ? ['Boys', 'Girls'] : ['Students']
  return (
    <VStack gap={4}>
      {groups.map((route) => (
        <VStack key={route.id} gap={1}>
          <Heading level={4}>{route.name}</Heading>
          <Table density="compact">
            <TableHeader>
              <TableRow>
                <TableHeaderCell>Stop</TableHeaderCell>
                <TableHeaderCell>In this shift</TableHeaderCell>
                {columns.map((column) => <TableHeaderCell key={column}>{column}</TableHeaderCell>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {route.stops.map((stop) => {
                const config = configs.get(stop.id)
                  ?? { stopId: stop.id, shiftId: shift.id, isActive: false, boys: 0, girls: 0 }
                return (
                  <TableRow key={stop.id}>
                    <TableCell>{stop.name}</TableCell>
                    <TableCell>
                      <Switch
                        label={`${stop.name} is in this shift`}
                        isLabelHidden
                        value={config.isActive}
                        onChange={(isActive) => onChange({ ...config, isActive })}
                      />
                    </TableCell>
                    {columns.map((column) => (
                      <TableCell key={column}>
                        <NumberInput
                          label={`${column} at ${stop.name}`}
                          isLabelHidden
                          min={0}
                          isIntegerOnly
                          width={96}
                          isDisabled={!config.isActive}
                          value={column === 'Girls' ? config.girls
                            : column === 'Boys' ? config.boys : config.boys + config.girls}
                          onChange={(value) => onChange(
                            column === 'Girls' ? { ...config, girls: value }
                              : column === 'Boys' ? { ...config, boys: value }
                                : { ...config, boys: value, girls: 0 },
                          )}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </VStack>
      ))}
    </VStack>
  )
}

export default function ShiftManagement({ activeCapacity, onShiftDeleted }: {
  activeCapacity: number
  onShiftDeleted: (key: string) => void
}) {
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [routes, setRoutes] = useState<RouteRecord[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [configs, setConfigs] = useState(new Map<number, StopConfig>())
  // edited stop counts, kept here until "Save all"
  const [drafts, setDrafts] = useState(new Map<number, StopConfig>())
  const [saving, setSaving] = useState(false)
  const [students, setStudents] = useState(0)
  const [dialog, setDialog] = useState<'new' | Shift | null>(null)
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null)
  const [skipped, setSkipped] = useState<{ notFound: string[]; ambiguous: string[] } | null>(null)

  const reload = useCallback(async () => {
    const [shiftList, routeList] = await Promise.all([window.api.shift.list(), window.api.route.list()])
    setShifts(shiftList.data ?? [])
    setRoutes(routeList.data ?? [])
    setLoading(false)
  }, [])
  useEffect(() => {
    reload()
  }, [reload])

  const selected = shifts.find((shift) => shift.id === selectedId) ?? shifts[0]
  const shiftId = selected?.id

  // `shifts` is a dependency so an edited shift recounts its students.
  const reloadCounts = useCallback(async () => {
    if (shiftId === undefined) return
    const [configList, shiftRoutes] = await Promise.all([
      window.api.shift.stopConfigs(shiftId),
      window.api.shift.routes(shiftId),
    ])
    setConfigs(new Map((configList.data ?? []).map((config) => [config.stopId, config])))
    setStudents((shiftRoutes.data ?? []).reduce((sum, r) => sum + r.totalBoys + (r.totalGirls ?? 0), 0))
  }, [shiftId, shifts])
  useEffect(() => {
    reloadCounts()
    setSkipped(null)
  }, [reloadCounts])
  useEffect(() => {
    setDrafts(new Map())
  }, [shiftId])

  const save = async (form: ShiftInput) => {
    let ok: boolean
    if (dialog === 'new') {
      const result = await call(window.api.shift.create(form), 'Shift added')
      if (result?.id) setSelectedId(result.id)
      ok = result !== null
    } else {
      ok = (await call(window.api.shift.update((dialog as Shift).id, form), 'Shift saved')) !== null
    }
    await reload()
    return ok
  }

  const editConfig = (config: StopConfig) => setDrafts((prev) => new Map(prev).set(config.stopId, config))

  const saveAll = async () => {
    setSaving(true)
    const failed = new Map<number, StopConfig>()
    for (const config of drafts.values()) {
      if (!(await call(window.api.shift.upsertStopConfig(config)))) failed.set(config.stopId, config)
    }
    await reloadCounts()
    setDrafts(failed)
    setSaving(false)
    if (!failed.size) toast.success('Student counts saved')
  }

  const confirmDelete = (shift: Shift) => setConfirmation({
    title: `Delete shift "${shift.name}"?`,
    description: `This also deletes its student counts for ${plural(configs.size, 'stop')} and its saved assignments. `
      + 'Routes, stops and buses are kept.',
    actionLabel: 'Delete shift',
    run: async () => {
      if (!(await call(window.api.shift.remove(shift.id), 'Shift deleted'))) return
      onShiftDeleted(String(shift.id))
      await reload()
    },
  })

  const importFile = async (file: File) => {
    const shift = selected
    const sheet = rowsToShiftSheet(await readFirstSheetRows(file), { hasGirls: shift.countsByGender })
    const creates = sheet.kind === 'routes'
    setConfirmation({
      title: `Replace ${shift.name} student counts?`,
      description: creates
        ? `All of this shift's counts are replaced by the file. Missing routes and stops are created; nothing else is deleted.`
        : `Counts of the stops listed in the file are overwritten for this shift.`,
      actionLabel: 'Import',
      run: async () => {
        const result = await call(sheet.kind === 'routes'
          ? window.api.shift.importRoutes(shift.id, sheet.routes)
          : window.api.shift.importCounts(shift.id, sheet.rows))
        if (!result) return
        toast.success(`Counts set for ${plural(result.updated ?? 0, 'stop')}`)
        await reload()
        const { notFound = [], ambiguous = [] } = result
        if (notFound.length || ambiguous.length) setSkipped({ notFound, ambiguous })
      },
    })
  }

  const short = students - activeCapacity

  return (
    <VStack gap={4}>
      <HStack gap={3} justify="between" vAlign="end">
        <VStack gap={1}>
          <Heading level={1}>Shifts</Heading>
          <Text type="supporting">Timings, gender policy and the students waiting at each stop.</Text>
        </VStack>
        <Button label="Add shift" variant="primary" onClick={() => setDialog('new')} />
      </HStack>

      {loading ? (
        <Spinner label="Loading shifts" />
      ) : !selected ? (
        <EmptyState title="No shifts" description="Add a shift to start assigning buses." />
      ) : (
        <HStack gap={4} vAlign="start">
          <Card width={220} padding={2}>
            <List hasDividers>
              {shifts.map((shift) => (
                <ListItem
                  key={shift.id}
                  label={shift.name}
                  description={shift.isActive ? shift.nameBn ?? undefined : 'Inactive'}
                  isSelected={shift.id === selected.id}
                  onClick={() => setSelectedId(shift.id)}
                />
              ))}
            </List>
          </Card>

          <Card width="100%">
            <VStack gap={4}>
              <HStack gap={3} justify="between" vAlign="start" wrap="wrap">
                <VStack gap={2}>
                  <Heading level={2}>{selected.name}</Heading>
                  <HStack gap={2} wrap="wrap">
                    <Token label={GENDER_MODES.find((m) => m.value === selected.genderMode)!.label.split(':')[0]} />
                    <Token label={`Overload +${selected.defaultOverload}`} />
                    <Token label={plural(students, 'student')} />
                    <Token
                      color={short > 0 ? 'red' : 'green'}
                      label={short > 0 ? `${plural(short, 'seat')} short` : 'Enough seats'}
                    />
                  </HStack>
                  {[...INBOUND, ...OUTBOUND].filter((field) => selected[field]).map((field) => (
                    <Text key={field} type="supporting">
                      {INBOUND.includes(field) ? 'Inbound' : 'Outbound'}, {TIME_LABELS[field]}: {selected[field]}
                    </Text>
                  ))}
                </VStack>
                <HStack gap={2}>
                  <Button label="Edit shift" variant="secondary" onClick={() => setDialog(selected)} />
                  <Button label="Delete shift" variant="destructive" onClick={() => confirmDelete(selected)} />
                </HStack>
              </HStack>

              <ExcelPicker label={`Import ${selected.name} student counts`} onFile={importFile} />
              {skipped && (
                <Banner
                  status="warning"
                  title="Some stops were not changed"
                  isDismissable
                  onDismiss={() => setSkipped(null)}
                  description={[
                    skipped.notFound.length && `Not found: ${skipped.notFound.join(', ')}.`,
                    skipped.ambiguous.length && `On more than one route: ${skipped.ambiguous.join(', ')}.`,
                  ].filter(Boolean).join(' ')}
                />
              )}

              <HStack gap={3} justify="between" vAlign="center" wrap="wrap" className="sticky top-0 z-10 bg-surface py-2">
                <Heading level={3}>Students per stop</Heading>
                <HStack gap={2} vAlign="center">
                  {drafts.size > 0 && <Text type="supporting">{plural(drafts.size, 'stop')} not saved</Text>}
                  <Button label="Discard" variant="ghost" isDisabled={!drafts.size || saving} onClick={() => setDrafts(new Map())} />
                  <Button label="Save all" variant="primary" isDisabled={!drafts.size} isLoading={saving} onClick={saveAll} />
                </HStack>
              </HStack>
              <CountsPanel shift={selected} routes={routes} configs={new Map([...configs, ...drafts])} onChange={editConfig} />
            </VStack>
          </Card>
        </HStack>
      )}

      {dialog && (
        <ShiftDialog
          title={dialog === 'new' ? 'New shift' : 'Edit shift'}
          initial={dialog === 'new'
            ? {
                ...emptyShiftTimes,
                name: '',
                nameBn: null,
                sortOrder: Math.max(0, ...shifts.map((shift) => shift.sortOrder)) + 1,
                isActive: true,
                countsByGender: true,
                genderMode: 'COMBINED',
                defaultOverload: 10,
              }
            : shiftInput(dialog)}
          onSave={save}
          onClose={() => setDialog(null)}
        />
      )}
      <Confirm request={confirmation} onClose={() => setConfirmation(null)} />
    </VStack>
  )
}
