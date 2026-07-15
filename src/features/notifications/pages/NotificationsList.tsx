import { useState } from 'react'
import {
  Box,
  Typography,
  Card,
  Chip,
  Button,
  TextField,
  MenuItem,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TablePagination,
  IconButton,
  Tooltip,
} from '@mui/material'
import { Plus, Eye, Trash2, Send, Archive } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useNotificationsList, useUpdateNotificationStatus, useNotificationMetrics } from '../hooks/useNotifications'
import { useNotificationStore } from '../store/notificationStore'
import type { NotificationMaster } from '../types'

const statusColors: Record<string, 'default' | 'primary' | 'warning' | 'success' | 'error' | 'info'> = {
  DRAFT: 'default',
  SCHEDULED: 'info',
  DISPATCHING: 'warning',
  ACTIVE: 'success',
  EXPIRED: 'default',
  ARCHIVED: 'default',
}

const priorityColors: Record<string, 'error' | 'warning' | 'info'> = {
  P1: 'error',
  P2: 'warning',
  P3: 'info',
}

const NotificationsList = () => {
  const navigate = useNavigate()
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(20)
  const [statusFilter, setStatusFilter] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const [selectedNotif, setSelectedNotif] = useState<NotificationMaster | null>(null)

  const { data, isLoading } = useNotificationsList({
    page: page + 1,
    perPage: rowsPerPage,
    status: statusFilter || undefined,
    priority: priorityFilter || undefined,
  })

  const statusMutation = useUpdateNotificationStatus()
  const { clearUnread } = useNotificationStore()

  const handleChangeStatus = async (id: string, status: string) => {
    await statusMutation.mutateAsync({ id, status })
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
            Mobile Notification Center
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Draft, schedule, and dispatch push notifications to Student & Faculty mobile applications.
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Plus size={18} />}
          onClick={() => {
            clearUnread()
            navigate('create')
          }}
        >
          New Notification
        </Button>
      </Box>

      <Card sx={{ mb: 3, p: 2 }}>
        <Stack direction="row" spacing={2}>
          <TextField
            select
            label="Status"
            size="small"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value)
              setPage(0)
            }}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="">All Statuses</MenuItem>
            <MenuItem value="DRAFT">Draft</MenuItem>
            <MenuItem value="SCHEDULED">Scheduled</MenuItem>
            <MenuItem value="DISPATCHING">Dispatching</MenuItem>
            <MenuItem value="ACTIVE">Active</MenuItem>
            <MenuItem value="EXPIRED">Expired</MenuItem>
            <MenuItem value="ARCHIVED">Archived</MenuItem>
          </TextField>
          <TextField
            select
            label="Priority"
            size="small"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value)
              setPage(0)
            }}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="">All Priorities</MenuItem>
            <MenuItem value="P1">P1 - Emergency</MenuItem>
            <MenuItem value="P2">P2 - Important</MenuItem>
            <MenuItem value="P3">P3 - Standard</MenuItem>
          </TextField>
        </Stack>
      </Card>

      <Card>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Title</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Priority</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Audience</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Created</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <Typography variant="body2" color="text.secondary">
                      Loading notifications...
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {data?.notifications.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                      No notifications found. Create your first alert!
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {data?.notifications.map((notif) => (
                <TableRow key={notif.id} hover sx={{ cursor: 'pointer' }}>
                  <TableCell onClick={() => setSelectedNotif(notif)}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      {notif.title || '(no title)'}
                    </Typography>
                    {notif.body && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {notif.body}
                      </Typography>
                    )}
                  </TableCell>
                  <TableCell onClick={() => setSelectedNotif(notif)}>
                    <Chip label={notif.notification_type} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell onClick={() => setSelectedNotif(notif)}>
                    <Chip
                      label={notif.priority}
                      size="small"
                      color={priorityColors[notif.priority] || 'default'}
                      sx={{ fontWeight: 700 }}
                    />
                  </TableCell>
                  <TableCell onClick={() => setSelectedNotif(notif)}>
                    <Chip
                      label={notif.status}
                      size="small"
                      color={statusColors[notif.status] || 'default'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell onClick={() => setSelectedNotif(notif)}>
                    {notif.audience_count ?? '-'}
                  </TableCell>
                  <TableCell onClick={() => setSelectedNotif(notif)}>
                    <Typography variant="caption">
                      {new Date(notif.created_at).toLocaleDateString()}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                      <Tooltip title="View Details">
                        <IconButton size="small" onClick={() => setSelectedNotif(notif)}>
                          <Eye size={16} />
                        </IconButton>
                      </Tooltip>
                      {notif.status === 'DRAFT' && (
                        <Tooltip title="Send (Dispatch)">
                          <IconButton
                            size="small"
                            color="primary"
                            onClick={() => handleChangeStatus(notif.id, 'DISPATCHING')}
                          >
                            <Send size={16} />
                          </IconButton>
                        </Tooltip>
                      )}
                      {notif.status === 'ACTIVE' && (
                        <Tooltip title="Archive">
                          <IconButton
                            size="small"
                            onClick={() => handleChangeStatus(notif.id, 'EXPIRED')}
                          >
                            <Archive size={16} />
                          </IconButton>
                        </Tooltip>
                      )}
                      {['DRAFT', 'EXPIRED'].includes(notif.status) && (
                        <Tooltip title="Delete (Archive)">
                          <IconButton
                            size="small"
                            color="error"
                            onClick={() => handleChangeStatus(notif.id, 'ARCHIVED')}
                          >
                            <Trash2 size={16} />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={data?.total || 0}
          page={page}
          onPageChange={(_, newPage) => setPage(newPage)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10))
            setPage(0)
          }}
        />
      </Card>

      {/* Detail Dialog */}
      <NotificationDetail
        notif={selectedNotif}
        onClose={() => setSelectedNotif(null)}
        onStatusChange={handleChangeStatus}
      />
    </Box>
  )
}

interface DetailProps {
  notif: NotificationMaster | null
  onClose: () => void
  onStatusChange: (id: string, status: string) => Promise<void>
}

const NotificationDetail = ({ notif, onClose, onStatusChange }: DetailProps) => {
  const { data: metrics } = useNotificationMetrics(notif?.id || '')

  if (!notif) return null

  return (
    <Dialog open={Boolean(notif)} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>{notif.title || 'Notification Details'}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              BODY
            </Typography>
            <Typography variant="body2">{notif.body || 'No content'}</Typography>
          </Box>

          <Stack direction="row" spacing={2}>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                PRIORITY
              </Typography>
              <Chip
                label={notif.priority}
                size="small"
                color={priorityColors[notif.priority] || 'default'}
                sx={{ display: 'block', mt: 0.5, fontWeight: 700 }}
              />
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                STATUS
              </Typography>
              <Chip
                label={notif.status}
                size="small"
                color={statusColors[notif.status] || 'default'}
                variant="outlined"
                sx={{ display: 'block', mt: 0.5 }}
              />
            </Box>
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                TYPE
              </Typography>
              <Chip label={notif.notification_type} size="small" variant="outlined" sx={{ display: 'block', mt: 0.5 }} />
            </Box>
          </Stack>

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              TARGET SPEC
            </Typography>
            <Typography variant="body2" sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>
              {JSON.stringify(notif.target_spec, null, 2)}
            </Typography>
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              CREATED
            </Typography>
            <Typography variant="body2">
              {new Date(notif.created_at).toLocaleString()} by {notif.created_by || 'system'}
            </Typography>
          </Box>

          {notif.scheduled_at && (
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                SCHEDULED
              </Typography>
              <Typography variant="body2">{new Date(notif.scheduled_at).toLocaleString()}</Typography>
            </Box>
          )}

          {metrics && (
            <Box sx={{ bgcolor: 'action.hover', p: 2, borderRadius: 2 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, mb: 1, display: 'block' }}>
                DELIVERY METRICS
              </Typography>
              <Stack direction="row" spacing={3}>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>{metrics.sent_count}</Typography>
                  <Typography variant="caption" color="text.secondary">Sent</Typography>
                </Box>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>{metrics.ws_delivered}</Typography>
                  <Typography variant="caption" color="text.secondary">WS Delivered</Typography>
                </Box>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>{metrics.read_count}</Typography>
                  <Typography variant="caption" color="text.secondary">Read</Typography>
                </Box>
                <Box>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>{metrics.ack_count}</Typography>
                  <Typography variant="caption" color="text.secondary">Acknowledged</Typography>
                </Box>
              </Stack>
            </Box>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {notif.status === 'DRAFT' && (
          <Button onClick={() => onStatusChange(notif.id, 'DISPATCHING')} startIcon={<Send size={16} />}>
            Send
          </Button>
        )}
        {notif.status === 'ACTIVE' && (
          <Button onClick={() => onStatusChange(notif.id, 'EXPIRED')} startIcon={<Archive size={16} />}>
            Expire
          </Button>
        )}
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  )
}

export default NotificationsList
