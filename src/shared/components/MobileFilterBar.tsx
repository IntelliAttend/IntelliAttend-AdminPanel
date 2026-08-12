import React, { useState } from 'react'
import { Box, Button, Drawer, Typography, IconButton, Badge, Stack, useTheme, alpha } from '@mui/material'
import { Filter, X } from 'lucide-react'

interface MobileFilterBarProps {
  children: React.ReactNode
  activeFilterCount?: number
  onClearFilters?: () => void
}

export const MobileFilterBar: React.FC<MobileFilterBarProps> = ({
  children,
  activeFilterCount = 0,
  onClearFilters,
}) => {
  const theme = useTheme()
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <>
      {/* Desktop / Tablet Filters (sm and above) */}
      <Box sx={{ display: { xs: 'none', sm: 'block' }, mb: 2 }}>
        {children}
      </Box>

      {/* Mobile Filter Trigger Bar (xs only) */}
      <Box
        sx={{
          display: { xs: 'flex', sm: 'none' },
          alignItems: 'center',
          justifyContent: 'space-between',
          mb: 2,
          p: 1.5,
          borderRadius: 2,
          bgcolor: alpha(theme.palette.primary.main, 0.04),
          border: `1px solid ${alpha(theme.palette.divider, 0.5)}`,
        }}
      >
        <Button
          variant="outlined"
          size="small"
          startIcon={
            <Badge badgeContent={activeFilterCount} color="primary">
              <Filter size={16} />
            </Badge>
          }
          onClick={() => setDrawerOpen(true)}
          sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
        >
          Filters {activeFilterCount > 0 ? `(${activeFilterCount})` : ''}
        </Button>

        {activeFilterCount > 0 && onClearFilters && (
          <Button
            size="small"
            color="secondary"
            onClick={onClearFilters}
            sx={{ textTransform: 'none', fontSize: '0.75rem' }}
          >
            Clear all
          </Button>
        )}
      </Box>

      {/* Mobile Bottom Sheet Drawer for Filters */}
      <Drawer
        anchor="bottom"
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        PaperProps={{
          sx: {
            borderTopLeftRadius: 16,
            borderTopRightRadius: 16,
            p: 3,
            maxHeight: '80vh',
          },
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="h6" fontWeight={700}>
            Filter Options
          </Typography>
          <IconButton size="small" onClick={() => setDrawerOpen(false)}>
            <X size={20} />
          </IconButton>
        </Box>

        <Stack spacing={2} sx={{ mb: 3 }}>
          {children}
        </Stack>

        <Button
          variant="contained"
          fullWidth
          size="large"
          onClick={() => setDrawerOpen(false)}
          sx={{ borderRadius: 2.5, fontWeight: 700 }}
        >
          Apply Filters
        </Button>
      </Drawer>
    </>
  )
}
