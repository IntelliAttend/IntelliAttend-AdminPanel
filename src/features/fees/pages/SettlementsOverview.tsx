import React, { useMemo, useState } from 'react'
import {
  Box, Dialog, DialogContent, DialogTitle, Grid, IconButton, Typography, alpha, useTheme,
} from '@mui/material'
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ReferenceLine,
  ResponsiveContainer, Tooltip as ChartTooltip, XAxis, YAxis,
} from 'recharts'
import { ArrowUpRight, Info, Wallet, Receipt, CreditCard, Clock } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  MetricHeadline, CapacityBar, CapacityGauge, SegmentedStatus, TrendPlatter,
  FIN_TEAL, FIN_AMBER, FIN_RED, FIN_INDIGO, inr, compactInr,
} from '../components/FinancialPrimitives'
import ChargeCalendar, { type ChargeDay } from '../components/ChargeCalendar'

/**
 * Financial overview / settlements — Apple-inspired visual language.
 * Macro numbers → glanceable watchers (trend platters) → interactive detail.
 * Preview figures are illustrative, derived from the school's published fee
 * structure (Primary ₹20k, Middle ₹22k, Secondary ₹24k) and public enrolment
 * (~339 students); they populate from live ledgers once admissions/fees are recorded.
 */

const TARGET = 72_00_000
const COLLECTED = 58_40_000
const OUTSTANDING = 13_60_000
const OVERDUE = 2_45_000
const REFUNDED = 38_000

const DAILY_COLLECTION = [
  { day: '1', amount: 42000 }, { day: '2', amount: 58000 }, { day: '3', amount: 31500 },
  { day: '4', amount: 67000 }, { day: '5', amount: 49000 }, { day: '6', amount: 82000 },
  { day: '7', amount: 54000 }, { day: '8', amount: 39000 }, { day: '9', amount: 71000 },
  { day: '10', amount: 62500 }, { day: '11', amount: 47500 }, { day: '12', amount: 88000 },
]

const CASH_FLOW = [
  { week: 'W1', inflow: 2_85_000, outflow: 1_10_000 },
  { week: 'W2', inflow: 3_40_000, outflow: 1_45_000 },
  { week: 'W3', inflow: 2_60_000, outflow: 98_000 },
  { week: 'W4', inflow: 3_95_000, outflow: 1_62_000 },
]

const FEE_HEADS = [
  { name: 'Tuition Fee', value: 49_20_000, color: FIN_TEAL },
  { name: 'Development Charges', value: 6_15_000, color: FIN_INDIGO },
  { name: 'Admission Fee', value: 3_05_000, color: FIN_AMBER },
]

const WHERE_MONEY_SITS = [
  { label: 'Bank accounts', value: 24_80_000, color: FIN_TEAL },
  { label: 'Online gateway (settled)', value: 11_20_000, color: FIN_INDIGO },
  { label: 'Cash on hand', value: 1_85_000, color: FIN_AMBER },
  { label: 'Gateway in transit', value: 95_000, color: FIN_RED },
]

const VOUCHER_TYPES = [
  { type: 'Receipt vouchers', count: 412, amount: 58_40_000 },
  { type: 'Payment vouchers', count: 168, amount: 21_30_000 },
  { type: 'Journal vouchers', count: 74, amount: 6_80_000 },
  { type: 'Contra vouchers', count: 31, amount: 3_10_000 },
]

const CLASS_DUES = [
  { label: 'Class 10', collected: 92, due: 8 },
  { label: 'Class 9', collected: 88, due: 12 },
  { label: 'Class 8', collected: 84, due: 16 },
  { label: 'Class 7', collected: 81, due: 19 },
  { label: 'Class 6', collected: 79, due: 21 },
  { label: 'Class 5', collected: 86, due: 14 },
  { label: 'Class 4', collected: 83, due: 17 },
  { label: 'Class 3', collected: 90, due: 10 },
  { label: 'Class 2', collected: 87, due: 13 },
  { label: 'Class 1', collected: 91, due: 9 },
]

const spark = (values: number[]) => values.map((v) => ({ v }))

