import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Typography,
} from '@mui/material'
import { apiErrorMessage } from '../utils/apiErrorMessage'

export interface KitchenColumn<T> {
  key: string
  label: string
  render?: (row: T) => ReactNode
  align?: 'left' | 'center' | 'right'
  width?: number | string
}

interface KitchenTableProps<T> {
  rows: T[]
  columns: KitchenColumn<T>[]
  rowKey: (row: T) => string
  loading?: boolean
  error?: unknown
  onRetry?: () => void
  retrying?: boolean
  emptyText?: string
  pageSize?: number
}

export function KitchenTable<T>({
  rows,
  columns,
  rowKey,
  loading = false,
  error,
  onRetry,
  retrying = false,
  emptyText = 'No records yet.',
  pageSize = 10,
}: KitchenTableProps<T>) {
  const [page, setPage] = useState(0)
  const [perPage, setPerPage] = useState(pageSize)
  const pageCount = Math.max(1, Math.ceil(rows.length / perPage))
  const safePage = Math.min(page, pageCount - 1)
  const visible = rows.slice(safePage * perPage, safePage * perPage + perPage)
  const colSpan = Math.max(1, columns.length)

  return (
    <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
      <TableContainer>
        <Table size="small">
          <TableHead>
            <TableRow>
              {columns.map((column) => (
                <TableCell
                  key={column.key}
                  align={column.align}
                  width={column.width}
                  sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
                >
                  {column.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading && (
              <TableRow>
                <TableCell colSpan={colSpan} align="center" sx={{ py: 4 }}>
                  Loading…
                </TableCell>
              </TableRow>
            )}
            {!loading && Boolean(error) && (
              <TableRow>
                <TableCell colSpan={colSpan} align="center" sx={{ py: 4 }}>
                  <Alert
                    severity="error"
                    sx={{ maxWidth: 520, mx: 'auto' }}
                    action={onRetry ? (
                      <Button color="inherit" size="small" onClick={onRetry} disabled={retrying}>
                        {retrying ? 'Retrying…' : 'Retry'}
                      </Button>
                    ) : undefined}
                  >
                    {apiErrorMessage(error)}
                  </Alert>
                </TableCell>
              </TableRow>
            )}
            {!loading && !error && visible.length === 0 && (
              <TableRow>
                <TableCell colSpan={colSpan} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                  {emptyText}
                </TableCell>
              </TableRow>
            )}
            {!loading && !error && visible.map((row) => (
              <TableRow key={rowKey(row)} hover>
                {columns.map((column) => (
                  <TableCell key={column.key} align={column.align}>
                    {column.render
                      ? column.render(row)
                      : String((row as Record<string, unknown>)[column.key] ?? '—')}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      <TablePagination
        component="div"
        count={rows.length}
        page={safePage}
        onPageChange={(_, next) => setPage(next)}
        rowsPerPage={perPage}
        onRowsPerPageChange={(event) => {
          setPerPage(Number(event.target.value))
          setPage(0)
        }}
        rowsPerPageOptions={[10, 25, 50, 100]}
        size="small"
      />
    </Paper>
  )
}

interface PageHeaderProps {
  title: string
  subtitle?: string
  actions?: ReactNode
}

export function PageHeader({ title, subtitle, actions }: PageHeaderProps) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 3, flexWrap: 'wrap' }}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      {actions && <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>{actions}</Box>}
    </Box>
  )
}

const STATUS_COLORS: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info' | 'primary'> = {
  DRAFT: 'default',
  SUBMITTED: 'info',
  APPROVED: 'success',
  CONFIRMED: 'success',
  POSTED: 'success',
  PUBLISHED: 'success',
  LOCKED: 'warning',
  REJECTED: 'error',
  RETIRED: 'error',
  ACTIVE: 'success',
  INACTIVE: 'default',
}

export function StatusChip({ status }: { status?: string | null }) {
  const value = status || '—'
  return <Chip size="small" label={value} color={STATUS_COLORS[value] || 'default'} />
}

export function NumberCell({ value, suffix }: { value?: number | null; suffix?: string }) {
  if (value === undefined || value === null) return <>—</>
  const formatted = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 3 }).format(value)
  return <>{suffix ? `${formatted} ${suffix}` : formatted}</>
}
