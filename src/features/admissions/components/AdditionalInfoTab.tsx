import { Grid, MenuItem } from '@mui/material'
import { Fingerprint, Landmark, Languages, ScanLine, UserRound } from 'lucide-react'
import { AdmissionSectionCard, AdmissionTab, AdmissionTextField } from './AdmissionSectionCard'
import type { AdmissionCreatePayload, StudentAdditionalInfo } from '../types'

interface Props {
  value: AdmissionCreatePayload
  onChange: (patch: Partial<AdmissionCreatePayload>) => void
  onSave: () => void
  saving: boolean
  readOnly?: boolean
}

const LANGUAGES = ['Telugu', 'Hindi', 'English', 'Tamil', 'Kannada', 'Malayalam', 'Marathi', 'Bengali', 'Gujarati', 'Punjabi', 'Urdu', 'Sanskrit', 'French', 'German', 'Other']
const RELIGIONS = ['Hindu', 'Muslim', 'Christian', 'Sikh', 'Buddhist', 'Jain', 'Parsi', 'Other']
const CASTE_CATEGORIES = ['General', 'OBC', 'SC', 'ST', 'EWS', 'Other']

export default function AdditionalInfoTab({ value, onChange, onSave, saving, readOnly = false }: Props) {
  const ai = value.additional_info ?? {}
  const set = (patch: Partial<StudentAdditionalInfo>) => {
    onChange({ additional_info: { ...ai, ...patch } as StudentAdditionalInfo })
  }

  const selectOptions = (current: string | null | undefined, options: string[], emptyLabel: string) => (
    <>
      <MenuItem value="">{emptyLabel}</MenuItem>
      {current && !options.includes(current) && <MenuItem value={current}>{current}</MenuItem>}
      {options.map((option) => <MenuItem key={option} value={option}>{option}</MenuItem>)}
    </>
  )

  return (
    <AdmissionTab title="Additional info" onSave={readOnly ? undefined : onSave} saving={saving} saveLabel="Save additional info">
      <AdmissionSectionCard
        icon={UserRound}
        title="Identity & nationality"
        subtitle="Personal background and place of origin."
        tint="#0d9488"
        editKey="additional_identity" editArea="additional_info"
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Nationality" fullWidth value={ai.nationality ?? ''} onChange={(e) => set({ nationality: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Mother tongue" fullWidth value={ai.mother_tongue ?? ''} onChange={(e) => set({ mother_tongue: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField select size="small" label="Religion" fullWidth value={ai.religion ?? ''} onChange={(e) => set({ religion: e.target.value || null })} readOnly={readOnly}>
              {selectOptions(ai.religion, RELIGIONS, 'Select religion')}
            </AdmissionTextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField select size="small" label="Caste category" fullWidth value={ai.caste_category ?? ''} onChange={(e) => set({ caste_category: e.target.value || null })} readOnly={readOnly}>
              {selectOptions(ai.caste_category, CASTE_CATEGORIES, 'Select category')}
            </AdmissionTextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Caste" fullWidth value={ai.caste ?? ''} onChange={(e) => set({ caste: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="House" fullWidth value={ai.house ?? ''} onChange={(e) => set({ house: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Country" fullWidth value={ai.country ?? ''} onChange={(e) => set({ country: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="District" fullWidth value={ai.district ?? ''} onChange={(e) => set({ district: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Taluka" fullWidth value={ai.taluka ?? ''} onChange={(e) => set({ taluka: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Place of birth" fullWidth value={ai.place_of_birth ?? ''} onChange={(e) => set({ place_of_birth: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Child ID" fullWidth value={ai.child_id ?? ''} onChange={(e) => set({ child_id: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Primary admission no." fullWidth value={ai.primary_admn_no ?? ''} onChange={(e) => set({ primary_admn_no: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
        </Grid>
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={Fingerprint}
        title="PII identifiers"
        subtitle="Sensitive identifiers stay masked on read and are shown only as last 4 characters."
        tint="#ef4444"
        editKey="additional_pii" editArea="additional_info"
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <AdmissionTextField size="small" label="Aadhaar card no." fullWidth value={ai.aadhaar_card_no ?? ''} onChange={(e) => set({ aadhaar_card_no: e.target.value || null })} placeholder="••••••••XXXX"  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <AdmissionTextField size="small" label="PAN / ration card no." fullWidth value={ai.pan_ration_card_no ?? ''} onChange={(e) => set({ pan_ration_card_no: e.target.value || null })} placeholder="••••••••XXXX"  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <AdmissionTextField size="small" label="Father Aadhaar no." fullWidth value={ai.father_aadhaar_no ?? ''} onChange={(e) => set({ father_aadhaar_no: e.target.value || null })} placeholder="••••••••XXXX"  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <AdmissionTextField size="small" label="Mother Aadhaar no." fullWidth value={ai.mother_aadhaar_no ?? ''} onChange={(e) => set({ mother_aadhaar_no: e.target.value || null })} placeholder="••••••••XXXX"  readOnly={readOnly} />
          </Grid>
        </Grid>
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={Landmark}
        title="Bank details"
        subtitle="Bank and government identifiers for fee settlements and records."
        tint="#0ea5e9"
        editKey="additional_bank" editArea="additional_info"
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Mother bank account no." fullWidth value={ai.mother_bank_acc_no ?? ''} onChange={(e) => set({ mother_bank_acc_no: e.target.value || null })} placeholder="••••••••XXXX"  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Bank name" fullWidth value={ai.bank_name ?? ''} onChange={(e) => set({ bank_name: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="APAAR ID" fullWidth value={ai.apaar_id ?? ''} onChange={(e) => set({ apaar_id: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="IFSC code" fullWidth value={ai.ifsc_code ?? ''} onChange={(e) => set({ ifsc_code: e.target.value || null })} placeholder="••••••••XXXX"  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Bank branch" fullWidth value={ai.bank_branch ?? ''} onChange={(e) => set({ bank_branch: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
        </Grid>
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={Languages}
        title="Languages & education"
        subtitle="Languages studied and education identifiers."
        tint="#8b5cf6"
        editKey="additional_languages" editArea="additional_info"
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField select size="small" label="2nd language" fullWidth value={ai.second_language ?? ''} onChange={(e) => set({ second_language: e.target.value || null })} readOnly={readOnly}>
              {selectOptions(ai.second_language, LANGUAGES, 'Select language')}
            </AdmissionTextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField select size="small" label="3rd language" fullWidth value={ai.third_language ?? ''} onChange={(e) => set({ third_language: e.target.value || null })} readOnly={readOnly}>
              {selectOptions(ai.third_language, LANGUAGES, 'Select language')}
            </AdmissionTextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="Previous school class" fullWidth value={ai.previous_school_class ?? ''} onChange={(e) => set({ previous_school_class: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="PEN no." fullWidth value={ai.pen_no ?? ''} onChange={(e) => set({ pen_no: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <AdmissionTextField size="small" label="NCC no." fullWidth value={ai.ncc_no ?? ''} onChange={(e) => set({ ncc_no: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
        </Grid>
      </AdmissionSectionCard>

      <AdmissionSectionCard
        icon={ScanLine}
        title="Identification marks"
        subtitle="Visible identification marks for student verification."
        tint="#f59e0b"
        editKey="additional_marks" editArea="additional_info"
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <AdmissionTextField size="small" label="Identification mark 1" fullWidth value={ai.identification_mark_1 ?? ''} onChange={(e) => set({ identification_mark_1: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <AdmissionTextField size="small" label="Identification mark 2" fullWidth value={ai.identification_mark_2 ?? ''} onChange={(e) => set({ identification_mark_2: e.target.value || null })}  readOnly={readOnly} />
          </Grid>
        </Grid>
      </AdmissionSectionCard>
    </AdmissionTab>
  )
}
