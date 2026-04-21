import { Skeleton, Box } from '@mui/material';

export const TableSkeleton = () => (
  <Box sx={{ width: '100%', mt: 2 }}>
    <Skeleton variant="rectangular" height={50} sx={{ mb: 1, borderRadius: 1 }} />
    <Skeleton variant="rectangular" height={400} sx={{ borderRadius: 2 }} />
  </Box>
);

export const ChartSkeleton = () => (
  <Box sx={{ width: '100%', height: 350, display: 'flex', alignItems: 'flex-end', gap: 2, p: 2 }}>
    <Skeleton variant="rectangular" width="15%" height="40%" />
    <Skeleton variant="rectangular" width="15%" height="70%" />
    <Skeleton variant="rectangular" width="15%" height="50%" />
    <Skeleton variant="rectangular" width="15%" height="90%" />
    <Skeleton variant="rectangular" width="15%" height="60%" />
  </Box>
);
