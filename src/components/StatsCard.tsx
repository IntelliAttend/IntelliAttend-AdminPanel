import React from 'react'
import { Box, Card, CardContent, Typography, useTheme, Skeleton, alpha } from '@mui/material'

interface StatsCardProps {
  title: string
  value: string | number
  icon: React.ReactNode
  trend?: 'up' | 'down' | string
  trendValue?: string
  color?: string
  loading?: boolean
  onClick?: () => void
  chart?: React.ReactNode
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  icon,
  trend,
  trendValue,
  color,
  loading,
  onClick,
  chart
}) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const cardColor = color || '#0d9488'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  if (loading) {
    return (
      <Card sx={{ height: '100%', borderRadius: '14px', border: '1px solid', borderColor: border, boxShadow: 'none' }}>
        <CardContent sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
            <Skeleton variant="circular" width={32} height={32} />
            <Skeleton variant="text" width={40} height={20} />
          </Box>
          <Skeleton variant="text" width="50%" height={16} />
          <Skeleton variant="text" height={32} width="40%" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card
      onClick={onClick}
      sx={{
        height: '100%',
        minWidth: 0,
        borderRadius: '14px',
        border: '1px solid',
        borderColor: border,
        boxShadow: 'none',
        bgcolor: isDark ? '#121212' : '#ffffff',
        transition: 'all 0.18s ease-in-out',
        display: 'flex',
        flexDirection: 'column',
        ...(onClick && {
          cursor: 'pointer',
          '&:hover': {
            borderColor: cardColor,
            bgcolor: isDark ? '#18181b' : '#fafafa',
            transform: 'translateY(-2px)'
          }
        })
      }}
    >
      <CardContent sx={{ p: 2, '&:last-child': { pb: 2 }, display: 'flex', flexDirection: 'column', height: '100%' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: '10px',
              bgcolor: alpha(cardColor, 0.12),
              color: cardColor,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              '& > svg': { width: 16, height: 16 }
            }}
          >
            {icon}
          </Box>

          {trendValue && (
            <Typography
              variant="caption"
              sx={{
                color: trend === 'up' ? '#10b981' : '#ef4444',
                fontWeight: 600,
                fontSize: '0.68rem',
                bgcolor: trend === 'up' ? alpha('#10b981', 0.1) : alpha('#ef4444', 0.1),
                px: 1,
                py: 0.25,
                borderRadius: 1.5,
              }}
            >
              {trendValue}
            </Typography>
          )}
        </Box>

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', width: '100%', mt: 'auto' }}>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, mb: 0.25, display: 'block', fontSize: '0.72rem' }} noWrap>
              {title}
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700, color: 'text.primary', letterSpacing: '-0.02em', fontSize: '1.25rem', lineHeight: 1.1 }} noWrap>
              {value}
            </Typography>
          </Box>

          {chart && (
            <Box sx={{ width: 68, height: 36, display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end', flexShrink: 0 }}>
              {chart}
            </Box>
          )}
        </Box>
      </CardContent>
    </Card>
  )
}
