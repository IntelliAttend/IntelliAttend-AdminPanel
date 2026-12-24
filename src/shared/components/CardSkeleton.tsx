/** Shape-matched skeleton placeholders for card bodies and tables. */
import { Box, Skeleton, Stack } from '@mui/material'

interface CardSkeletonProps {
  rows?: number
  height?: number
}

export function CardSkeleton({ rows = 4, height }: CardSkeletonProps) {
  return (
    <Stack spacing={1.5} sx={{ py: 0.5 }} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Box
          key={i}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            p: 1.5,
            borderRadius: 2,
            border: '1px solid',
            borderColor: 'divider',
            height: height,
          }}
        >
          <Skeleton variant="rounded" width={32} height={32} />
          <Box sx={{ flex: 1 }}>
            <Skeleton variant="text" sx={{ width: '52%', height: 16 }} />
            <Skeleton variant="text" sx={{ width: '30%', height: 12 }} />
          </Box>
          <Skeleton variant="text" sx={{ width: 56, height: 20 }} />
        </Box>
      ))}
    </Stack>
  )
}

export function TableSkeleton({ rows = 5, columns = 6 }: { rows?: number; columns?: number }) {
  return (
    <Stack spacing={0} aria-busy="true" aria-label="Loading">
      <Box sx={{ display: 'flex', gap: 2, px: 2, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
        {Array.from({ length: columns }).map((_, i) => <Skeleton key={i} variant="text" sx={{ flex: 1, height: 20 }} />)}
      </Box>
      {Array.from({ length: rows }).map((_, r) => (
        <Box key={r} sx={{ display: 'flex', gap: 2, px: 2, py: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}>
          {Array.from({ length: columns }).map((_, c) => <Skeleton key={c} variant="text" sx={{ flex: 1, height: 18 }} />)}
        </Box>
      ))}
    </Stack>
  )
}

export default CardSkeleton
