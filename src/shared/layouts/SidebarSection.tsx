import React from 'react'
import { Box, Collapse, List, ListItemButton, ListItemIcon, ListItemText, Tooltip, alpha, useTheme } from '@mui/material'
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
  const color = theme.palette.mode === 'dark' ? '#9ca3af' : '#374151'
  const sectionActive = items.some((i) => isActive(i.path))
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
        color: sectionActive ? brandTeal : color,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
        {icon && <Box sx={{ display: 'flex', alignItems: 'center', '& svg': { width: 18, height: 18, strokeWidth: 1.8 } }}>{icon}</Box>}
        {!collapsed && (
          <ListItemText primary={title} primaryTypographyProps={{ fontWeight: 500, variant: 'body2', fontSize: '0.86rem', letterSpacing: '-0.01em' }} />
        )}
      </Box>
      {!collapsed && (open ? <ChevronDown size={16} /> : <ChevronRight size={16} />)}
    </ListItemButton>
  )

  return (
    <Box sx={{ mb: 0.25 }}>
      {collapsed ? <Tooltip title={title} placement="right">{header}</Tooltip> : header}
      <Collapse in={open || collapsed} timeout="auto" unmountOnExit>
        <List
          component="div"
          disablePadding
          sx={{
            ml: collapsed ? 0 : 1.8,
            pl: collapsed ? 0 : 0.5,
            borderLeft: collapsed ? 'none' : '2px solid',
            borderColor: theme.palette.mode === 'dark' ? '#1F3D38' : '#99f6e4',
          }}
        >
          {items.map((item) => {
            const active = isActive(item.path)
            return (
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
                sx={{
                  borderRadius: 2,
                  px: collapsed ? 1 : 1.6,
                  py: 0.9,
                  justifyContent: collapsed ? 'center' : 'flex-start',
                  color: active ? brandTeal : color,
                  bgcolor: active ? alpha(brandTeal, 0.08) : 'transparent',
                }}
              >
                {item.icon && (
                  <ListItemIcon sx={{ minWidth: collapsed ? 0 : 34, color: active ? brandTeal : color, '& svg': { width: 18, height: 18, strokeWidth: 1.8 } }}>
                    {item.icon}
                  </ListItemIcon>
                )}
                {!collapsed && (
                  <ListItemText primary={item.text} primaryTypographyProps={{ fontWeight: 500, variant: 'body2', fontSize: '0.86rem', letterSpacing: '-0.01em' }} />
                )}
              </ListItemButton>
            )
          })}
        </List>
      </Collapse>
    </Box>
  )
}
