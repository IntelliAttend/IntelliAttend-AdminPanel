/**
 * DeletedRecordView — display-only rendering of a deleted admission.
 *
 * A deleted admission is a tombstone: the collected data stays visible for
 * audit, but there is no intake UI — no text fields, no placeholders, just
 * the recorded values in labelled sections.
 */
import type { ReactNode } from 'react'
import { Box, Chip, Divider, Grid, Stack, Typography } from '@mui/material'
import { CheckCircle2 } from 'lucide-react'
import type { AdmissionDetail } from '../types'
import { useCampuses, usePrograms } from '../../structure/api/useStructure'
import { useSections } from '@hooks/useApi'

const pretty = (k: string) => k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
const isEmpty = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && v.length === 0)
const fmt = (v: unknown): string => {
  if (isEmpty(v)) return '—'
  if (typeof v === 'boolean') return v ? 'Yes' : 'No'
  if (Array.isArray(v)) return v.map(fmt).join(', ')
  return String(v)
}

type Entry = [string, ReactNode]

function Rows({ title, entries }: { title?: string; entries: Entry[] }) {
  const visible = entries.filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== '—')
  return (
    <Box sx={{ p: 2.5 }}>
      {title && (
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>{title}</Typography>
      )}
      {visible.length === 0 ? (
        <Typography variant="body2" color="text.secondary">No data collected.</Typography>
      ) : (
        <Grid container spacing={2}>
          {visible.map(([label, value]) => (
            <Grid key={label} size={{ xs: 12, sm: 6 }}>
              <Typography
                variant="caption"
                sx={{ color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}
              >
                {label}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600, mt: 0.25 }}>{value}</Typography>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  )
}

function entriesOf(obj: Record<string, unknown> | null | undefined, skip: string[] = []): Entry[] {
  if (!obj) return []
  const skipAll = ['id', 'admission_id', 'created_at', 'updated_at', ...skip]
  return Object.entries(obj)
    .filter(([k, v]) => !skipAll.includes(k) && !isEmpty(v))
    .map(([k, v]): Entry => [pretty(k), fmt(v)])
}

function joinParts(parts: unknown[]): string {
  return parts.filter((p) => !isEmpty(p)).map(fmt).join(', ')
}

export default function DeletedRecordView({ tab, detail }: { tab: number; detail: AdmissionDetail }) {
  const d = detail as unknown as Record<string, any>
  const { data: campuses = [] } = useCampuses()
  const { data: programs = [] } = usePrograms()
  const { data: sections = [] } = useSections()

  const campusName = campuses.find((c) => c.id === d.campus_id)?.name ?? d.campus_id
  const programName = programs.find((p) => p.id === d.programme_id)?.name ?? d.programme_id
  const sectionNameVal = sections.find((s) => s.id === d.section_id)?.name ?? d.section_id
  const studentFullName =
    joinParts([d.first_name, d.middle_name, d.last_name]) || d.student_name || d.full_name

  if (tab === 1) {
    return <Rows title="Additional Info" entries={entriesOf(d.additional_info)} />
  }

  if (tab === 2) {
    return (
      <Rows
        title="Fee Record"
        entries={[
          ['State', fmt(d.state)],
          ['Fee Structure', fmt(d.fee_structure_id)],
          ['Fee Selected At', fmt(d.fee_selected_at)],
          ['Approved By', fmt(d.approved_by)],
          ['Approved At', fmt(d.approved_at)],
          ['Enrolled At', fmt(d.enrolled_at)],
          ['Student ID', fmt(d.student_id)],
        ]}
      />
    )
  }

  if (tab === 3) {
    const obsText = (Array.isArray(d.medical_observations) ? d.medical_observations : [])
      .map((o: any) => joinParts([o.recorded_on, o.symptoms, o.observations, o.notes]))
      .filter(Boolean).join(' | ')
    const illText = (Array.isArray(d.illness_records) ? d.illness_records : [])
      .map((o: any) => joinParts([o.recorded_on, o.illness_name ?? o.illness, o.notes]))
      .filter(Boolean).join(' | ')
    return (
      <Rows
        title="Medical Record"
        entries={[
          ['Allergies', fmt(d.allergies)],
          ['Chronic Conditions', fmt(d.chronic_conditions)],
          ['Medication', fmt(d.medication)],
          ['Medical Notes', fmt(d.medical_notes ?? d.medical_note?.notes)],
          ['Observations', obsText || undefined],
          ['Illness Records', illText || undefined],
        ]}
      />
    )
  }

  if (tab === 4) {
    const siblings: any[] = Array.isArray(d.siblings) ? d.siblings : []
    if (siblings.length === 0) return <Rows title="Sibling" entries={[]} />
    return (
      <Stack divider={<Divider />}>
        {siblings.map((s, i) => (
          <Rows key={i} title={`Sibling ${i + 1}`} entries={entriesOf(s)} />
        ))}
      </Stack>
    )
  }

  if (tab === 5) {
    return (
      <Stack divider={<Divider />}>
        <Rows
          title="Office Use"
          entries={[
            ['Source', fmt(d.source)],
            ['Campaign', fmt(d.campaign)],
            ['Counsellor', fmt(d.counsellor)],
            ['Enquiry Fee', fmt(d.enquiry_fee)],
            ['Remarks', fmt(d.remarks)],
          ]}
        />
        {d.office_use && (
          <Rows title="Office record" entries={entriesOf(d.office_use)} />
        )}
      </Stack>
    )
  }

  if (tab === 6) {
    const docs: any[] = Array.isArray(d.documents) ? d.documents : []
    if (docs.length === 0) return <Rows title="Documents" entries={[]} />
    return (
      <Stack divider={<Divider />}>
        {docs.map((doc: any, i: number) => (
          <Rows
            key={doc.id ?? i}
            title={fmt(doc.document_title ?? doc.doc_type ?? `Document ${i + 1}`)}
            entries={[
              ['Type', fmt(doc.doc_type)],
              ['Received On', fmt(doc.received_on)],
              ['Received By', fmt(doc.received_by)],
              ['Location', fmt(doc.doc_location)],
              ['Verification', doc.verified_at ? `Verified${doc.verified_by ? ` by ${doc.verified_by}` : ''}` : 'Not verified'],
            ]}
          />
        ))}
      </Stack>
    )
  }

  if (tab === 7) {
    const photos: any[] = Array.isArray(d.family_photos) ? d.family_photos : []
    if (photos.length === 0) return <Rows title="Family Photo" entries={[]} />
    return (
      <Box sx={{ p: 2.5 }}>
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Family Photo</Typography>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          {photos.map((photo: any, i: number) => (
            <Box key={photo.id ?? i} sx={{ width: 160 }}>
              {photo.url ? (
                <Box component="img" src={photo.url} alt={fmt(photo.caption)} sx={{ width: 160, height: 120, objectFit: 'cover', borderRadius: 2, border: '1px solid', borderColor: 'divider' }} />
              ) : (
                <Box sx={{ width: 160, height: 120, borderRadius: 2, border: '1px solid', borderColor: 'divider', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'text.secondary', fontSize: '0.78rem' }}>
                  {fmt(photo.attachment_name ?? 'Photo')}
                </Box>
              )}
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                {fmt(photo.caption ?? photo.attachment_name)}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Box>
    )
  }

  if (tab === 8) {
    const notes: any[] = Array.isArray(d.notes) ? d.notes : []
    if (notes.length === 0) return <Rows title="Notes" entries={[]} />
    return (
      <Box sx={{ p: 2.5 }}>
        <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Notes</Typography>
        <Stack spacing={1.5}>
          {notes.map((n: any, i: number) => (
            <Box key={n.id ?? i} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1.5 }}>
              <Typography variant="body2">{fmt(n.note_text ?? n.text)}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                {joinParts([n.recorded_by, n.created_at])}
              </Typography>
            </Box>
          ))}
        </Stack>
      </Box>
    )
  }

  // tab 0 — Admission Info (default)
  const guardians: any[] = Array.isArray(d.guardians) ? d.guardians : []
  const addresses: any[] = Array.isArray(d.addresses) ? d.addresses : []
  const contacts: any[] = Array.isArray(d.contacts) ? d.contacts : []
  const emergency = contacts.find((c: any) => c.kind === 'emergency')
  const performance = contacts.find((c: any) => c.kind === 'performance')
  const addrText = (a: any) => joinParts([a?.house_no, a?.street, a?.city, a?.state_name, a?.pincode])

  return (
    <Stack divider={<Divider />}>
      <Rows
        title="Identity & Placement"
        entries={[
          ['Student', studentFullName],
          ['Application No', fmt(d.application_no)],
          ['Admission No', fmt(d.admission_no)],
          ['Date of Birth', fmt(d.dob)],
          ['Gender', fmt(d.gender)],
          ['Blood Group', fmt(d.blood_group)],
          ['Admission Date', fmt(d.admission_date)],
          ['Category', fmt(d.category)],
          ['Admission Type', fmt(d.admission_type)],
          ['Academic Year', fmt(d.academic_year)],
          ['Campus', fmt(campusName)],
          ['Course', fmt(programName)],
          ['Section', fmt(sectionNameVal)],
          ['Roll Number', fmt(d.roll_number)],
        ]}
      />
      <Rows
        title="Guardian"
        entries={[
          ['Guardian Name', fmt(d.guardian_name)],
          ['Relation', fmt(d.guardian_relation)],
          ['Occupation', fmt(d.guardian_occupation)],
          ['Phone', d.guardian_phone_verified_at ? (
            <Stack direction="row" spacing={1} alignItems="center">
              <span>{fmt(d.guardian_phone)}</span>
              <Chip icon={<CheckCircle2 size={13} />} label="Verified" color="success" size="small" sx={{ height: 20, fontSize: '0.68rem' }} />
            </Stack>
          ) : fmt(d.guardian_phone)],
          ['Email', fmt(d.guardian_email)],
          ...guardians.flatMap((g: any, i: number): Entry[] => [
            [`Guardian ${guardians.length > 1 ? i + 1 : ''} · Relation`.trim(), fmt(g.relation)],
            [`Guardian ${guardians.length > 1 ? i + 1 : ''} · Name`.trim(), fmt(g.name)],
            [`Guardian ${guardians.length > 1 ? i + 1 : ''} · Occupation`.trim(), fmt(g.occupation)],
            [`Guardian ${guardians.length > 1 ? i + 1 : ''} · Mobile`.trim(), fmt(g.mobile_phone)],
          ]),
        ]}
      />
      <Rows
        title="Address & Contacts"
        entries={[
          ['Address', joinParts([d.address, d.house_name]) || undefined],
          ['City', fmt(d.city)],
          ['State', fmt(d.state_name)],
          ['Pincode', fmt(d.pincode)],
          ...addresses.map((a: any, i: number): Entry => [`${pretty(fmt(a.kind) || 'Address')} ${addresses.length > 1 ? i + 1 : ''}`.trim(), addrText(a)]),
          ['Emergency Contact', emergency ? joinParts([emergency.name, emergency.phone, emergency.email]) : undefined],
          ['Performance Contact', performance ? joinParts([performance.name, performance.phone, performance.email]) : undefined],
          ['Student Mobile', fmt(d.student_mobile)],
          ['Student Email', fmt(d.student_email)],
        ]}
      />
      <Rows
        title="Previous Education"
        entries={[
          ['Previous School', fmt(d.previous_school)],
          ['Previous Class', fmt(d.previous_class)],
          ['Previous Board', fmt(d.previous_board)],
          ['Previous Percentage', d.previous_percentage != null ? fmt(d.previous_percentage) : undefined],
          ['Previous Year', fmt(d.previous_year)],
        ]}
      />
    </Stack>
  )
}