const WATCHERS = [
  { key: 'collection', title: 'Fee collection watcher', value: compactInr(COLLECTED), detail: '81.1% of ₹72L term target', color: FIN_TEAL, pct: (COLLECTED / TARGET) * 100, spark: spark([28, 34, 31, 42, 39, 48, 52, 58]) },
  { key: 'outstanding', title: 'Outstanding watcher', value: compactInr(OUTSTANDING), detail: '₹2.45L overdue across 38 families', color: FIN_AMBER, pct: 24, spark: spark([62, 58, 55, 49, 46, 42, 39, 38]) },
  { key: 'vouchers', title: 'Voucher approval watcher', value: '12 / 40', detail: 'Pending review today', color: FIN_INDIGO, pct: 30, spark: spark([8, 14, 11, 18, 15, 13, 12, 12]) },
  { key: 'gateway', title: 'Gateway settlement watcher', value: '96.4%', detail: 'Matched · 4 pending · 1 failed', color: FIN_TEAL, pct: 96.4, spark: spark([88, 90, 92, 91, 94, 95, 96, 96.4]) },
]

const CHARGE_DAYS: ChargeDay[] = [
  { date: '2026-12-01', amount: 42000, count: 7 }, { date: '2026-12-02', amount: 58000, count: 9 },
  { date: '2026-12-03', amount: 31500, count: 5 }, { date: '2026-12-04', amount: 67000, count: 11 },
  { date: '2026-12-05', amount: 49000, count: 8 }, { date: '2026-12-06', amount: 82000, count: 13 },
  { date: '2026-12-07', amount: 54000, count: 9 }, { date: '2026-12-08', amount: 39000, count: 6 },
  { date: '2026-12-09', amount: 71000, count: 10 }, { date: '2026-12-10', amount: 62500, count: 9 },
  { date: '2026-12-11', amount: 47500, count: 7 }, { date: '2026-12-12', amount: 88000, count: 14 },
]

type DetailKey = 'collection' | 'cashflow' | 'vouchers' | 'dues' | null

