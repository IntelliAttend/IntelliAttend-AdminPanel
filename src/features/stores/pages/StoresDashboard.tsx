import React, { useMemo, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import {
  ArrowDownUp,
  ArrowUpFromLine,
  Banknote,
  Boxes,
  ClipboardList,
  Package,
  PackageX,
  Percent,
  RotateCcw,
  ShoppingCart,
  TrendingDown,
  Undo2,
  Users,
  Warehouse,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useStoreDashboard, useStoreDocument } from '../hooks/useStores'
import { PageHeader, SectionCard, StatusCard, StatusChip } from '../components/StoresUi'
import { errorMessage, money, shortDate, todayIso } from '../utils/format'

const PIE_COLORS = ['#14b8a6', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6', '#ec4899']

type Preset = 'TODAY' | 'YESTERDAY' | 'WEEK' | 'MONTH' | 'YEAR' | 'CUSTOM'

function presetRange(preset: Preset): { date_from: string; date_to: string } {
  const now = new Date()
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`
  const today = fmt(now)
  switch (preset) {
    case 'TODAY':
      return { date_from: today, date_to: today }
    case 'YESTERDAY': {
      const y = new Date(now)
      y.setDate(y.getDate() - 1)
      return { date_from: fmt(y), date_to: fmt(y) }
    }
    case 'WEEK': {
      const start = new Date(now)
      start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
      return { date_from: fmt(start), date_to: today }
    }
    case 'YEAR':
      return { date_from: `${now.getFullYear()}-01-01`, date_to: today }
    case 'MONTH':
    default:
      return { date_from: today.slice(0, 7) + '-01', date_to: today }
  }
}

const StoresDashboard: React.FC = () => {
  const navigate = useNavigate()
  const [preset, setPreset] = useState<Preset>('MONTH')
  const [custom, setCustom] = useState(presetRange('MONTH'))
  const filters = useMemo(
    () => (preset === 'CUSTOM' ? custom : presetRange(preset)),
    [preset, custom],
  )
  const dashboard = useStoreDashboard(filters)
  const data = dashboard.data
  const [viewId, setViewId] = useState<string | null>(null)
  const detail = useStoreDocument(viewId)

  if (dashboard.isLoading) {
    return <Box sx={{ py: 10, textAlign: 'center' }}><CircularProgress /></Box>
  }
  if (dashboard.isError) {
    return <Alert severity="error">{errorMessage(dashboard.error)}</Alert>
  }
  if (!data) return null

  const rangeLabel = preset === 'TODAY' ? "Today's" : preset === 'YESTERDAY' ? "Yesterday's" : 'Period'
  const cards: Array<{
    label: string
    value: React.ReactNode
    icon: React.ReactNode
    to: string
    delta?: number | null
    tone?: 'warning' | 'error'
  }> = [
    { label: 'Total Items', value: data.cards.total_items, icon: <Package size={20} />, to: '/dashboard/stores/items' },
    { label: 'Total Stock Quantity', value: data.cards.total_stock_quantity.toLocaleString('en-IN'), icon: <Boxes size={20} />, to: '/dashboard/stores/stock' },
    { label: 'Total Stock Value', value: money(data.cards.total_stock_value), icon: <Warehouse size={20} />, to: '/dashboard/stores/stock' },
    { label: `${rangeLabel} Purchases`, value: money(data.cards.total_purchases.amount), delta: data.cards.total_purchases.change_percent, icon: <ShoppingCart size={20} />, to: '/dashboard/stores/purchases' },
    { label: `${rangeLabel} Sales`, value: money(data.cards.total_sales.amount), delta: data.cards.total_sales.change_percent, icon: <Banknote size={20} />, to: '/dashboard/stores/sales' },
    { label: `${rangeLabel} Outward Entries`, value: data.cards.total_outward_items.quantity.toLocaleString('en-IN'), delta: data.cards.total_outward_items.change_percent, icon: <ArrowUpFromLine size={20} />, to: '/dashboard/stores/outward' },
    { label: 'Low Stock Items', value: data.cards.low_stock_items, icon: <TrendingDown size={20} />, to: '/dashboard/stores/low-stock', tone: 'warning' },
    { label: 'Out of Stock Items', value: data.cards.out_of_stock_items, icon: <PackageX size={20} />, to: '/dashboard/stores/stock', tone: 'error' },
    { label: 'Pending Purchase Returns', value: data.cards.pending_purchase_returns, icon: <Undo2 size={20} />, to: '/dashboard/stores/purchases/returns', tone: 'warning' },
    { label: 'Pending Sale Returns', value: data.cards.pending_sale_returns, icon: <Undo2 size={20} />, to: '/dashboard/stores/sales/returns', tone: 'warning' },
    { label: 'Total Suppliers', value: data.cards.total_suppliers, icon: <Users size={20} />, to: '/dashboard/stores/items' },
    { label: 'Pending Inward Entries', value: data.cards.pending_inwards, icon: <ClipboardList size={20} />, to: '/dashboard/stores/inwards', tone: 'warning' },
  ]

  const quickActions = [
    { label: 'New Purchase', to: '/dashboard/stores/purchases/entry', icon: <ShoppingCart size={15} /> },
    { label: 'New Sale', to: '/dashboard/stores/sales/entry', icon: <Banknote size={15} /> },
    { label: 'New Outward', to: '/dashboard/stores/outward/entry', icon: <ArrowUpFromLine size={15} /> },
    { label: 'Manage Inward', to: '/dashboard/stores/inwards', icon: <ArrowDownUp size={15} /> },
    { label: 'Stock Adjustment', to: '/dashboard/stores/adjustments/entry', icon: <Boxes size={15} /> },
    { label: 'View Stock', to: '/dashboard/stores/stock', icon: <Warehouse size={15} /> },
    { label: 'Generate Reports', to: '/dashboard/stores/reports', icon: <Percent size={15} /> },
  ]

  const transactionPath = (type: string) =>
    ({
      PURCHASE: '/dashboard/stores/purchases',
      PURCHASE_RETURN: '/dashboard/stores/purchases/returns',
      SALE: '/dashboard/stores/sales',
      SALE_RETURN: '/dashboard/stores/sales/returns',
      OUTWARD: '/dashboard/stores/outward',
      INWARD: '/dashboard/stores/inwards',
      ADJUSTMENT: '/dashboard/stores/adjustments',
    })[type] ?? '/dashboard/stores'

  return (
    <Box>
      <PageHeader
        title="Stores Dashboard"
        subtitle={`Inventory, purchases, sales and transfers · ${data.range.date_from} to ${data.range.date_to}`}
      />

      <Paper variant="outlined" sx={{ p: 1.5, mb: 2 }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1} alignItems={{ lg: 'center' }} useFlexGap flexWrap="wrap">
          <Typography variant="subtitle2" fontWeight={700}>Period:</Typography>
          {(['TODAY', 'YESTERDAY', 'WEEK', 'MONTH', 'YEAR', 'CUSTOM'] as Preset[]).map((option) => (
            <Button
              key={option}
              size="small"
              variant={preset === option ? 'contained' : 'outlined'}
              onClick={() => setPreset(option)}
            >
              {option === 'CUSTOM' ? 'Custom' : option.charAt(0) + option.slice(1).toLowerCase()}
            </Button>
          ))}
          {preset === 'CUSTOM' && (
            <>
              <IntelliDateField label="From" type="date" size="small" InputLabelProps={{ shrink: true }} value={custom.date_from} onChange={(event) => setCustom({ ...custom, date_from: event.target.value })} />
              <IntelliDateField label="To" type="date" size="small" InputLabelProps={{ shrink: true }} value={custom.date_to} onChange={(event) => setCustom({ ...custom, date_to: event.target.value })} />
            </>
          )}
          <Box sx={{ flex: 1 }} />
          <Button size="small" variant="outlined" startIcon={<RotateCcw size={14} />} onClick={() => void dashboard.refetch()}>Refresh</Button>
          <Typography variant="caption" color="text.secondary">As of {todayIso()}</Typography>
        </Stack>
      </Paper>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)', xl: 'repeat(6, 1fr)' }, gap: 1.5, mb: 2.5 }}>
        {cards.map((card) => (
          <StatusCard
            key={card.label}
            label={card.label}
            value={card.value}
            icon={card.icon}
            delta={card.delta}
            tone={card.tone}
            onClick={() => navigate(card.to)}
          />
        ))}
      </Box>

      <Paper variant="outlined" sx={{ p: 1.5, mb: 2.5 }}>
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1 }}>Quick Actions</Typography>
        <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap">
          {quickActions.map((action) => (
            <Button key={action.label} size="small" variant="outlined" startIcon={action.icon} onClick={() => navigate(action.to)}>
              {action.label}
            </Button>
          ))}
        </Stack>
      </Paper>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 2, mb: 2.5 }}>
        <SectionCard title="Monthly Purchase Chart">
          <ChartBox>
            <BarChart data={data.charts.monthly_purchase_sales}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} />
              <ChartTooltip />
              <Bar dataKey="purchase" name="Purchases" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartBox>
        </SectionCard>
        <SectionCard title="Monthly Sales Chart">
          <ChartBox>
            <BarChart data={data.charts.monthly_purchase_sales}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} />
              <ChartTooltip />
              <Bar dataKey="sale" name="Sales" fill="#14b8a6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ChartBox>
        </SectionCard>
        <SectionCard title="Stock Value Chart">
          <ChartBox>
            <LineChart data={data.charts.stock_value}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} />
              <ChartTooltip />
              <Line type="monotone" dataKey="value" name="Net stock value" stroke="#8b5cf6" strokeWidth={2} />
            </LineChart>
          </ChartBox>
        </SectionCard>
        <SectionCard title="Purchase vs Sales Comparison">
          <ChartBox>
            <LineChart data={data.charts.purchase_vs_sale}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" fontSize={11} />
              <YAxis fontSize={11} />
              <ChartTooltip />
              <Legend />
              <Line type="monotone" dataKey="purchase" name="Purchases" stroke="#3b82f6" strokeWidth={2} />
              <Line type="monotone" dataKey="sale" name="Sales" stroke="#14b8a6" strokeWidth={2} />
            </LineChart>
          </ChartBox>
        </SectionCard>
        <SectionCard title="Category-wise Stock Distribution">
          {data.charts.category_stock.length === 0 ? (
            <Alert severity="info">No stock recorded yet.</Alert>
          ) : (
            <ChartBox>
              <PieChart>
                <Pie data={data.charts.category_stock} dataKey="value" nameKey="name" outerRadius={90} label>
                  {data.charts.category_stock.map((_, index) => (
                    <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Legend />
                <ChartTooltip />
              </PieChart>
            </ChartBox>
          )}
        </SectionCard>
        <SectionCard title="Stock Availability">
          <ChartBox>
            <PieChart>
              <Pie data={data.charts.stock_availability} dataKey="value" nameKey="name" outerRadius={90} label>
                {data.charts.stock_availability.map((_, index) => (
                  <Cell key={index} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
              <Legend />
              <ChartTooltip />
            </PieChart>
          </ChartBox>
        </SectionCard>
        <SectionCard title="Low Stock Analysis">
          {data.charts.low_stock_analysis.length === 0 ? (
            <Alert severity="success">No items at or below their reorder level.</Alert>
          ) : (
            <ChartBox>
              <BarChart data={data.charts.low_stock_analysis}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" fontSize={10} interval={0} angle={-20} textAnchor="end" height={50} />
                <YAxis fontSize={11} />
                <ChartTooltip />
                <Legend />
                <Bar dataKey="quantity" name="In stock" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="shortfall" name="Shortfall" fill="#ef4444" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartBox>
          )}
        </SectionCard>
        <SectionCard title="Top Selling Items">
          {data.charts.top_selling_items.length === 0 ? (
            <Alert severity="info">No sales in the selected period.</Alert>
          ) : (
            <ChartBox>
              <BarChart data={data.charts.top_selling_items} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" fontSize={11} />
                <YAxis type="category" dataKey="name" width={110} fontSize={11} />
                <ChartTooltip />
                <Bar dataKey="quantity" name="Qty sold" fill="#14b8a6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ChartBox>
          )}
        </SectionCard>
        <SectionCard title="Branch-wise Stock Summary">
          {data.charts.branch_stock_summary.length === 0 ? (
            <Alert severity="info">No stock movements recorded yet.</Alert>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Branch</TableCell>
                  <TableCell align="right">Net Quantity</TableCell>
                  <TableCell align="right">Net Value</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.charts.branch_stock_summary.map((row) => (
                  <TableRow key={row.branch} hover>
                    <TableCell>{row.branch}</TableCell>
                    <TableCell align="right">{row.quantity.toFixed(2)}</TableCell>
                    <TableCell align="right">{money(row.value)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </SectionCard>
        <SectionCard title="Daily Store Collection">
          {data.charts.daily_collection.length === 0 ? (
            <Alert severity="info">No sales collection in the last 14 days.</Alert>
          ) : (
            <ChartBox>
              <LineChart data={data.charts.daily_collection}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" fontSize={10} />
                <YAxis fontSize={11} />
                <ChartTooltip />
                <Line type="monotone" dataKey="amount" name="Collection" stroke="#f59e0b" strokeWidth={2} />
              </LineChart>
            </ChartBox>
          )}
        </SectionCard>
      </Box>

      <SectionCard
        title="Recent Transactions"
        actions={(
          <Button size="small" onClick={() => navigate('/dashboard/stores/purchases')}>View all</Button>
        )}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              {['Transaction ID', 'Type', 'Date', 'Item', 'Quantity', 'Amount', 'Branch', 'Status', 'Action'].map((header) => (
                <TableCell key={header} align={['Quantity', 'Amount'].includes(header) ? 'right' : 'left'} sx={{ fontWeight: 700 }}>
                  {header}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {data.recent_transactions.length === 0 ? (
              <TableRow><TableCell colSpan={9}><Alert severity="info">No store transactions yet. Use a quick action to post the first document.</Alert></TableCell></TableRow>
            ) : data.recent_transactions.map((row) => (
              <TableRow key={row.id} hover>
                <TableCell>{row.document_no}</TableCell>
                <TableCell>{row.document_label}</TableCell>
                <TableCell>{shortDate(row.document_date)}</TableCell>
                <TableCell>{row.items[0]?.item_name || 'N/A'}{row.items.length > 1 ? ` +${row.items.length - 1}` : ''}</TableCell>
                <TableCell align="right">{row.total_quantity.toFixed(2)}</TableCell>
                <TableCell align="right">{money(row.total_amount)}</TableCell>
                <TableCell>{row.campus_id || 'Main'}</TableCell>
                <TableCell><StatusChip status={row.status} /></TableCell>
                <TableCell>
                  <Stack direction="row" spacing={0.5}>
                    <Button size="small" onClick={() => setViewId(row.id)}>View</Button>
                    <Button size="small" variant="text" onClick={() => navigate(transactionPath(row.document_type))}>Open</Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </SectionCard>

      <Dialog aria-labelledby="dialog-title-1" open={Boolean(viewId)} onClose={() => setViewId(null)} maxWidth="md" fullWidth>
        <DialogTitle id="dialog-title-1">
          {detail.data ? `${detail.data.document_label} ${detail.data.document_no}` : 'Transaction details'}
        </DialogTitle>
        <DialogContent>
          {detail.isLoading && <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={26} /></Box>}
          {detail.isError && <Alert severity="error">{errorMessage(detail.error)}</Alert>}
          {detail.data && (
            <>
              <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' }, gap: 1, mb: 2 }}>
                {[
                  ['Date', shortDate(detail.data.document_date)],
                  ['Status', detail.data.status],
                  ['Party', detail.data.party_name || 'N/A'],
                  ['Location', detail.data.location_name || 'N/A'],
                  ['Payment', `${detail.data.payment_mode} · ${detail.data.payment_status}`],
                  ['Branch', detail.data.campus_id || 'Main'],
                  ['Reference', detail.data.reference_no || detail.data.invoice_no || 'N/A'],
                  ['Amount', money(detail.data.total_amount)],
                ].map(([label, value]) => (
                  <Box key={label} sx={{ border: '1px solid #e2e8f0', p: 1 }}>
                    <Typography variant="caption" color="text.secondary">{label}</Typography>
                    <Typography variant="body2" fontWeight={600}>{value}</Typography>
                  </Box>
                ))}
              </Box>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Item</TableCell><TableCell>Batch</TableCell>
                    <TableCell align="right">Qty</TableCell><TableCell align="right">Rate</TableCell>
                    <TableCell align="right">Amount</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {detail.data.items.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell>{line.item_code} — {line.item_name}</TableCell>
                      <TableCell>{line.batch_no}</TableCell>
                      <TableCell align="right">{line.quantity}</TableCell>
                      <TableCell align="right">{money(line.rate)}</TableCell>
                      <TableCell align="right">{money(line.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {detail.data.narration && <Typography variant="body2" sx={{ mt: 1.5 }}>{detail.data.narration}</Typography>}
            </>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setViewId(null)}>Close</Button></DialogActions>
      </Dialog>
    </Box>
  )
}

const ChartBox: React.FC<{ children: React.ReactElement }> = ({ children }) => (
  <Box sx={{ width: '100%', height: 260 }}>
    <ResponsiveContainer width="100%" height="100%">
      {children}
    </ResponsiveContainer>
  </Box>
)

export default StoresDashboard
