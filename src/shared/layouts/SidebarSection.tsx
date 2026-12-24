import React from 'react'
import { Box, Collapse, List, ListItemButton, ListItemIcon, ListItemText, Tooltip, useTheme } from '@mui/material'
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

export default function SidebarSection({
  title, items, open, onToggle, onNavigate, collapsed,
}: Props) {
  const theme = useTheme()
  const color = theme.palette.mode === 'dark' ? '#9ca3af' : '#374151'
  const icon = items[0]?.icon

  const header = (
    <ListItemButton
      onClick={onToggle}
      aria-label={`Toggle ${title} section`}
      aria-expanded={open}
      sx={{
        borderRadius: 2,
        px: collapsed ? 1 : 1.8,
        py: 0.9,
        justifyContent: collapsed ? 'center' : 'space-between',
        color,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        {icon && (
          <Box sx={{ display: 'flex', alignItems: 'center', '& svg': { width: 18, height: 18, strokeWidth: 1.8 } }}>
            {icon}
          </Box>
        )}
        {!collapsed && (
          <ListItemText
            primary={title}
            primaryTypographyProps={{ fontWeight: 500, variant: 'body2', fontSize: '0.86rem', letterSpacing: '-0.01em' }}
          />
        )}
      </Box>
      {!collapsed && (open ? <ChevronDown size={16} /> : <ChevronRight size={16} />)}
    </ListItemButton>
  )

  return (
    <Box sx={{ mb: 0.25 }}>
      {collapsed ? <Tooltip title={title} placement="right">{header}</Tooltip> : header}
      <Collapse in={open || collapsed} timeout="auto" unmountOnExit>
        <List component="div" disablePadding sx={{ pl: collapsed ? 0 : 2.5 }}>
          {items.map((item) => (
            <ListItemButton
              key={item.path}
              component="a"
              href={item.path}
              onClick={(e: React.MouseEvent) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
                e.preventDefault()
                onNavigate(item.path)
              }}
              aria-label={item.text}
              sx={{ borderRadius: 2, px: collapsed ? 1 : 1.8, py: 0.9, justifyContent: collapsed ? 'center' : 'flex-start', color }}
            >
              {item.icon && (
                <ListItemIcon sx={{ minWidth: collapsed ? 0 : 34, color, '& svg': { width: 18, height: 18, strokeWidth: 1.8 } }}>
                  {item.icon}
                </ListItemIcon>
              )}
              {!collapsed && (
                <ListItemText
                  primary={item.text}
                  primaryTypographyProps={{ fontWeight: 500, variant: 'body2', fontSize: '0.86rem', letterSpacing: '-0.01em' }}
                />
              )}
            </ListItemButton>
          ))}
        </List>
      </Collapse>
    </Box>
  )
}
