/**
 * ReorderableTable — the reusable card/table used across the AdminPanel
 * (Admissions list, Section allotment rosters, ...).
 *
 * - Wide card with horizontal scroll (buttons + trackpad/touch) and sticky
 *   leading/trailing columns.
 * - Drag a column heading left/right to move the complete column (heading +
 *   every cell). Hovering another column swaps them in real time; pointer
 *   events are used instead of native HTML5 DnD so a DOM reorder never cancels
 *   the drag. FLIP animations (Web Animations API) glide moved columns from
 *   their previous visual x to the new layout x with batched reads/writes.
 * - Order persists per table in localStorage (storageKey); "Reset order"
 *   restores the column definition order.
 */
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import type { SystemStyleObject } from '@mui/system'
import {
  Box,
  Button,
  IconButton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react'
import { TableSkeleton } from '@shared/components/CardSkeleton'

export interface ReorderableTableColumn<T> {
  id: string
  label: string
  width: number
  render: (row: T) => ReactNode
}

export interface PinnedTableColumn<T> {
  width: number
  header: ReactNode
  render: (row: T) => ReactNode
}

export interface ReorderableTableProps<T> {
  columns: ReorderableTableColumn<T>[]
  rows: T[]
  rowKey: (row: T) => string
  /** localStorage key remembering this table's column order. */
  storageKey: string
  leading?: PinnedTableColumn<T>
  trailing?: PinnedTableColumn<T>
  loading?: boolean
  loadingRows?: number
  empty?: ReactNode
  onRowClick?: (row: T) => void
  footer?: ReactNode
  hint?: string
}

function setColumnDragBodyState(active: boolean): void {
  document.body.style.cursor = active ? 'grabbing' : ''
  document.body.style.userSelect = active ? 'none' : ''
}

interface ColumnDragSession {
  id: string
  startOrder: string[]
  currentOrder: string[]
  startX: number
  startY: number
  started: boolean
  scrollEl: HTMLDivElement | null
}

function loadColumnOrder(storageKey: string, defaultIds: readonly string[]): string[] {
  try {
    const raw = localStorage.getItem(storageKey)
    if (!raw) return [...defaultIds]
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return [...defaultIds]
    const valid = (parsed as unknown[]).filter(
      (id): id is string => typeof id === 'string' && defaultIds.includes(id),
    )
    const unique = Array.from(new Set(valid))
    const missing = defaultIds.filter((id) => !unique.includes(id))
    return [...unique, ...missing]
  } catch {
    return [...defaultIds]
  }
}

const HEAD_CELL_SX = {
  fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled',
  textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75,
} as const

export default function ReorderableTable<T>({
  columns,
  rows,
  rowKey,
  storageKey,
  leading,
  trailing,
  loading = false,
  loadingRows = 5,
  empty,
  onRowClick,
  footer,
  hint = 'Drag column headers to reorder · Swipe or scroll left / right',
}: ReorderableTableProps<T>) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  const defaultIds = useMemo(() => columns.map((column) => column.id), [columns])
  const [columnOrder, setColumnOrder] = useState<string[]>(() =>
    loadColumnOrder(storageKey, columns.map((column) => column.id)),
  )
  const [previewOrder, setPreviewOrder] = useState<string[] | null>(null)
  const [draggedColumn, setDraggedColumn] = useState<string | null>(null)
  const [dragOverColumn, setDragOverColumn] = useState<string | null>(null)
  const tableScrollRef = useRef<HTMLDivElement>(null)
  const dragSessionRef = useRef<ColumnDragSession | null>(null)
  const dragCleanupRef = useRef<(() => void) | null>(null)
  const columnAnimationsRef = useRef<Map<HTMLElement, Animation>>(new Map())

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(columnOrder))
    } catch {
      /* storage unavailable — order stays for this session */
    }
  }, [columnOrder, storageKey])

  useEffect(() => () => {
    dragCleanupRef.current?.()
    columnAnimationsRef.current.forEach((animation) => animation.cancel())
    columnAnimationsRef.current.clear()
    setColumnDragBodyState(false)
  }, [])

  const columnMap = useMemo(
    () => new Map(columns.map((column) => [column.id, column])),
    [columns],
  )
  const requestedOrder = previewOrder ?? columnOrder
  const orderedIds = [
    ...requestedOrder.filter((id) => columnMap.has(id)),
    ...columns.map((column) => column.id).filter((id) => !requestedOrder.includes(id)),
  ]
  const orderedColumns = orderedIds
    .map((id) => columnMap.get(id))
    .filter((column): column is ReorderableTableColumn<T> => Boolean(column))

  const draggedLabel = draggedColumn ? columnMap.get(draggedColumn)?.label ?? draggedColumn : null
  const draggedPosition = draggedColumn ? orderedIds.indexOf(draggedColumn) + 1 : 0
  const tableWidth =
    (leading?.width ?? 0) +
    orderedColumns.reduce((sum, column) => sum + column.width, 0) +
    (trailing?.width ?? 0)
  const columnCount = orderedColumns.length + (leading ? 1 : 0) + (trailing ? 1 : 0)
  const orderChanged =
    orderedIds.length !== defaultIds.length ||
    orderedIds.some((id, index) => id !== defaultIds[index])

  const scrollColumns = (direction: number) =>
    tableScrollRef.current?.scrollBy({ left: direction * 680, behavior: 'smooth' })

  // FLIP animation: columns that change position glide from their previous
  // visual x to the new layout x (header + every cell together) so live swaps
  // feel smooth instead of snapping. Reads are batched before writes to avoid
  // layout thrashing, and in-flight transforms are cancelled before measuring
  // the new layout (otherwise animated rects feed back into the deltas).
  const animateColumnReorder = (previousOrder: string[], nextOrder: string[]) => {
    const movedIds = nextOrder.filter((id, index) => previousOrder[index] !== id)
    if (!movedIds.length) return
    const movedSet = new Set(movedIds)
    const elements: HTMLElement[] = []
    tableScrollRef.current
      ?.querySelectorAll<HTMLElement>('thead th[data-col-id], tbody td[data-col-id]')
      .forEach((element) => {
        const id = element.dataset.colId
        if (id && movedSet.has(id)) elements.push(element)
      })
    const before = new Map<HTMLElement, number>()
    for (const element of elements) {
      before.set(element, element.getBoundingClientRect().left)
    }
    for (const element of elements) {
      const previousAnimation = columnAnimationsRef.current.get(element)
      if (previousAnimation) {
        previousAnimation.cancel()
        columnAnimationsRef.current.delete(element)
      }
    }
    flushSync(() => setPreviewOrder(nextOrder))
    const deltas = new Map<HTMLElement, number>()
    for (const element of elements) {
      const oldLeft = before.get(element)
      if (oldLeft === undefined) continue
      const delta = oldLeft - element.getBoundingClientRect().left
      if (Math.abs(delta) >= 0.5) deltas.set(element, delta)
    }
    for (const [element, delta] of deltas) {
      const animation = element.animate(
        [{ transform: `translateX(${delta}px)` }, { transform: 'translateX(0)' }],
        { duration: 240, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
      )
      columnAnimationsRef.current.set(element, animation)
      animation.onfinish = () => {
        columnAnimationsRef.current.delete(element)
      }
    }
  }

  const finishColumnDrag = (commit: boolean) => {
    const session = dragSessionRef.current
    if (!session) return
    setColumnDragBodyState(false)
    dragCleanupRef.current?.()
    dragCleanupRef.current = null
    dragSessionRef.current = null
    if (commit && session.started && session.currentOrder.join('|') !== session.startOrder.join('|')) {
      setColumnOrder(session.currentOrder)
    }
    setPreviewOrder(null)
    setDraggedColumn(null)
    setDragOverColumn(null)
  }

  const startColumnDrag = (event: ReactPointerEvent<HTMLTableCellElement>, columnId: string) => {
    if (event.button !== 0) return
    event.preventDefault()
    const widths = new Map(columns.map((column) => [column.id, column.width]))
    const startOrder = [...orderedIds]
    const session: ColumnDragSession = {
      id: columnId,
      startOrder,
      currentOrder: [...startOrder],
      startX: event.clientX,
      startY: event.clientY,
      started: false,
      scrollEl: tableScrollRef.current,
    }
    dragSessionRef.current = session

    const onMove = (moveEvent: PointerEvent) => {
      const current = dragSessionRef.current
      if (!current) return
      if (!current.started) {
        if (Math.hypot(moveEvent.clientX - current.startX, moveEvent.clientY - current.startY) < 5) return
        current.started = true
        setColumnDragBodyState(true)
        setPreviewOrder(current.startOrder)
        setDraggedColumn(current.id)
      }
      const scroller = current.scrollEl
      if (scroller) {
        const scrollerRect = scroller.getBoundingClientRect()
        if (moveEvent.clientX < scrollerRect.left + 56) scroller.scrollLeft -= 16
        else if (moveEvent.clientX > scrollerRect.right - 56) scroller.scrollLeft += 16
      }
      // Hit-test against LAYOUT geometry (table left + known column widths),
      // never against animated cell rects — getBoundingClientRect() includes
      // in-flight transforms, which would cause oscillation/flicker.
      const tableElement = scroller?.querySelector('table')
      if (!scroller || !tableElement) return
      const scrollerRect = scroller.getBoundingClientRect()
      const tableRect = tableElement.getBoundingClientRect()
      const leadingWidth = leading?.width ?? 0
      const trailingWidth = trailing?.width ?? 0
      let targetId: string | null = null
      if (trailing && moveEvent.clientX > scrollerRect.right - trailingWidth) {
        targetId = '__end__'
      } else if (moveEvent.clientX >= (leading ? scrollerRect.left + leadingWidth : scrollerRect.left)) {
        let columnLeft = tableRect.left + leadingWidth
        let matched = false
        for (const id of current.currentOrder) {
          const width = widths.get(id) ?? 0
          if (moveEvent.clientX >= columnLeft && moveEvent.clientX < columnLeft + width) {
            targetId = id
            matched = true
            break
          }
          columnLeft += width
        }
        if (!matched && !trailing && moveEvent.clientX >= columnLeft) targetId = '__end__'
      }
      if (!targetId || targetId === current.id) return
      if (targetId === '__end__') {
        if (current.currentOrder[current.currentOrder.length - 1] === current.id) return
        const previous = current.currentOrder
        const next = [...previous.filter((id) => id !== current.id), current.id]
        current.currentOrder = next
        animateColumnReorder(previous, next)
        setDragOverColumn('__end__')
        return
      }
      if (!current.currentOrder.includes(targetId)) return
      const sourceIndex = current.currentOrder.indexOf(current.id)
      const targetIndex = current.currentOrder.indexOf(targetId)
      if (sourceIndex === targetIndex) return
      const previous = current.currentOrder
      const next = [...previous]
      next[sourceIndex] = targetId
      next[targetIndex] = current.id
      current.currentOrder = next
      animateColumnReorder(previous, next)
      setDragOverColumn(targetId)
    }
    const onUp = () => finishColumnDrag(true)
    const onCancel = () => finishColumnDrag(false)
    const onKeyDown = (keyEvent: KeyboardEvent) => {
      if (keyEvent.key === 'Escape') finishColumnDrag(false)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onCancel)
    window.addEventListener('keydown', onKeyDown)
    dragCleanupRef.current = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onCancel)
      window.removeEventListener('keydown', onKeyDown)
    }
  }

  const headerDropMarker = (isDragged: boolean): SystemStyleObject | undefined => {
    if (!draggedColumn) return undefined
    return isDragged
      ? {
          content: '""', position: 'absolute', left: -1, top: 4, bottom: 4, width: 5,
          borderRadius: 4, background: theme.palette.primary.main,
          boxShadow: `0 0 12px ${theme.palette.primary.main}`,
        }
      : {
          content: '""', position: 'absolute', left: -1, top: 9, bottom: 9, width: 2,
          borderRadius: 2, borderLeft: `2px dashed ${alpha(theme.palette.primary.main, 0.55)}`,
        }
  }

  return (
    <Box component="div" sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <Box sx={{
        borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border,
        overflow: 'hidden', flex: 1, display: 'flex', flexDirection: 'column',
        bgcolor: 'background.paper',
      }}>
        <Box sx={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1,
          px: 2, py: 1, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, flexWrap: 'wrap',
        }}>
          <Typography variant="caption" color="text.secondary">{hint}</Typography>
          <Stack direction="row" spacing={0.5} alignItems="center">
            {orderChanged && (
              <Button
                size="small"
                variant="text"
                onClick={() => setColumnOrder([...defaultIds])}
                sx={{ textTransform: 'none', fontSize: '0.75rem' }}
              >
                Reset order
              </Button>
            )}
            <IconButton size="small" aria-label="Scroll columns left" onClick={() => scrollColumns(-1)}>
              <ChevronLeft size={16} />
            </IconButton>
            <IconButton size="small" aria-label="Scroll columns right" onClick={() => scrollColumns(1)}>
              <ChevronRight size={16} />
            </IconButton>
          </Stack>
        </Box>
        {draggedColumn && (
          <Box sx={{
            position: 'fixed', top: 76, left: '50%', transform: 'translateX(-50%)', zIndex: 1500,
            px: 1.75, py: 0.85, borderRadius: 2.5,
            bgcolor: isDark ? 'rgba(18,18,18,0.78)' : 'rgba(255,255,255,0.82)',
            backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)',
            border: '1px solid', borderColor: alpha(theme.palette.primary.main, 0.4),
            boxShadow: `0 10px 28px ${alpha(theme.palette.primary.main, 0.18)}`,
            display: 'flex', alignItems: 'center', gap: 0.75, pointerEvents: 'none',
          }}>
            <GripVertical size={14} />
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 0.2 }}>
              Moving “{draggedLabel}” → column {draggedPosition} of {orderedIds.length} — release to place
            </Typography>
          </Box>
        )}
        <TableContainer
          ref={tableScrollRef}
          sx={{
            flex: 1, overflowX: 'auto', WebkitOverflowScrolling: 'touch', scrollBehavior: 'smooth',
            '& .MuiTableCell-head': { position: 'sticky', top: 0, zIndex: 1, backgroundColor: headerBg },
          }}
        >
          <Table size="small" sx={{
            minWidth: tableWidth,
            tableLayout: 'fixed',
            '& .MuiTableCell-root': { px: 1 },
            '& .MuiTableCell-head': { borderRight: '1px solid', borderColor: border },
            '& .MuiTableCell-head:last-child': { borderRight: 'none' },
          }}>
            <colgroup>
              {leading && <col style={{ width: leading.width }} />}
              {orderedColumns.map((column) => (
                <col key={column.id} style={{ width: column.width }} />
              ))}
              {trailing && <col style={{ width: trailing.width }} />}
            </colgroup>
            <TableHead sx={{ bgcolor: headerBg }}>
              <TableRow>
                {leading && (
                  <TableCell sx={{ ...HEAD_CELL_SX, left: 0, zIndex: 3 }}>{leading.header}</TableCell>
                )}
                {orderedColumns.map((column) => (
                  <TableCell
                    key={column.id}
                    data-col-id={column.id}
                    title={`${column.label} — drag to move`}
                    onPointerDown={(event) => startColumnDrag(event, column.id)}
                    sx={{
                      ...HEAD_CELL_SX,
                      cursor: draggedColumn === column.id ? 'grabbing' : 'grab',
                      userSelect: 'none',
                      whiteSpace: 'nowrap',
                      touchAction: 'none',
                      transition: 'box-shadow 0.15s ease, background-color 0.15s ease',
                      bgcolor: draggedColumn && column.id === draggedColumn
                        ? alpha(theme.palette.primary.main, isDark ? 0.2 : 0.08)
                        : undefined,
                      boxShadow: draggedColumn && column.id === draggedColumn
                        ? `inset 3px 0 0 ${theme.palette.primary.main}, 0 10px 24px ${alpha(theme.palette.primary.main, 0.14)}`
                        : undefined,
                      '&::before': headerDropMarker(column.id === draggedColumn),
                    }}
                  >
                    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.4 }}>
                      <GripVertical size={11} style={{ opacity: 0.55, flexShrink: 0 }} />
                      {column.label}
                    </Box>
                  </TableCell>
                ))}
                {trailing && (
                  <TableCell
                    align="right"
                    data-col-id="__end__"
                    sx={{
                      ...HEAD_CELL_SX,
                      position: 'sticky',
                      right: 0,
                      bgcolor: draggedColumn && dragOverColumn === '__end__'
                        ? alpha(theme.palette.primary.main, isDark ? 0.2 : 0.08)
                        : headerBg,
                      zIndex: 2,
                      transition: 'background-color 0.16s ease, box-shadow 0.16s ease',
                      boxShadow: draggedColumn && dragOverColumn === '__end__'
                        ? `inset 3px 0 0 ${theme.palette.primary.main}, 0 10px 24px ${alpha(theme.palette.primary.main, 0.14)}`
                        : undefined,
                      '&::before': headerDropMarker(dragOverColumn === '__end__'),
                    }}
                  >
                    {trailing.header}
                  </TableCell>
                )}
              </TableRow>
            </TableHead>
            <TableBody sx={{ transition: 'opacity 0.18s ease', opacity: draggedColumn ? 0.92 : 1 }}>
              {loading && (
                <TableRow>
                  <TableCell colSpan={columnCount} sx={{ p: 0 }}>
                    <TableSkeleton rows={loadingRows} columns={columnCount} />
                  </TableCell>
                </TableRow>
              )}
              {!loading && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={columnCount}>{empty}</TableCell>
                </TableRow>
              )}
              {!loading && rows.map((row) => (
                <TableRow
                  key={rowKey(row)}
                  hover
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  sx={{
                    cursor: onRowClick ? 'pointer' : undefined,
                    '&:last-child td': { borderBottom: 'none' },
                    transition: 'background-color 0.15s ease',
                  }}
                >
                  {leading && (
                    <TableCell sx={{
                      py: 1.5, position: 'sticky', left: 0, bgcolor: 'background.paper', zIndex: 1,
                    }}>
                      {leading.render(row)}
                    </TableCell>
                  )}
                  {orderedColumns.map((column) => (
                    <TableCell key={column.id} data-col-id={column.id} sx={{ py: 1.5 }}>
                      {column.render(row)}
                    </TableCell>
                  ))}
                  {trailing && (
                    <TableCell align="right" sx={{
                      py: 1.5, whiteSpace: 'nowrap', position: 'sticky', right: 0,
                      bgcolor: 'background.paper', zIndex: 1,
                      boxShadow: '-8px 0 12px -8px rgba(0,0,0,0.18)',
                    }}>
                      {trailing.render(row)}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        {footer}
      </Box>
    </Box>
  )
}
