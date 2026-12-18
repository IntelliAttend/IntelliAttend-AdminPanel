import React from 'react'
import { Box, Card, Typography, Stack, Pagination, useTheme, alpha } from '@mui/material'
import { DataGrid, type DataGridProps } from '@mui/x-data-grid'

interface RenderMobileCardProps<T> {
  row: T
  onClick?: () => void
}

interface ResponsiveDataContainerProps<T extends { id: string | number }> extends Omit<DataGridProps, 'rows'> {
  rows: T[]
  renderMobileCard: (props: RenderMobileCardProps<T>) => React.ReactNode
  onRowClickNav?: (row: T) => void
  containerHeight?: number | string
}

export function ResponsiveDataContainer<T extends { id: string | number }>({
  rows,
  columns,
  renderMobileCard,
  onRowClickNav,
  containerHeight = 650,
  ...dataGridProps
}: ResponsiveDataContainerProps<T>) {
  const theme = useTheme()
  const [mobilePage, setMobilePage] = React.useState(1)
  const mobilePageSize = 10

  const totalMobilePages = Math.ceil(rows.length / mobilePageSize)
  const paginatedMobileRows = React.useMemo(() => {
    const start = (mobilePage - 1) * mobilePageSize
    return rows.slice(start, start + mobilePageSize)
  }, [rows, mobilePage])

  return (
    <>
      {/* Desktop & Tablet DataGrid View (sm and above) */}
      <Box
        sx={{
          display: { xs: 'none', sm: 'block' },
          height: containerHeight,
          width: '100%',
          position: 'relative',
        }}
      >
        <DataGrid
          rows={rows}
          columns={columns}
          {...dataGridProps}
          sx={{
            border: 'none',
            '& .MuiDataGrid-row': { cursor: onRowClickNav ? 'pointer' : 'default' },
            '& .MuiDataGrid-columnHeaders': {
              bgcolor: alpha(theme.palette.text.primary, 0.03),
              borderBottom: `1px solid ${theme.palette.divider}`,
            },
            // QE-014: visible focus instead of suppressing the outline.
            '& .MuiDataGrid-cell:focus': {
              outline: `2px solid ${theme.palette.primary.main}`,
              outlineOffset: -2,
            },
            ...dataGridProps.sx,
          }}
        />
      </Box>

      {/* Mobile Card List View (xs only) */}
      <Box sx={{ display: { xs: 'block', sm: 'none' }, width: '100%' }}>
        {rows.length === 0 ? (
          <Card sx={{ p: 4, textAlign: 'center', borderRadius: 3 }}>
            <Typography variant="body2" color="text.secondary">
              No records found.
            </Typography>
          </Card>
        ) : (
          <Stack spacing={1.5}>
            {paginatedMobileRows.map((row) => (
              <Box
                key={row.id}
                onClick={() => onRowClickNav?.(row)}
                // QE-014: keyboard-operable when the card is actionable.
                {...(onRowClickNav
                  ? {
                      role: 'button',
                      tabIndex: 0,
                      'aria-label': 'View details',
                      onKeyDown: (e: React.KeyboardEvent) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onRowClickNav(row)
                        }
                      },
                    }
                  : {})}
                sx={{ cursor: onRowClickNav ? 'pointer' : 'default' }}
              >
                {renderMobileCard({ row, onClick: () => onRowClickNav?.(row) })}
              </Box>
            ))}

            {totalMobilePages > 1 && (
              <Box sx={{ display: 'flex', justifyContent: 'center', pt: 2, pb: 1 }}>
                <Pagination
                  count={totalMobilePages}
                  page={mobilePage}
                  onChange={(_, p) => setMobilePage(p)}
                  size="small"
                  color="primary"
                />
              </Box>
            )}
          </Stack>
        )}
      </Box>
    </>
  )
}