export default function SettlementsOverview() {
  const theme = useTheme()
  const [detail, setDetail] = useState<DetailKey>(null)

  const feeHeadTotal = useMemo(() => FEE_HEADS.reduce((s, x) => s + x.value, 0), [])
  const gatewayTotal = useMemo(() => WHERE_MONEY_SITS.reduce((s, x) => s + x.value, 0), [])

  const tooltipStyle = {
    backgroundColor: theme.palette.background.paper,
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: 10,
    fontSize: 12,
  }

  return (
    <Reveal>
      <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.03em' }}>Financial Overview</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Where the money is, what is owed, and how vouchers and settlements are moving.
            </Typography>
          </Box>
          <Typography variant="caption" sx={{ display: 'flex', alignItems: 'center', gap: 0.6, color: 'text.disabled', bgcolor: alpha(theme.palette.divider, 0.2), px: 1.25, py: 0.6, borderRadius: 2 }}>
            <Info size={13} /> Preview figures from the published fee structure · live ledgers coming soon
          </Typography>
        </Box>

        {/* Macro — Apple: totals first, plain language, no chart clutter */}
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={2.4}><MetricHeadline label="Collected" value={compactInr(COLLECTED)} takeaway="81.1% of ₹72L term target" tone="positive" icon={<Wallet size={16} color={FIN_TEAL} />} /></Grid>
          <Grid item xs={12} sm={6} md={2.4}><MetricHeadline label="Outstanding" value={compactInr(OUTSTANDING)} takeaway="Across 339 enrolled students" icon={<Receipt size={16} />} /></Grid>
          <Grid item xs={12} sm={6} md={2.4}><MetricHeadline label="Overdue" value={compactInr(OVERDUE)} takeaway="38 families past due date" tone="warning" icon={<Clock size={16} color={FIN_AMBER} />} /></Grid>
          <Grid item xs={12} sm={6} md={2.4}><MetricHeadline label="Refunded" value={compactInr(REFUNDED)} takeaway="3 adjustments this term" icon={<CreditCard size={16} />} /></Grid>
          <Grid item xs={12} sm={6} md={2.4}><MetricHeadline label="Posted vouchers" value="685" takeaway="₹89.6L posted this term" icon={<ArrowUpRight size={16} />} /></Grid>
        </Grid>

        {/* Watchers — small static platters + capacity, Apple small→large continuity */}
        <Box>
          <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'text.secondary' }}>MONEY WATCHERS</Typography>
          <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mb: 1.25 }}>Glanceable status — select a watcher to expand the full trend.</Typography>
          <Grid container spacing={2}>
            {WATCHERS.map((w) => (
              <Grid item xs={12} sm={6} md={3} key={w.key}>
                <Box
                  component="button"
                  type="button"
                  onClick={() => setDetail(w.key)}
                  sx={{
                    width: '100%', textAlign: 'left', p: 2, borderRadius: 3, cursor: 'pointer',
                    border: `1px solid ${theme.palette.divider}`, bgcolor: theme.palette.background.paper,
                    '&:hover': { borderColor: alpha(w.color, 0.6), bgcolor: alpha(w.color, 0.03) },
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>{w.title}</Typography>
                  <Typography sx={{ fontSize: '1.4rem', fontWeight: 750, letterSpacing: '-0.02em', color: w.color, fontVariantNumeric: 'tabular-nums', mt: 0.25 }}>{w.value}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.72rem' }}>{w.detail}</Typography>
                  <Box sx={{ mt: 1 }}><TrendPlatter data={w.spark} color={w.color} /></Box>
                  <Box sx={{ height: 5, borderRadius: 3, mt: 0.5, bgcolor: alpha(theme.palette.divider, 0.4), overflow: 'hidden' }}>
                    <Box sx={{ width: `${w.pct}%`, height: '100%', bgcolor: w.color }} />
                  </Box>
                </Box>
              </Grid>
            ))}
          </Grid>
        </Box>

        {/* Where the money exists + fee goal */}
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${theme.palette.divider}`, height: '100%' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Where the money exists</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                {compactInr(gatewayTotal)} across bank, gateway and cash — part of whole, not a pie.
              </Typography>
              <SegmentedStatus title="Funds by location" total={gatewayTotal} segments={WHERE_MONEY_SITS} />
              <Box sx={{ mt: 2.5 }}>
                <CapacityBar label="Gateway settlement state" max={WHERE_MONEY_SITS[1].value + WHERE_MONEY_SITS[3].value}
                  leftLabel="₹0" rightLabel="₹1.22L processed"
                  segments={[
                    { label: 'Settled', value: WHERE_MONEY_SITS[1].value, color: FIN_TEAL },
                    { label: 'In transit', value: WHERE_MONEY_SITS[3].value, color: FIN_AMBER },
                  ]} />
              </Box>
            </Box>
          </Grid>
          <Grid item xs={12} md={6}>
            <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${theme.palette.divider}`, height: '100%' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Fee collection against term target</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                {compactInr(COLLECTED)} collected of {compactInr(TARGET)} · {compactInr(OUTSTANDING)} remaining
              </Typography>
              <CapacityGauge value={COLLECTED} max={TARGET} label="Term progress" takeaway="On track to close the term at 100% by 31 Mar." />
            </Box>
          </Grid>
        </Grid>

        {/* Graphs: daily collection trend + fee heads */}
        <Grid container spacing={2}>
          <Grid item xs={12} md={7}>
            <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Daily fee collection</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                December 2026 · bars show daily receipts, line shows the 3-day average.
              </Typography>
              <Box sx={{ height: 230 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={DAILY_COLLECTION} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={alpha(theme.palette.divider, 0.5)} />
                    <XAxis dataKey="day" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => compactInr(v)} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <ChartTooltip contentStyle={tooltipStyle} formatter={(v: number) => [inr(v), 'Collected']} />
                    <Bar dataKey="amount" fill={FIN_TEAL} radius={[4, 4, 0, 0]} maxBarSize={34} />
                    <Line type="monotone" dataKey="amount" stroke={FIN_AMBER} strokeWidth={2} dot={false} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Box>
          </Grid>
          <Grid item xs={12} md={5}>
            <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>By fee head</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                {compactInr(feeHeadTotal)} across 3 published heads.
              </Typography>
              <CapacityBar label="Fee head composition" max={feeHeadTotal}
                leftLabel="₹0" rightLabel={compactInr(feeHeadTotal)}
                segments={FEE_HEADS.map((h) => ({ label: h.name, value: h.value, color: h.color }))} />
              <Box sx={{ mt: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {FEE_HEADS.map((h) => (
                  <Box key={h.name} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: h.color }} />
                      <Typography variant="caption" sx={{ fontWeight: 600 }}>{h.name}</Typography>
                    </Box>
                    <Typography variant="caption" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{compactInr(h.value)}</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Grid>
        </Grid>

        {/* Vouchers + cash flow */}
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Vouchers by type</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                685 posted vouchers · count and value by type.
              </Typography>
              <Box sx={{ height: 220 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={VOUCHER_TYPES} layout="vertical" margin={{ top: 0, right: 16, left: 10, bottom: 0 }}>
                    <CartesianGrid horizontal={false} stroke={alpha(theme.palette.divider, 0.5)} />
                    <XAxis type="number" tickFormatter={(v) => compactInr(v)} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="type" width={118} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <ChartTooltip contentStyle={tooltipStyle} formatter={(v: number) => [inr(v), 'Value']} />
                    <Bar dataKey="amount" fill={FIN_INDIGO} radius={[0, 4, 4, 0]} maxBarSize={26} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
              <Box sx={{ mt: 1.5 }}>
                <SegmentedStatus title="Voucher approval state" total={685}
                  segments={[
                    { label: 'Posted', value: 640, color: FIN_TEAL },
                    { label: 'Pending', value: 40, color: FIN_AMBER },
                    { label: 'Cancelled', value: 5, color: FIN_RED },
                  ]} />
              </Box>
            </Box>
          </Grid>
          <Grid item xs={12} md={6}>
            <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Inflow vs outflow</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                Weekly movement across all posted vouchers · net positive every week.
              </Typography>
              <Box sx={{ height: 270 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={CASH_FLOW} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={alpha(theme.palette.divider, 0.5)} />
                    <XAxis dataKey="week" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tickFormatter={(v) => compactInr(v)} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                    <ChartTooltip contentStyle={tooltipStyle} formatter={(v: number) => inr(v)} />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="inflow" name="Inflow" fill={FIN_TEAL} radius={[4, 4, 0, 0]} maxBarSize={28} />
                    <Bar dataKey="outflow" name="Outflow" fill={FIN_AMBER} radius={[4, 4, 0, 0]} maxBarSize={28} />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Box>
          </Grid>
        </Grid>

        {/* Class-wise dues + Charge calendar */}
        <Grid container spacing={2}>
          <Grid item xs={12} md={7}>
            <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Collection by class</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                Percentage of students settled per grade · Class 10 leads at 92%.
              </Typography>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.1 }}>
                {CLASS_DUES.map((c) => (
                  <Box key={c.label} sx={{ display: 'grid', gridTemplateColumns: '78px 1fr 64px', alignItems: 'center', gap: 1.5 }}>
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>{c.label}</Typography>
                    <Box sx={{ height: 7, borderRadius: 4, bgcolor: alpha(theme.palette.divider, 0.4), overflow: 'hidden' }}>
                      <Box sx={{ width: `${c.collected}%`, height: '100%', borderRadius: 4, bgcolor: c.collected >= 88 ? FIN_TEAL : FIN_AMBER }} />
                    </Box>
                    <Typography variant="caption" align="right" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{c.collected}%</Typography>
                  </Box>
                ))}
              </Box>
            </Box>
          </Grid>
          <Grid item xs={12} md={5}>
            <Box sx={{ p: 2.5, borderRadius: 3, border: `1px solid ${theme.palette.divider}` }}>
              <ChargeCalendar days={CHARGE_DAYS} />
            </Box>
          </Grid>
        </Grid>

        {/* Expanded interactive chart for watchers (Apple small→large continuity) */}
        <Dialog open={detail !== null} onClose={() => setDetail(null)} maxWidth="md" fullWidth>
          <DialogTitle sx={{ fontWeight: 700 }}>
            {detail === 'collection' ? 'Fee collection trend' : detail === 'outstanding' ? 'Outstanding balance trend' : detail === 'vouchers' ? 'Voucher approvals' : 'Gateway settlement rate'}
          </DialogTitle>
          <DialogContent dividers>
            <Box sx={{ height: 320 }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={(WATCHERS.find((w) => w.key === detail)?.spark || []).map((d, i) => ({ day: `D${i + 1}`, v: d.v }))}
                  margin={{ top: 10, right: 16, left: -10, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke={alpha(theme.palette.divider, 0.5)} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                  <ChartTooltip contentStyle={tooltipStyle} />
                  <ReferenceLine y={80} stroke={FIN_AMBER} strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="v" stroke={FIN_TEAL} strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </Box>
            <Typography variant="caption" color="text.secondary">
              Same series and colour as the watcher platter — expanded for precise values.
            </Typography>
          </DialogContent>
        </Dialog>
      </Box>
    </Reveal>
  )
}
