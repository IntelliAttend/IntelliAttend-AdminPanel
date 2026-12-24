import React from 'react'
import { Box, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Tooltip, useTheme } from '@mui/material'
import { Clock, Trash2 } from 'lucide-react'
import { alpha } from '@mui/material'
import { type RecentEntry } from '../lib/navRecents'

interface Props {
  entries: RecentEntry[]
  iconForPath: (path: string) => React.ReactNode
  onNavigate: (path: string) => void
  onClear: () => void
  collapsed: boolean
  activePath: string
}

const brandTeal = '#0d9488'

export default function RecentsPanel({ entries, iconForPath, onNavigate, onClear, collapsed, activePath }: Props) {
  const theme = useTheme()
  if (!entries.length) return null
  const isDark = theme.palette.mode === 'dark'
  const color = isDark ? '#9ca3af' : '#374151'
  const activeColor = isDark ? '#5EEAD4' : '#0d9488'
  const activeBg = isDark ? '#132F2C' : alpha('#0d9488', 0.06)
  const hoverBg = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)'

  return (
    <Box sx={{ px: 1.5, pt: 1.25, pb: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', px: 1.8, py: 0.9 }}>
        {collapsed ? (
          <Tooltip title="RECENTS" placement="right"><Clock size={16} color={color} /></Tooltip>
        ) : (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, color }}>
              <Clock size={16} />
              <span style={{ fontWeight: 500, fontSize: '0.86rem', letterSpacing: '-0.01em' }}>RECENTS</span>
            </Box>
            <Tooltip title="Clear recents">
              <IconButton size="small" onClick={onClear} aria-label="Clear recents" sx={{ p: 0.25, color }}>
                <Trash2 size={14} />
              </IconButton>
            </Tooltip>
          </>
        )}
      </Box>
      <List component="div" disablePadding sx={{ maxHeight: 240, overflowY: 'auto' }}>
        {entries.map((entry) => {
          const active = activePath === entry.path
          const button = (
            <ListItemButton
              key={entry.path}
              onClick={() => onNavigate(entry.path)}
              aria-label={`Recent: ${entry.label}`}
              sx={{
                borderRadius: 2,
                px: collapsed ? 1 : 1.8,
                py: 0.9,
                justifyContent: collapsed ? 'center' : 'flex-start',
                color: active ? activeColor : color,
                bgcolor: active ? activeBg : 'transparent',
                '&:hover': { bgcolor: hoverBg },
              }}
            >
              <ListItemIcon sx={{ minWidth: collapsed ? 0 : 34, color: active ? activeColor : color, '& svg': { width: 18, height: 18, strokeWidth: 1.8 } }}>
                {iconForPath(entry.path)}
              </ListItemIcon>
              {!collapsed && (
                <ListItemText primary={entry.label} primaryTypographyProps={{ fontWeight: 500, variant: 'body2', fontSize: '0.86rem', letterSpacing: '-0.01em' }} />
              )}
            </ListItemButton>
          )
          return collapsed ? <Tooltip key={entry.path} title={entry.label} placement="right">{button}</Tooltip> : button
        })}
      </List>
    </Box>
  )
}
