import React from 'react'
import { Box, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Tooltip, Typography, alpha, useTheme } from '@mui/material'
import { Clock, Trash2 } from 'lucide-react'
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

  return (
    <Box sx={{ px: 1.5, pt: 1.25, pb: 0.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: collapsed ? 'center' : 'space-between', px: 1, pb: 0.5 }}>
        {collapsed ? (
          <Tooltip title="Recently viewed" placement="right">
            <Clock size={15} color={brandTeal} />
          </Tooltip>
        ) : (
          <>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
              <Clock size={13} color={brandTeal} />
              <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: '0.08em', color: 'text.secondary' }}>
                RECENTS
              </Typography>
            </Box>
            <Tooltip title="Clear recents">
              <IconButton size="small" onClick={onClear} aria-label="Clear recents" sx={{ p: 0.25 }}>
                <Trash2 size={12} />
              </IconButton>
            </Tooltip>
          </>
        )}
      </Box>
      <List component="div" disablePadding sx={{ maxHeight: collapsed ? 180 : 200, overflowY: 'auto' }}>
        {entries.map((entry) => {
          const isActive = activePath === entry.path
          const button = (
            <ListItemButton
              key={entry.path}
              onClick={() => onNavigate(entry.path)}
              aria-label={`Recent: ${entry.label}`}
              sx={{
                borderRadius: 2,
                px: collapsed ? 1 : 1.3,
                py: 0.45,
                justifyContent: collapsed ? 'center' : 'flex-start',
                bgcolor: isActive ? alpha(brandTeal, 0.1) : 'transparent',
                '&:hover': { bgcolor: alpha(brandTeal, 0.08) },
              }}
            >
              <ListItemIcon sx={{ minWidth: collapsed ? 0 : 26, color: isActive ? brandTeal : 'text.secondary', '& svg': { width: 15, height: 15 } }}>
                {iconForPath(entry.path)}
              </ListItemIcon>
              {!collapsed && (
                <ListItemText
                  primary={entry.label}
                  primaryTypographyProps={{ noWrap: true, fontSize: '0.78rem', fontWeight: isActive ? 600 : 500 }}
                />
              )}
            </ListItemButton>
          )
          return collapsed ? (
            <Tooltip key={entry.path} title={entry.label} placement="right">{button}</Tooltip>
          ) : button
        })}
      </List>
    </Box>
  )
}
