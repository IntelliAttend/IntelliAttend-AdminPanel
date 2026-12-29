/**
 * Institutional setup — one dedicated screen per step.
 *
 * The ordered step chain comes from /api/v1/institution/setup-flow. Each step
 * renders its own screen from STEP_SCREENS; nothing is stacked into one
 * infinite-scrolling page. Adding a step means adding a key to STEP_SCREENS
 * (or letting the backend add it and wiring its screen here).
 */
import { useEffect, type ComponentType } from 'react'
import { Alert, Box, Button, Divider, LinearProgress, Paper, Stack, Typography } from '@mui/material'
import { useNavigate, useParams } from 'react-router-dom'
import { CheckCircle2, Lock } from 'lucide-react'
import { InlineLoader } from '@features/platform/ui'
import { useSetupFlow, type SetupFlowStep } from '@hooks/useApi'
import InstitutionProfileStep from '../steps/InstitutionProfileStep'
import TypeKindStep from '../steps/TypeKindStep'
import LevelsStep from '../steps/LevelsStep'
import ClassLevelsStep from '../steps/ClassLevelsStep'
import AffiliationStep from '../steps/AffiliationStep'
import StructureStep from '../steps/StructureStep'
import LinkedScreenStep from '../steps/LinkedScreenStep'

type StepScreen = ComponentType<{ step: SetupFlowStep }>

const STEP_SCREENS: Record<string, StepScreen> = {
  profile: () => <InstitutionProfileStep />,
  type_kind: () => <TypeKindStep />,
  levels: () => <LevelsStep />,
  class_levels: () => <ClassLevelsStep />,
  affiliation: () => <AffiliationStep />,
  calendar: () => <StructureStep
    title="Academic year & terms"
    subtitle="Create the academic year and terms that admissions, fees and attendance depend on."
    breadcrumb="Setup / Academic year & terms" tabs={[1]} />,
  campuses: () => <StructureStep
    title="Campuses & blocks"
    subtitle="Physical sites you operate from and the blocks / buildings / hostels you have named."
    breadcrumb="Setup / Campuses & blocks" tabs={[0]} />,
  departments: () => <StructureStep
    title="Departments / wings"
    subtitle="The units that own your courses and staff."
    breadcrumb="Setup / Departments & wings" tabs={[2]} />,
  classes: () => <StructureStep
    title="Classes & programmes"
    subtitle="Programmes (classes / grades) and the sections and class groups inside them."
    breadcrumb="Setup / Classes & programmes" tabs={[3, 5]} />,
  batches: () => <StructureStep
    title="Intake batches"
    subtitle="Admission-year cohorts under a programme."
    breadcrumb="Setup / Intake batches" tabs={[4]} />,
  sections: () => <StructureStep
    title="Sections / class groups"
    subtitle="Where students are placed, under a programme and term."
    breadcrumb="Setup / Sections & class groups" tabs={[5]} />,
  subjects: () => <StructureStep
    title="Subjects & courses"
    subtitle="The curriculum taught under your courses."
    breadcrumb="Setup / Subjects & courses" tabs={[6]} />,
  staff: ({ step }) => <LinkedScreenStep step={step}
    route="/dashboard/academic/faculty" actionLabel="Open Faculty & staff" />,
  fees: ({ step }) => <LinkedScreenStep step={step}
    route="/dashboard/academic/fees" actionLabel="Open Fee structures & heads" />,
  tests: ({ step }) => <LinkedScreenStep step={step}
    route="/dashboard/academic/exams" actionLabel="Open Test series" />,
  admissions: ({ step }) => <LinkedScreenStep step={step}
    route="/dashboard/academic/admissions" actionLabel="Open Admissions" />,
}

