import { Autocomplete, Box, Button, Checkbox, Grid, Stack, TextField, Typography } from '@mui/material'
import { useSections, useSettings } from '@hooks/useApi'
import { useCampuses, usePrograms, useTerms } from '../../structure/api/useStructure'
import { useFeeStructures } from '../../fees/hooks/useFees'
import type { AdmissionCreatePayload, StudentAddress, StudentOfficeUse } from '../types'
import GuardianTable from './GuardianTable'
import AddressFields from './AddressFields'

interface Props {
  value: AdmissionCreatePayload
  onChange: (patch: Partial<AdmissionCreatePayload>) => void
  onSave: () => void
  saving: boolean
  applicationNo?: string | null
}

const SERVICES_FALLBACK = ['DayScholar', 'Residential', 'Semi-Residential', 'Transport']
const TYPES_FALLBACK = ['Regular', 'Transfer / Migration', 'Re-admission']
const QUOTAS_FALLBACK = ['General', 'OBC', 'SC', 'ST', 'EWS']

function stringList(value: unknown, fallback: string[]): string[] {
  const list = Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string' && v.trim().length > 0) : []
  return list.length > 0 ? list : fallback
}

function feeServiceKey(
  category: string | null | undefined,
  hostelAllotted: boolean,
  transportAllotted: boolean,
): string | null {
  if (transportAllotted) return 'Transport'
  if (hostelAllotted) return 'Residential'
  return (category || '').trim() || null
}

