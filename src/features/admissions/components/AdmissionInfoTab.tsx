import { useAdmissionEdit } from './AdmissionEditContext'
import {
  Autocomplete,
  Box,
  Grid,
  MenuItem,
  Switch,
  TextField,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import {
  BedDouble,
  Bus,
  GraduationCap,
  IdCard,
  MapPin,
  UserRound,
  Users,
} from 'lucide-react'
import { useAdmissionFormOptions } from '../hooks/useAdmissions'
import type { AdmissionCreatePayload, StudentAddress, StudentOfficeUse } from '../types'
import { AdmissionDateField, AdmissionSectionCard, AdmissionTab, AdmissionText, AdmissionTextField } from './AdmissionSectionCard'
import type { AdmissionLocks } from '../locks'
import GuardianTable from './GuardianTable'
import AddressFields from './AddressFields'

interface Props {
  value: AdmissionCreatePayload
  onChange: (patch: Partial<AdmissionCreatePayload>) => void
  onSave: () => void
  saving: boolean
  applicationNo?: string | null
  locks?: AdmissionLocks
  readOnly?: boolean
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

export default function AdmissionInfoTab({ value, onChange, onSave, saving, applicationNo, locks, readOnly = false }: Props) {
  const lock = (area: keyof AdmissionLocks) => readOnly || Boolean(locks?.[area])
  const editState = useAdmissionEdit()
  const editing = (key: string) => Boolean(editState?.isEditing(key))
  const anyEditable = (['admission_number', 'roll_number', 'admission_dates', 'student_contact', 'course_placement', 'fee_record', 'hostel_transport', 'guardians', 'addresses'] as const)
    .some((area) => !lock(area))
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: options } = useAdmissionFormOptions()
  const sections = options?.sections ?? []
  const campuses = options?.campuses ?? []
  const programs = options?.programmes ?? []
  const terms = options?.terms ?? []
  const feeStructures = options?.fee_structures ?? []
  const settings = options?.settings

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
  const selectedFee = feeStructures.find((fee) => fee.id === value.fee_structure_id)

  const hostelOn = Boolean(office.hostel_allotted)
  const transportOn = Boolean(office.transport_allotted)

  const facilityTile = (
    checked: boolean,
    onToggle: (next: boolean) => void,
    title: string,
    caption: string,
    tint: string,
    Icon: typeof Bus,
    ariaLabel: string,
  ) => (
    <Box sx={{
      display: 'flex', alignItems: 'center', gap: 1.25, px: 1.5, py: 1.25,
      borderRadius: 2.25, border: '1px solid',
      borderColor: checked ? alpha(tint, 0.45) : 'divider',
      bgcolor: checked ? alpha(tint, isDark ? 0.14 : 0.05) : 'background.paper',
      transition: 'border-color 0.15s ease, background-color 0.15s ease',
    }}>
      <Box sx={{
        width: 34, height: 34, borderRadius: 1.75, flexShrink: 0,
        display: 'grid', placeItems: 'center',
        bgcolor: alpha(tint, isDark ? 0.24 : 0.12), color: tint,
      }}>
        <Icon size={17} />
      </Box>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem' }}>{title}</Typography>
        <Typography variant="caption" color="text.secondary">{caption}</Typography>
      </Box>
      {(lock('hostel_transport') || !editing('hostel_transport')) ? (
        <Typography variant="body2" sx={{ fontWeight: 700, flexShrink: 0 }}>{checked ? 'Yes' : 'No'}</Typography>
      ) : (
        <Switch
          checked={checked}
          onChange={(event) => onToggle(event.target.checked)}
          slotProps={{ input: { 'aria-label': ariaLabel } }}
        />
      )}
    </Box>
  )

  return (
    <AdmissionTab
      title="Admission info"
      onSave={anyEditable ? onSave : undefined}
      saving={saving}
      saveLabel="Save admission info"
      saveDisabled={!value.student_name.trim()}
    >
        <AdmissionSectionCard
          icon={IdCard}
          title="Admission number & dates"
          subtitle="Admission identifiers and dates."
          tint="#0d9488"
          editKey="admission_identifiers" editArea={['admission_number', 'roll_number', 'admission_dates', 'course_placement']}
        >
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField
                size="small"
                label="Admission number"
                fullWidth
                value={value.admission_no ?? ''}
                onChange={(e) => onChange({ admission_no: e.target.value || null })}
                slotProps={{ input: { sx: { fontFamily: 'monospace', fontWeight: 700 } } }}
               readOnly={lock('admission_number')} mono />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField
                size="small"
                label="Roll number"
                fullWidth
                value={value.roll_number ?? ''}
                onChange={(e) => onChange({ roll_number: e.target.value || null })}
                slotProps={{ input: { sx: { fontFamily: 'monospace', fontWeight: 700 } } }}
               readOnly={lock('roll_number')} mono />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionText label="Application number" value={applicationNo} mono />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionDateField
                size="small"
                label="Admission date"
                value={value.admission_date ?? ''}
                onChange={(next) => onChange({ admission_date: next || null })}
               readOnly={lock('admission_dates')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionDateField
                size="small"
                label="Date of joining"
                value={value.date_of_joining ?? ''}
                onChange={(next) => onChange({ date_of_joining: next || null })}
               readOnly={lock('admission_dates')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField
                size="small"
                label="Board"
                fullWidth
                value={value.branch ?? ''}
                onChange={(e) => onChange({ branch: e.target.value || null })}
                placeholder="e.g. CBSE / State Board"
               readOnly={lock('course_placement')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField
                size="small"
                label="Study session"
                fullWidth
                value={value.study_session ?? ''}
                onChange={(e) => onChange({ study_session: e.target.value || null })}
                placeholder="e.g. 2026-27"
               readOnly={lock('course_placement')} />
            </Grid>
          </Grid>
        </AdmissionSectionCard>

        <AdmissionSectionCard
          icon={UserRound}
          title="Student & contact"
          subtitle={`${value.full_name || value.student_name || 'Student'} · personal and contact details`}
          tint="#6366f1"
          editKey="student_contact" editArea="student_contact"
        >
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="First name" fullWidth value={value.first_name ?? ''} onChange={(e) => onChange({ first_name: e.target.value || null })}  readOnly={lock('student_contact')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Middle name" fullWidth value={value.middle_name ?? ''} onChange={(e) => onChange({ middle_name: e.target.value || null })}  readOnly={lock('student_contact')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Last name" fullWidth value={value.last_name ?? ''} onChange={(e) => onChange({ last_name: e.target.value || null })}  readOnly={lock('student_contact')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Student name (canonical)" fullWidth required value={value.student_name} onChange={(e) => onChange({ student_name: e.target.value })}  readOnly={lock('student_contact')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Student mobile" fullWidth value={value.student_mobile ?? ''} onChange={(e) => onChange({ student_mobile: e.target.value || null })}  readOnly={lock('student_contact')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Student email" fullWidth value={value.student_email ?? ''} onChange={(e) => onChange({ student_email: e.target.value || null })}  readOnly={lock('student_contact')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Performance contact" fullWidth value={value.performance_contact ?? ''} onChange={(e) => onChange({ performance_contact: e.target.value || null })}  readOnly={lock('student_contact')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Emergency contact" fullWidth value={value.emergency_contact ?? ''} onChange={(e) => onChange({ emergency_contact: e.target.value || null })}  readOnly={lock('student_contact')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Contact emails" fullWidth value={value.contact_emails ?? ''} onChange={(e) => onChange({ contact_emails: e.target.value || null })}  readOnly={lock('student_contact')} />
            </Grid>
          </Grid>
        </AdmissionSectionCard>

        <AdmissionSectionCard
          icon={GraduationCap}
          title="Course, class & admission details"
          subtitle="Fees follow the selected course, year, campus and student type automatically."
          tint="#8b5cf6"
          editKey="course_placement" editArea={['course_placement', 'fee_record']}
        >
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField select size="small" label="Course / programme" fullWidth value={value.programme_id ?? ''} onChange={(e) => changeProgramme(e.target.value)} readOnly={lock('course_placement')}>
                <MenuItem value="">Select course / programme</MenuItem>
                {value.programme_id && !programs.some((p) => p.id === value.programme_id) && (
                  <MenuItem value={value.programme_id}>{value.programme_id}</MenuItem>
                )}
                {programs.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}{p.code ? ` (${p.code})` : ''}</MenuItem>)}
              </AdmissionTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              {(lock('course_placement') || !editing('course_placement')) ? (
                <AdmissionText label="Class" value={value.class_level} />
              ) : (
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
              )}
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField select size="small" label="Section" fullWidth value={value.section_id ?? ''} onChange={(e) => changeSection(e.target.value)} readOnly={lock('course_placement')}>
                <MenuItem value="">Select section</MenuItem>
                {filteredSections.map((s) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}{s.class_level ? ` · ${s.class_level}` : ''}</MenuItem>
                ))}
              </AdmissionTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField select size="small" label="Academic year" fullWidth value={value.academic_year ?? ''} onChange={(e) => changeYear(e.target.value)} readOnly={lock('course_placement')}>
                <MenuItem value="">Select academic year</MenuItem>
                {value.academic_year && !years.includes(value.academic_year) && (
                  <MenuItem value={value.academic_year}>{value.academic_year}</MenuItem>
                )}
                {years.map((year) => <MenuItem key={year} value={year}>{year}</MenuItem>)}
              </AdmissionTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField select size="small" label="Academic term" fullWidth value={value.term_id ?? ''} onChange={(e) => onChange({ term_id: e.target.value || null })} readOnly={lock('course_placement')}>
                <MenuItem value="">No term</MenuItem>
                {value.term_id && !filteredTerms.some((t) => t.id === value.term_id) && (
                  <MenuItem value={value.term_id}>{value.term_id}</MenuItem>
                )}
                {filteredTerms.map((term) => (
                  <MenuItem key={term.id} value={term.id}>{term.name}{term.status ? ` · ${term.status}` : ''}</MenuItem>
                ))}
              </AdmissionTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField select size="small" label="Campus" fullWidth value={value.campus_id ?? ''} onChange={(e) => changeCampus(e.target.value)} readOnly={lock('course_placement')}>
                <MenuItem value="">Select campus</MenuItem>
                {value.campus_id && !campuses.some((c) => c.id === value.campus_id) && (
                  <MenuItem value={value.campus_id}>{value.campus_id}</MenuItem>
                )}
                {campuses.map((c) => <MenuItem key={c.id} value={c.id}>{c.name ?? c.code ?? c.id}</MenuItem>)}
              </AdmissionTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField select size="small" label="Student type" fullWidth value={value.category ?? ''} onChange={(e) => changeCategory(e.target.value)} readOnly={lock('course_placement')}>
                <MenuItem value="">Select student type</MenuItem>
                {value.category && !categories.includes(value.category) && (
                  <MenuItem value={value.category}>{value.category}</MenuItem>
                )}
                {categories.map((category) => <MenuItem key={category} value={category}>{category}</MenuItem>)}
              </AdmissionTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField select size="small" label="Admission type" fullWidth value={value.admission_type ?? ''} onChange={(e) => onChange({ admission_type: e.target.value || null })} readOnly={lock('course_placement')}>
                <MenuItem value="">Select type</MenuItem>
                {value.admission_type && !admissionTypes.includes(value.admission_type) && (
                  <MenuItem value={value.admission_type}>{value.admission_type}</MenuItem>
                )}
                {admissionTypes.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
              </AdmissionTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField select size="small" label="Quota" fullWidth value={value.quota ?? ''} onChange={(e) => onChange({ quota: e.target.value || null })} readOnly={lock('course_placement')}>
                <MenuItem value="">No quota</MenuItem>
                {value.quota && !quotas.includes(value.quota) && (
                  <MenuItem value={value.quota}>{value.quota}</MenuItem>
                )}
                {quotas.map((quota) => <MenuItem key={quota} value={quota}>{quota}</MenuItem>)}
              </AdmissionTextField>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <AdmissionTextField
                select
                size="small"
                label="Fee structure"
                fullWidth
                value={value.fee_structure_id ?? ''}
                onChange={(e) => onChange({ fee_structure_id: e.target.value || null })}
                helperText={selectedFee
                  ? `${selectedFee.service || 'All student types'} · total ₹${Number(selectedFee.total).toLocaleString('en-IN')}`
                  : 'Auto-updates with course, year, campus and student type.'}
               readOnly={lock('fee_record')}>
                <MenuItem value="">No fee structure</MenuItem>
                {value.fee_structure_id && !filteredFees.some((fee) => fee.id === value.fee_structure_id) && (
                  <MenuItem value={value.fee_structure_id}>{value.fee_structure_id}</MenuItem>
                )}
                {filteredFees.map((fee) => (
                  <MenuItem key={fee.id} value={fee.id}>{fee.name}{fee.code ? ` · ${fee.code}` : ''}</MenuItem>
                ))}
              </AdmissionTextField>
            </Grid>
          </Grid>
        </AdmissionSectionCard>

        <AdmissionSectionCard
          icon={Bus}
          title="Hostel & transport"
          subtitle="Switch student type or facilities; transport-specific fees apply automatically."
          tint="#0ea5e9"
          editKey="hostel_transport" editArea="hostel_transport"
        >
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              {facilityTile(
                hostelOn,
                (next) => applyContextPatch({ office_use: { ...office, hostel_allotted: next } as StudentOfficeUse }),
                'Hostel allotted',
                'Residential / boarding accommodation',
                '#8b5cf6',
                BedDouble,
                'Hostel allotted',
              )}
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              {facilityTile(
                transportOn,
                (next) => applyContextPatch({
                  office_use: {
                    ...office,
                    transport_allotted: next,
                    ...(next ? {} : { bus_route: '', stage: '' }),
                  } as StudentOfficeUse,
                }),
                'Transport / bus allotted',
                'School transport with route and stage',
                '#0ea5e9',
                Bus,
                'Transport allotted',
              )}
            </Grid>
            {transportOn && (
              <>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <AdmissionTextField
                    size="small"
                    label="Bus route"
                    fullWidth
                    value={office.bus_route ?? ''}
                    onChange={(e) => setOffice({ bus_route: e.target.value })}
                    placeholder="e.g. Route 4 — Kukatpally"
                   readOnly={lock('hostel_transport')} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <AdmissionTextField
                    size="small"
                    label="Stage"
                    fullWidth
                    value={office.stage ?? ''}
                    onChange={(e) => setOffice({ stage: e.target.value })}
                    placeholder="e.g. Stage 2 — Miyapur"
                   readOnly={lock('hostel_transport')} />
                </Grid>
              </>
            )}
          </Grid>
        </AdmissionSectionCard>

        <AdmissionSectionCard
          icon={Users}
          title="Guardians"
          subtitle="Parents / guardians linked to this admission."
          tint="#f59e0b"
          editKey="guardians" editArea="guardians"
        >
          <GuardianTable value={value.guardians ?? []} onChange={(g) => onChange({ guardians: g })} readOnly={lock('guardians') || !editing('guardians')} />
        </AdmissionSectionCard>

        <AdmissionSectionCard
          icon={MapPin}
          title="Addresses"
          subtitle="Correspondence and permanent address details."
          tint="#ec4899"
          editKey="addresses" editArea="addresses"
        >
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <AddressFields kind="correspondence" value={correspondence} onChange={(a) => {
                const rest = (value.addresses ?? []).filter((x) => x.kind !== 'correspondence')
                setAddresses([...rest, a])
              }} readOnly={lock('addresses') || !editing('addresses')} />
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <AddressFields kind="permanent" value={permanent} onChange={(a) => {
                const rest = (value.addresses ?? []).filter((x) => x.kind !== 'permanent')
                setAddresses([...rest, a])
              }} readOnly={lock('addresses') || !editing('addresses')} />
            </Grid>
          </Grid>
        </AdmissionSectionCard>
    </AdmissionTab>
  )
}
