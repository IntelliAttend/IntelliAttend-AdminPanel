import React from 'react'
import {
  Box, Collapse, List, ListItemButton, ListItemIcon, ListItemText,
  Tooltip, Typography, alpha, useTheme,
} from '@mui/material'
import { ChevronDown, ChevronRight } from 'lucide-react'

export interface SidebarRoute {
  path: string
  text: string
  group?: string
  icon?: React.ReactNode
}

interface Props {
  title: string
  items: SidebarRoute[]
  open: boolean
  onToggle: () => void
  isActive: (path: string) => boolean
  onNavigate: (path: string) => void
  collapsed: boolean
}

const brandTeal = '#0d9488'

export default function SidebarSection({
  title, items, open, onToggle, isActive, onNavigate, collapsed,
}: Props) {
  const theme = useTheme()
  const sectionActive = items.some((i) => isActive(i.path))
  const icon = items[0]?.icon

  const header = (
    <ListItemButton
      onClick={onToggle}
      aria-label={`Toggle ${title} section`}
      aria-expanded={open}
      sx={{
        borderRadius: 2,
        px: collapsed ? 1 : 1.5,
        py: 0.7,
        justifyContent: collapsed ? 'center' : 'space-between',
        color: sectionActive ? brandTeal : 'text.primary',
        bgcolor: sectionActive && collapsed ? alpha(brandTeal, 0.12) : 'transparent',
        '&:hover': { bgcolor: alpha(brandTeal, 0.06) },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
        {icon && (
          <Box sx={{ display: 'flex', alignItems: 'center', color: sectionActive ? brandTeal : 'text.secondary', '& svg': { width: 17, height: 17, strokeWidth: 2 } }}>
            {icon}
          </Box>
        )}
        {!collapsed && (
          <Typography
            variant="caption"
            noWrap
            sx={{ fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: sectionActive ? brandTeal : 'text.secondary' }}
          >
            {title}
          </Typography>
        )}
      </Box>
      {!collapsed && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Typography variant="caption" sx={{ fontSize: '0.66rem', fontWeight: 700, color: 'text.secondary', bgcolor: alpha(theme.palette.divider, 0.25), borderRadius: 1, px: 0.6 }}>
            {items.length}
          </Typography>
          {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </Box>
      )}
    </ListItemButton>
  )

  return (
    <Box sx={{ mb: 0.25 }}>
      {collapsed ? <Tooltip title={title} placement="right">{header}</Tooltip> : header}
      <Collapse in={open || collapsed} timeout="auto" unmountOnExit>
        <List component="div" disablePadding sx={{ pl: collapsed ? 0 : 1.5, borderLeft: collapsed ? 'none' : `2px solid ${alpha(brandTeal, 0.22)}`, ml: collapsed ? 0 : 1.8 }}>
          {items.map((item) => {
            const active = isActive(item.path)
            const button = (
              <ListItemButton
                key={item.path}
                component="a"
                href={item.path}
                onClick={(e: React.MouseEvent) => {
                  // Let react-router handle same-host links without a full reload.
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                  e.preventDefault()
                  onNavigate(item.path)
                }}
                aria-label={item.text}
                sx={{
                  borderRadius: 2,
                  px: collapsed ? 1 : 1.6,
                  py: 0.6,
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  mb: 0.2,
                  bgcolor: active ? alpha(brandTeal, 0.1) : 'transparent',
                  color: active ? brandTeal : (theme.palette.mode === 'dark' ? '#cbd5e1' : '#334155'),
                  '&:hover': { bgcolor: active ? alpha(brandTeal, 0.12) : alpha(theme.palette.divider, 0.08) },
                }}
              >
                {item.icon && (
                  <ListItemIcon sx={{ minWidth: collapsed ? 0 : 32, color: active ? brandTeal : 'text.secondary', '& svg': { width: 17, height: 17, strokeWidth: active ? 2.2 : 1.8 } }}>
                    {item.icon}
                  </ListItemIcon>
                )}
                {!collapsed && (
                  <ListItemText
                    primary={item.text}
                    primaryTypographyProps={{ fontWeight: active ? 600 : 500, variant: 'body2', fontSize: '0.84rem', letterSpacing: '-0.01em' }}
                  />
                )}
              </ListItemButton>
            )
            return collapsed ? <Tooltip key={item.path} title={item.text} placement="right">{button}</Tooltip> : button
          })}
        </List>
      </Collapse>
    </Box>
  )
}
