import { Badge, IconButton, Tooltip, keyframes } from '@mui/material'
import { Bell, BellRing } from 'lucide-react'
import { useNotificationStore } from '../store/notificationStore'

const ring = keyframes`
  0%, 100% { transform: rotate(0deg); }
  15% { transform: rotate(12deg); }
  30% { transform: rotate(-12deg); }
  45% { transform: rotate(12deg); }
  60% { transform: rotate(-12deg); }
  75% { transform: rotate(6deg); }
  90% { transform: rotate(-6deg); }
`

interface NotificationBellProps {
  onClick: () => void
}

export const NotificationBell = ({ onClick }: NotificationBellProps) => {
  const { unreadCount, bellRinging } = useNotificationStore()

  return (
    <Tooltip title={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications, 0 unread'}>
      <IconButton
        // QE-013: accessible name contains the visible badge count
        // (label-content-name-mismatch otherwise, e.g. "0" vs "Notifications").
        aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications, 0 unread'}
        onClick={onClick}
        color="inherit"
        sx={{
          color: 'text.secondary',
          animation: bellRinging ? `${ring} 0.6s ease-in-out` : 'none',
        }}
      >
        <Badge
          badgeContent={unreadCount}
          color="error"
          max={99}
          sx={{
            '& .MuiBadge-badge': {
              fontSize: '0.65rem',
              height: 18,
              minWidth: 18,
              fontWeight: 700,
            },
          }}
        >
          {bellRinging ? <BellRing size={20} /> : <Bell size={20} />}
        </Badge>
      </IconButton>
    </Tooltip>
  )
}