export default function AdmissionInfoTab({ value, onChange, onSave, saving, applicationNo }: Props) {
  const { data: sections = [] } = useSections()
  const { data: campuses = [] } = useCampuses()
  const { data: programs = [] } = usePrograms()
  const { data: terms = [] } = useTerms()
  const { data: feeStructures = [] } = useFeeStructures()
  const { data: settings } = useSettings()

  const categories = stringList(settings?.admission_services, SERVICES_FALLBACK)
  const admissionTypes = stringList(settings?.admission_types, TYPES_FALLBACK)
  const quotas = stringList(settings?.admission_quotas, QUOTAS_FALLBACK)

  const yearsSet = new Set<string>()
  for (const term of terms) if (term.academic_year) yearsSet.add(term.academic_year)
  for (const section of sections) if (section.academic_year) yearsSet.add(section.academic_year)
  if (value.academic_year) yearsSet.add(value.academic_year)
  const years = Array.from(yearsSet).sort().reverse()

  const classSet = new Set<string>()
  if (Array.isArray(settings?.class_levels)) {
    for (const level of settings.class_levels) if (typeof level === 'string' && level.trim()) classSet.add(level.trim())
  }
  for (const section of sections) if (section.class_level) classSet.add(section.class_level)
  if (value.class_level) classSet.add(value.class_level)
  const classLevels = Array.from(classSet).sort()

  const filteredSections = sections.filter((section) => {
    if (section.id === value.section_id) return true
    if (value.academic_year && section.academic_year !== value.academic_year) return false
    if (value.class_level && (section.class_level || '') !== value.class_level) return false
    if (value.programme_id && section.program_id && section.program_id !== value.programme_id) return false
    return true
  })
  const filteredTerms = terms
    .filter((term) => !value.academic_year || term.academic_year === value.academic_year || term.id === value.term_id)
    .sort((a, b) => a.name.localeCompare(b.name))
  const filteredFees = feeStructures
    .filter((fee) => !value.academic_year || !fee.academic_year || fee.academic_year === value.academic_year || fee.id === value.fee_structure_id)
    .sort((a, b) => a.name.localeCompare(b.name))

  const resolveFeeStructureId = (
    programmeId: string | null | undefined,
    campusId: string | null | undefined,
    academicYear: string | null | undefined,
    service: string | null,
  ): string | null => {
    let best: { id: string; score: number; version: number } | null = null
    for (const fee of feeStructures) {
      if (fee.programme_id && fee.programme_id !== programmeId) continue
      if (fee.campus_id && fee.campus_id !== campusId) continue
      if (fee.academic_year && fee.academic_year !== academicYear) continue
      if (fee.service && fee.service !== service) continue
      let score = fee.service && fee.service === service ? 8 : fee.service === null ? 1 : 0
      if (!score) continue
      score += programmeId && fee.programme_id === programmeId ? 4 : fee.programme_id === null ? 1 : 0
      score += campusId && fee.campus_id === campusId ? 4 : fee.campus_id === null ? 1 : 0
      score += academicYear && fee.academic_year === academicYear ? 2 : fee.academic_year === null ? 0.5 : 0
      const candidate = { id: fee.id, score, version: fee.version ?? 1 }
      if (!best || candidate.score > best.score || (candidate.score === best.score && candidate.version > best.version)) {
        best = candidate
      }
    }
    return best?.id ?? null
  }

  const office = value.office_use ?? {}
  const setOffice = (patch: Partial<StudentOfficeUse>) => {
    onChange({ office_use: { ...office, ...patch } as StudentOfficeUse })
  }

  /** Apply a context change and auto-select the matching fee structure. */
  const applyContextPatch = (patch: Partial<AdmissionCreatePayload>) => {
    const programmeId = 'programme_id' in patch ? patch.programme_id : value.programme_id
    const campusId = 'campus_id' in patch ? patch.campus_id : value.campus_id
    const academicYear = 'academic_year' in patch ? patch.academic_year : value.academic_year
    const category = 'category' in patch ? patch.category : value.category
    const officeNext = 'office_use' in patch ? patch.office_use : value.office_use
    const service = feeServiceKey(
      category,
      Boolean(officeNext?.hostel_allotted),
      Boolean(officeNext?.transport_allotted),
    )
    const feeId = resolveFeeStructureId(programmeId, campusId, academicYear, service)
    onChange({ ...patch, fee_structure_id: feeId })
  }

  const changeCategory = (next: string) => {
    const lower = next.toLowerCase()
    const officePatch: Partial<StudentOfficeUse> = {}
    if (lower.includes('day')) {
      officePatch.hostel_allotted = false
      officePatch.transport_allotted = false
      officePatch.bus_route = ''
      officePatch.stage = ''
    } else if (lower.includes('semi')) {
      officePatch.hostel_allotted = false
      officePatch.transport_allotted = false
    } else if (lower.includes('residential') || lower.includes('hostel')) {
      officePatch.hostel_allotted = true
      officePatch.transport_allotted = false
    } else if (lower.includes('transport') || lower.includes('bus')) {
      officePatch.hostel_allotted = false
      officePatch.transport_allotted = true
    }
    applyContextPatch({
      category: (next || null) as AdmissionCreatePayload['category'],
      ...(Object.keys(officePatch).length ? { office_use: { ...office, ...officePatch } as StudentOfficeUse } : {}),
    })
  }

  const changeYear = (year: string) => {
    const term = terms.find((item) => item.id === value.term_id)
    const section = sections.find((item) => item.id === value.section_id)
    applyContextPatch({
      academic_year: year || null,
      term_id: term && term.academic_year === year ? value.term_id ?? null : null,
      section_id: section && section.academic_year === year ? value.section_id ?? null : null,
    })
  }

  const changeProgramme = (programmeId: string) => {
    const section = sections.find((item) => item.id === value.section_id)
    const fits = !section || !section.program_id || !programmeId || section.program_id === programmeId
    applyContextPatch({
      programme_id: programmeId || null,
      ...(fits ? {} : { section_id: null }),
    })
  }

  const changeCampus = (campusId: string) => {
    applyContextPatch({ campus_id: campusId || null })
  }

  const changeClass = (classLevel: string) => {
    const section = sections.find((item) => item.id === value.section_id)
    const fits = !section || !section.class_level || section.class_level === classLevel
    onChange({
      class_level: classLevel || null,
      ...(fits ? {} : { section_id: null }),
    })
  }

  const changeSection = (sectionId: string) => {
    if (!sectionId) {
      applyContextPatch({ section_id: null })
      return
    }
    const section = sections.find((item) => item.id === sectionId)
    if (!section) {
      onChange({ section_id: sectionId })
      return
    }
    const term = terms.find((item) => item.id === value.term_id)
    const sectionTerm = section.term_id && terms.find((item) => item.id === section.term_id)
    const nextTerm = sectionTerm && sectionTerm.academic_year === section.academic_year
      ? sectionTerm.id
      : term && term.academic_year === section.academic_year
        ? value.term_id ?? null
        : null
    applyContextPatch({
      section_id: sectionId,
      ...(section.academic_year ? { academic_year: section.academic_year } : {}),
      ...(section.class_level ? { class_level: section.class_level } : {}),
      ...(section.program_id ? { programme_id: section.program_id } : {}),
      term_id: nextTerm,
    })
  }

  const correspondence = value.addresses?.find((a) => a.kind === 'correspondence')
  const permanent = value.addresses?.find((a) => a.kind === 'permanent')
  const setAddresses = (next: StudentAddress[]) => onChange({ addresses: next })

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Admission info</Typography>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Admission number & dates</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Admission number" fullWidth value={value.admission_no ?? ''} onChange={(e) => onChange({ admission_no: e.target.value || null })} slotProps={{ input: { sx: { fontFamily: 'monospace', fontWeight: 700 } } }} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Roll number" fullWidth value={value.roll_number ?? ''} onChange={(e) => onChange({ roll_number: e.target.value || null })} slotProps={{ input: { sx: { fontFamily: 'monospace', fontWeight: 700 } } }} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField
            size="small"
            label="Application number"
            fullWidth
            disabled
            value={applicationNo ?? ''}
            helperText="System-allocated; cannot be changed."
            slotProps={{ input: { sx: { fontFamily: 'monospace' } } }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Admission date" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} value={value.admission_date ?? ''} onChange={(e) => onChange({ admission_date: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Date of joining" type="date" fullWidth slotProps={{ inputLabel: { shrink: true } }} value={value.date_of_joining ?? ''} onChange={(e) => onChange({ date_of_joining: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Board" fullWidth value={value.branch ?? ''} onChange={(e) => onChange({ branch: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Study session" fullWidth value={value.study_session ?? ''} onChange={(e) => onChange({ study_session: e.target.value || null })} placeholder="2026-27" />
        </Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Student & contact</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="First name" fullWidth value={value.first_name ?? ''} onChange={(e) => onChange({ first_name: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Middle name" fullWidth value={value.middle_name ?? ''} onChange={(e) => onChange({ middle_name: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Last name" fullWidth value={value.last_name ?? ''} onChange={(e) => onChange({ last_name: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Student name (canonical) *" fullWidth required value={value.student_name} onChange={(e) => onChange({ student_name: e.target.value })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Student mobile" fullWidth value={value.student_mobile ?? ''} onChange={(e) => onChange({ student_mobile: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Student email" fullWidth value={value.student_email ?? ''} onChange={(e) => onChange({ student_email: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Performance contact" fullWidth value={value.performance_contact ?? ''} onChange={(e) => onChange({ performance_contact: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Emergency contact" fullWidth value={value.emergency_contact ?? ''} onChange={(e) => onChange({ emergency_contact: e.target.value || null })} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" label="Contact emails" fullWidth value={value.contact_emails ?? ''} onChange={(e) => onChange({ contact_emails: e.target.value || null })} />
        </Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Course, class & admission details</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Course / programme" fullWidth SelectProps={{ native: true }} value={value.programme_id ?? ''} onChange={(e) => changeProgramme(e.target.value)}>
            <option value="">Select course / programme</option>
            {value.programme_id && !programs.some((p) => p.id === value.programme_id) && (
              <option value={value.programme_id}>{value.programme_id}</option>
            )}
            {programs.map((p) => <option key={p.id} value={p.id}>{p.name}{p.code ? ` (${p.code})` : ''}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <Autocomplete
            freeSolo
            options={classLevels}
            value={value.class_level ?? ''}
            onChange={(_event, next) => changeClass(typeof next === 'string' ? next : '')}
            onInputChange={(_event, next, reason) => {
              if (reason === 'input' || reason === 'clear') changeClass(next)
            }}
            renderInput={(params) => (
              <TextField {...params} size="small" label="Class" fullWidth placeholder="e.g. Grade 1, LKG" />
            )}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Section" fullWidth SelectProps={{ native: true }} value={value.section_id ?? ''} onChange={(e) => changeSection(e.target.value)}>
            <option value="">Select section</option>
            {filteredSections.map((s) => <option key={s.id} value={s.id}>{s.name}{s.class_level ? ` · ${s.class_level}` : ''}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Academic year" fullWidth SelectProps={{ native: true }} value={value.academic_year ?? ''} onChange={(e) => changeYear(e.target.value)}>
            <option value="">Select academic year</option>
            {value.academic_year && !years.includes(value.academic_year) && (
              <option value={value.academic_year}>{value.academic_year}</option>
            )}
            {years.map((year) => <option key={year} value={year}>{year}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Academic term" fullWidth SelectProps={{ native: true }} value={value.term_id ?? ''} onChange={(e) => onChange({ term_id: e.target.value || null })}>
            <option value="">No term</option>
            {value.term_id && !filteredTerms.some((t) => t.id === value.term_id) && (
              <option value={value.term_id}>{value.term_id}</option>
            )}
            {filteredTerms.map((term) => <option key={term.id} value={term.id}>{term.name}{term.status ? ` · ${term.status}` : ''}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Campus" fullWidth SelectProps={{ native: true }} value={value.campus_id ?? ''} onChange={(e) => changeCampus(e.target.value)}>
            <option value="">Select campus</option>
            {value.campus_id && !campuses.some((c) => c.id === value.campus_id) && (
              <option value={value.campus_id}>{value.campus_id}</option>
            )}
            {campuses.map((c) => <option key={c.id} value={c.id}>{c.name ?? c.code ?? c.id}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Student type" fullWidth SelectProps={{ native: true }} value={value.category ?? ''} onChange={(e) => changeCategory(e.target.value)}>
            <option value="">Select student type</option>
            {value.category && !categories.includes(value.category) && (
              <option value={value.category}>{value.category}</option>
            )}
            {categories.map((category) => <option key={category} value={category}>{category}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Admission type" fullWidth SelectProps={{ native: true }} value={value.admission_type ?? ''} onChange={(e) => onChange({ admission_type: e.target.value || null })}>
            <option value="">Select type</option>
            {value.admission_type && !admissionTypes.includes(value.admission_type) && (
              <option value={value.admission_type}>{value.admission_type}</option>
            )}
            {admissionTypes.map((type) => <option key={type} value={type}>{type}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField size="small" select label="Quota" fullWidth SelectProps={{ native: true }} value={value.quota ?? ''} onChange={(e) => onChange({ quota: e.target.value || null })}>
            <option value="">No quota</option>
            {value.quota && !quotas.includes(value.quota) && (
              <option value={value.quota}>{value.quota}</option>
            )}
            {quotas.map((quota) => <option key={quota} value={quota}>{quota}</option>)}
          </TextField>
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 4 }}>
          <TextField
            size="small"
            select
            label="Fee structure"
            fullWidth
            SelectProps={{ native: true }}
            value={value.fee_structure_id ?? ''}
            onChange={(e) => onChange({ fee_structure_id: e.target.value || null })}
            helperText={(() => {
              const selectedFee = feeStructures.find((fee) => fee.id === value.fee_structure_id)
              return selectedFee
                ? `${selectedFee.service || 'All student types'} · total ₹${Number(selectedFee.total).toLocaleString('en-IN')}`
                : 'Auto-updates with course, year, campus and student type.'
            })()}
          >
            <option value="">No fee structure</option>
            {value.fee_structure_id && !filteredFees.some((fee) => fee.id === value.fee_structure_id) && (
              <option value={value.fee_structure_id}>{value.fee_structure_id}</option>
            )}
            {filteredFees.map((fee) => <option key={fee.id} value={fee.id}>{fee.name}{fee.code ? ` · ${fee.code}` : ''}</option>)}
          </TextField>
        </Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Hostel & transport</Typography>
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Checkbox
              checked={Boolean(office.hostel_allotted)}
              onChange={(e) => {
                applyContextPatch({
                  office_use: { ...office, hostel_allotted: e.target.checked } as StudentOfficeUse,
                })
              }}
              slotProps={{ input: { 'aria-label': 'Hostel allotted' } }}
            />
            <Typography variant="body2">Hostel allotted</Typography>
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Stack direction="row" spacing={0.5} alignItems="center">
            <Checkbox checked={Boolean(office.transport_allotted)} onChange={(e) => {
              const checked = e.target.checked
              applyContextPatch({
                office_use: {
                  ...office,
                  transport_allotted: checked,
                  ...(checked ? {} : { bus_route: '', stage: '' }),
                } as StudentOfficeUse,
              })
            }} slotProps={{ input: { 'aria-label': 'Transport allotted' } }} />
            <Typography variant="body2">Transport / bus allotted</Typography>
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField size="small" label="Bus route" fullWidth value={office.bus_route ?? ''} onChange={(e) => setOffice({ bus_route: e.target.value })} placeholder="e.g. Route 4 — Kukatpally" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField size="small" label="Stage" fullWidth value={office.stage ?? ''} onChange={(e) => setOffice({ stage: e.target.value })} placeholder="e.g. Stage 2 — Miyapur" />
        </Grid>
      </Grid>

      <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5, color: 'text.secondary' }}>Guardians</Typography>
      <GuardianTable value={value.guardians ?? []} onChange={(g) => onChange({ guardians: g })} />

      <Typography variant="subtitle2" fontWeight={700} sx={{ mt: 3, mb: 1.5, color: 'text.secondary' }}>Addresses</Typography>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <AddressFields kind="correspondence" value={correspondence} onChange={(a) => {
            const rest = (value.addresses ?? []).filter((x) => x.kind !== 'correspondence')
            setAddresses([...rest, a])
          }} />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <AddressFields kind="permanent" value={permanent} onChange={(a) => {
            const rest = (value.addresses ?? []).filter((x) => x.kind !== 'permanent')
            setAddresses([...rest, a])
          }} />
        </Grid>
      </Grid>

      <Box sx={{ mt: 3, display: 'flex', justifyContent: 'flex-end' }}>
        <Button variant="contained" onClick={onSave} disabled={saving || !value.student_name.trim()}>
          {saving ? 'Saving...' : 'Save admission info'}
        </Button>
      </Box>
    </Box>
  )
}
