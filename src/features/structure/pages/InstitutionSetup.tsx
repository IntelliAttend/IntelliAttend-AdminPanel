/**
 * Institution setup — the dedicated first screen after sign-in.
 *
 * Walks the operator through the dependency-ordered setup chain (campus →
 * department → course → term → batch → section → subjects → fees →
 * faculty), deep-linking each step to the exact screen that completes it.
 * Admissions unlock once campus + course + section + fee structure exist;
 * the institution is fully ready to run when every step is done.
 */
import { Alert, Box, Button, Chip, LinearProgress, Stack, Typography } from '@mui/material'
import { CheckCircle2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { InlineLoader, PageHeader, Panel } from '@features/platform/ui'
import { ADMISSION_READY_STEPS, useInstitutionSetup } from '../api/useInstitutionSetup'

export default function InstitutionSetup() {
  const navigate = useNavigate()
  const { steps, byKey, loading } = useInstitutionSetup()

  const doneCount = steps.filter((s) => s.count > 0).length
  const admissionReady = ADMISSION_READY_STEPS.every((k) => byKey[k].count > 0)
  const runReady = doneCount === steps.length

  return (
    <Box>
      <PageHeader
        title="Institution setup"
        subtitle="Complete these steps in order — admissions, fees, classes and teaching all build on them. Each step opens the exact screen; come back here and this list updates."
        breadcrumb="Academic / Institution setup"
        actions={
          <Button
            variant="contained"
            disabled={!admissionReady}
            onClick={() => navigate('/dashboard/academic/admissions')}
          >
            Go to admissions
          </Button>
        }
      />

      {loading ? (
        <InlineLoader label="Checking your institution setup…" />
      ) : (
        <>
          <Panel
            title={`Progress — ${doneCount} of ${steps.length} complete`}
            subtitle="Steps are ordered: each one needs the one before it (a course needs a department, a section needs a course)."
          >
            <LinearProgress
              variant="determinate"
              value={(doneCount / steps.length) * 100}
              sx={{ mb: 2 }}
            />
            <Stack spacing={1.5}>
              {steps.map((step, i) => (
                <Stack key={step.key} direction="row" alignItems="center" spacing={1.5}>
                  <Box
                    sx={{
                      width: 28, height: 28, flexShrink: 0, borderRadius: '50%',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      ...(step.count > 0
                        ? { bgcolor: 'success.light', color: 'success.contrastText' }
                        : { bgcolor: 'warning.light', color: 'warning.contrastText' }),
                    }}
                  >
                    {step.count > 0 ? <CheckCircle2 size={16} /> : <Typography variant="caption" fontWeight={700}>{i + 1}</Typography>}
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {step.label}
                      {ADMISSION_READY_STEPS.includes(step.key) ? '' : ' (needed to run day-to-day)'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">{step.detail}</Typography>
                  </Box>
                  {step.count > 0 ? (
                    <Chip size="small" color="success" variant="outlined" label={`${step.count} set up`} />
                  ) : (
                    <Button size="small" variant="outlined" color="warning" onClick={() => navigate(step.href)}>Set up</Button>
                  )}
                </Stack>
              ))}
            </Stack>
          </Panel>

          {admissionReady && (
            <Alert severity="success" sx={{ mt: 2 }}>
              Ready to take admissions — campus, course, section and fee structure are all configured.
              {' '}
              <Button size="small" onClick={() => navigate('/dashboard/academic/admissions/new')}>New admission</Button>
            </Alert>
          )}
          {runReady && (
            <Alert severity="success" sx={{ mt: 2 }}>
              Fully set up — subjects, batches, terms and faculty are in place, so the institution can run end-to-end (admissions → fees → timetable → attendance → exams).
            </Alert>
          )}
          {!admissionReady && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              Admissions stay locked until campus, course, section and fee structure exist. Work down the list in order.
            </Alert>
          )}
        </>
      )}
    </Box>
  )
}