export default function SetupWizard() {
  const { stepKey } = useParams()
  const navigate = useNavigate()
  const { data: flow, isLoading, isError, refetch } = useSetupFlow()
  // Step 1 is local to the wizard: the backend's setup-flow starts at type & kind,
  // while the tenant's name/logo/contact details live on /institution/profile.
  const steps: SetupFlowStep[] = [
    {
      key: 'profile', label: 'Institution profile', detail: 'Name, logo and contact details',
      href: '/dashboard/academic/settings/profile', control: 'settings',
      done: true, count: null, locked: false, source: 'profile',
    },
    ...(flow?.steps ?? []),
  ]
  const completed = (flow?.completed ?? 0) + 1
  const index = Math.max(0, steps.findIndex((s) => s.key === stepKey))
  const active = steps[index]
  const stepPath = (key: string) => `/dashboard/academic/settings/${key}`

  useEffect(() => {
    if (!steps.length) return
    const requested = steps.findIndex((s) => s.key === stepKey)
    if (requested === -1) {
      const first = steps.find((s) => !s.done && !s.locked) ?? steps[0]
      navigate(stepPath(first.key), { replace: true })
    }
  }, [steps, stepKey, navigate])

  if (isLoading) return <InlineLoader label="Loading your setup steps…" />
  if (isError || !active) return (
    <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
      Could not load your institution setup steps.
    </Alert>
  )

  const Screen = STEP_SCREENS[active.key] ?? LinkedScreenStep
  const next = steps[index + 1]
  const previous = steps[index - 1]

  return (
    <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'flex-start', flexDirection: { xs: 'column', md: 'row' } }}>
      <Paper variant="outlined" sx={{ p: 2, width: { xs: '100%', md: 290 }, flexShrink: 0, position: { md: 'sticky' }, top: 80, maxHeight: { md: 'calc(100vh - 100px)' }, overflowY: 'auto' }}>
        <Stack spacing={1}>
          <Typography variant="subtitle2" fontWeight={700}>
            Institution setup — {completed} of {steps.length} done
          </Typography>
          <LinearProgress variant="determinate" value={steps.length ? (completed / steps.length) * 100 : 0} />
          <Typography variant="caption" color="text.secondary">
            Complete each step in order to open the next one.
          </Typography>
          <Stack spacing={0.5} sx={{ mt: 1 }}>
            {steps.map((s, i) => {
              const selected = s.key === active.key
              return (
                <Button key={s.key} size="small"
                  disabled={s.locked && !selected}
                  onClick={() => navigate(stepPath(s.key))}
                  sx={{
                    justifyContent: 'flex-start', textAlign: 'left', px: 1, py: 0.75,
                    bgcolor: selected ? 'action.selected' : 'transparent',
                    border: '1px solid', borderColor: selected ? 'primary.main' : 'transparent',
                  }}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ width: '100%' }}>
                    <Box sx={{ width: 24, height: 24, borderRadius: '50%', display: 'grid', placeItems: 'center', flexShrink: 0,
                      bgcolor: s.done ? 'success.light' : s.locked ? 'action.disabledBackground' : 'warning.light',
                      color: s.done ? 'success.contrastText' : 'text.secondary' }}>
                      {s.done ? <CheckCircle2 size={14} /> : s.locked ? <Lock size={13} /> : <Typography variant="caption" fontWeight={700}>{i + 1}</Typography>}
                    </Box>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Typography variant="body2" fontWeight={selected ? 700 : 500} noWrap>{s.label}</Typography>
                      <Typography variant="caption" color="text.secondary" display="block" noWrap>
                        {s.done ? `${s.count ?? 1} set up` : s.locked ? 'Locked' : 'Set up'}
                      </Typography>
                    </Box>
                  </Stack>
                </Button>
              )
            })}
          </Stack>
          <Divider sx={{ my: 1 }} />
          <Button size="small" variant="text" onClick={() => navigate('/dashboard/academic/settings/policies')}>
            Institution policies & numbering →
          </Button>
        </Stack>
      </Paper>

      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {active.locked ? (
          <Alert severity="warning">
            Complete the previous step first: {previous?.label ?? 'the preceding step'}.
            {previous && <Button size="small" onClick={() => navigate(stepPath(previous.key))}>Go to {previous.label}</Button>}
          </Alert>
        ) : (
          <Screen step={active} />
        )}
        <Paper variant="outlined" sx={{ p: 1.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Button disabled={!previous} onClick={() => previous && navigate(stepPath(previous.key))}>← Back</Button>
            <Stack direction="row" spacing={1} alignItems="center">
              {flow?.ready && (
                <Button variant="outlined" color="success" onClick={() => navigate('/dashboard/academic/admissions')}>
                  Setup complete — go to admissions
                </Button>
              )}
              <Button variant="contained" disabled={!next || next.locked} onClick={() => next && navigate(stepPath(next.key))}>
                {next ? `Next: ${next.label} →` : 'All steps complete'}
              </Button>
            </Stack>
          </Stack>
        </Paper>
      </Box>
    </Box>
  )
}
