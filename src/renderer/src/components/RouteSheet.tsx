import { Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow } from '@astryxdesign/core/Table'
import { Text } from '@astryxdesign/core/Text'
import { buildRouteSheet, type SheetBus } from '../../../shared/routeSheet'

export default function RouteSheet({ assignedBuses, standClass, busClass }: {
  assignedBuses: SheetBus[]
  standClass?: string
  busClass?: string
}) {
  const rows = buildRouteSheet(assignedBuses)
  const byGender = rows.some((row) => row.boys || row.girls)
  const columns = byGender ? (['boys', 'girls'] as const) : (['bus'] as const)
  // a shift can mix separated and combined routes (AUTO)
  const busFor = (row: (typeof rows)[number], column: 'boys' | 'girls' | 'bus') =>
    row[column] || row.bus || '-'

  return (
    <Table density="compact" dividers="grid" isStriped>
      <TableHeader>
        <TableRow isHeaderRow>
          <TableHeaderCell className="w-14"><Text type="supporting" weight="normal">#</Text></TableHeaderCell>
          <TableHeaderCell><Text type="supporting" weight="normal">Stands</Text></TableHeaderCell>
          {columns.map((column) => (
            <TableHeaderCell key={column} className="w-24"><Text type="supporting" weight="normal">{column === 'bus' ? 'Bus' : column === 'boys' ? 'Boys' : 'Girls'}</Text></TableHeaderCell>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, index) => (
          <TableRow key={row.key}>
            <TableCell><Text type="supporting">{String(index + 1).padStart(2, '0')}</Text></TableCell>
            <TableCell><Text className={standClass}>{row.stands.join(', ')}</Text></TableCell>
            {columns.map((column) => (
              <TableCell key={column}><Text weight="bold" className={busClass}>{busFor(row, column)}</Text></TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
