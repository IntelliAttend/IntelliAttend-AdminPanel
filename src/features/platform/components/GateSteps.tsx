/* Five-gate onboarding form steps. Staged only — nothing is committed until publish. */
import {
  Box, Checkbox, Divider, FormControlLabel, MenuItem, Stack,
  TextField, Typography,
} from '@mui/material'
import AssetUploadField, { type AssetRefValue } from './AssetUploadField'
import DateField from '@shared/components/DateField'
import GatePanel from './GatePanel'
import SecretRefField, { type VaultRefValue } from './SecretRefField'
import StartCounterFields, { type StartCounter } from './StartCounterFields'

const PRIMARY_LANGUAGE: Record<string, string> = {
  Telangana: 'te', 'Andhra Pradesh': 'te', Karnataka: 'kn', 'Tamil Nadu': 'ta',
  Maharashtra: 'mr', Kerala: 'ml', 'West Bengal': 'bn', Gujarat: 'gu',
  Rajasthan: 'hi', 'Uttar Pradesh': 'hi', Delhi: 'hi', Punjab: 'pa', Odisha: 'or',
}

const LANG_LABELS: Record<string, string> = {
  en: 'English', te: 'Telugu', kn: 'Kannada', ta: 'Tamil', mr: 'Marathi',
  ml: 'Malayalam', bn: 'Bengali', gu: 'Gujarati', hi: 'Hindi', pa: 'Punjabi', or: 'Odia',
}

const GOVT_CODE_LABELS: Record<string, string> = {
  udise_plus: 'UDISE+ code',
  board_name: 'Affiliation board',
  board_affiliation_no: 'Board affiliation number',
  school_code: 'School code',
  state_recognition_no: 'State recognition number',
}

const RETENTION_LABELS: Record<string, string> = {
  processing_logs: 'Activity logs — keep for (days)',
  financial_tax: 'Financial / tax records — keep for (years)',
  contracts: 'Contracts — keep for (years)',
  academic_tc: 'Transfer certificates — retention',
}

/** ISO datetime stored in gate payloads, edited with the IntelliAttend themed calendar. */
function IsoDateTimeField({ label, value, onChange }: {
  label: string
  value: string | null | undefined
  onChange: (next: string | null) => void
}) {
  const pad = (n: number) => String(n).padStart(2, '0')
  const parsed = value ? new Date(value) : null
  const valid = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null
  const datePart = valid
    ? `${valid.getFullYear()}-${pad(valid.getMonth() + 1)}-${pad(valid.getDate())}`
    : ''
  const timePart = valid ? `${pad(valid.getHours())}:${pad(valid.getMinutes())}` : '12:00'

  const commit = (date: string, time: string) => {
    if (!date) { onChange(null); return }
    const next = new Date(`${date}T${time || '12:00'}:00`)
    onChange(Number.isNaN(next.getTime()) ? null : next.toISOString())
  }

  return (
    <Stack spacing={1}>
      <DateField
        label={label}
        value={datePart}
        onChange={(date) => commit(date, timePart)}
        helperText="Pick the date and time — stored automatically in ISO format."
      />
      <TextField
        label="Time"
        type="time"
        size="small"
        value={datePart ? timePart : ''}
        disabled={!datePart}
        slotProps={{
          inputLabel: { shrink: true },
          input: { sx: { maxWidth: 180 } },
        }}
        onChange={(e) => commit(datePart, e.target.value)}
      />
    </Stack>
  )
}

export default function GateSteps({ step, gates, setGates, institutionId, archetype, stateName }: {
  step: number
  gates: any
  setGates: (next: any) => void
  institutionId: string
  archetype: string
  stateName: string
}) {
  const patch = (gate: string, value: any) => setGates({ ...gates, [gate]: value })
  const nested = (gate: string, key: string, value: any) =>
    patch(gate, { ...gates[gate], [key]: value })
  const setAsset = (gate: string, field: string, asset: AssetRefValue | null) => {
    const section = { ...gates[gate] }
    if (field.startsWith('assets.')) {
      section.assets = { ...section.assets, [field.split('.')[1]]: asset }
    } else {
      section[field] = asset
    }
    patch(gate, section)
  }
  const primary = PRIMARY_LANGUAGE[stateName] ?? 'en'
  const isK12 = archetype === 'k12_school'
  const isCollege = archetype === 'engineering_college' || archetype === 'university'
  const isCoaching = archetype === 'coaching_center'
  const codes = gates.legal.govt_codes

  if (step === 2) return (
    <GatePanel title="1 · Legal & Statutory Identity" note="Every printed document depends on these facts.">
      <Stack spacing={1.5}>
        <TextField label="Legal entity name" value={gates.legal.legal_name}
          onChange={(e) => nested('legal', 'legal_name', e.target.value)} />
        <TextField select label="Entity type" value={gates.legal.entity_type}
          onChange={(e) => nested('legal', 'entity_type', e.target.value)}>
          {(['trust', 'society', 'section8_company', 'company', 'llp', 'proprietorship'] as const).map((v) =>
            <MenuItem key={v} value={v}>{v.replaceAll('_', ' ')}</MenuItem>)}
        </TextField>
        <TextField label="Registration number" value={gates.legal.registration_no}
          onChange={(e) => nested('legal', 'registration_no', e.target.value)} />
        {isCoaching && (
          <TextField select label="Registration authority" value={gates.legal.registration_authority ?? ''}
            onChange={(e) => nested('legal', 'registration_authority', e.target.value)}>
            {['company', 'llp', 'shop_establishment', 'udyam'].map((v) =>
              <MenuItem key={v} value={v}>{v}</MenuItem>)}
          </TextField>
        )}
        <TextField label="PAN" value={gates.legal.pan}
          helperText="10 characters, e.g. AAAPL1234C"
          onChange={(e) => nested('legal', 'pan', e.target.value.toUpperCase())} />
        <TextField label="GSTIN (if any)" value={gates.legal.gstin ?? ''}
          helperText="15 characters, e.g. 36AAAPL1234C1Z5"
          onChange={(e) => nested('legal', 'gstin', e.target.value.toUpperCase() || null)} />
        <FormControlLabel control={<Checkbox checked={gates.legal.gst_exempt_below_threshold}
          onChange={(e) => nested('legal', 'gst_exempt_below_threshold', e.target.checked)} />}
          label="GST exempt below threshold (coaching)" />
        <Divider />
        <Typography variant="subtitle2">Government codes</Typography>
        {!archetype && (
          <Typography variant="caption" color="text.secondary">
            Showing school codes by default — pick the institution type in Step 1 to see the right set.
          </Typography>
        )}
        {(isK12 || !archetype) && (
          <Stack spacing={1.5}>
            {(['udise_plus', 'board_name', 'board_affiliation_no', 'school_code', 'state_recognition_no'] as const).map((key) => (
              <TextField key={key} label={GOVT_CODE_LABELS[key]} value={codes[key] ?? ''}
                onChange={(e) => nested('legal', 'govt_codes', { ...codes, [key]: e.target.value })} />
            ))}
          </Stack>
        )}
        {isCollege && (
          <Stack spacing={1.5}>
            <TextField label="AISHE code" value={codes.aishe_code ?? ''}
              onChange={(e) => nested('legal', 'govt_codes', { ...codes, aishe_code: e.target.value })} />
            <TextField select label="Regulatory body" value={codes.regulatory_body ?? ''}
              onChange={(e) => nested('legal', 'govt_codes', { ...codes, regulatory_body: e.target.value })}>
              {['aicte', 'ugc', 'pci', 'bci', 'nmc', 'state_council'].map((v) =>
                <MenuItem key={v} value={v}>{v}</MenuItem>)}
            </TextField>
            <TextField label="Regulatory approval id" value={codes.regulatory_approval_id ?? ''}
              onChange={(e) => nested('legal', 'govt_codes', { ...codes, regulatory_approval_id: e.target.value })} />
            <TextField label="Affiliating university code" value={codes.affiliating_university_code ?? ''}
              onChange={(e) => nested('legal', 'govt_codes', { ...codes, affiliating_university_code: e.target.value })} />
            <FormControlLabel control={<Checkbox checked={Boolean(codes.autonomous_status)}
              onChange={(e) => nested('legal', 'govt_codes', { ...codes, autonomous_status: e.target.checked })} />}
              label="Autonomous status" />
          </Stack>
        )}
        {isCoaching && <Typography variant="caption">UDISE+ / AISHE / AICTE are not applicable.</Typography>}
        <Divider />
        <Typography variant="subtitle2">Authorized signatory</Typography>
        <TextField label="Name" value={gates.legal.signatory.name}
          onChange={(e) => nested('legal', 'signatory', { ...gates.legal.signatory, name: e.target.value })} />
        <TextField label="Designation" value={gates.legal.signatory.designation}
          onChange={(e) => nested('legal', 'signatory', { ...gates.legal.signatory, designation: e.target.value })} />
        <AssetUploadField institutionId={institutionId} label="Signature image" kind="onboarding_signature"
          value={gates.legal.signatory.signature_asset}
          onChange={(a) => nested('legal', 'signatory', { ...gates.legal.signatory, signature_asset: a })} />
        <Divider />
        <Typography variant="caption" color="text.secondary">
          Pending statutory exceptions are approved by platform operators, not entered here.
        </Typography>
      </Stack>
    </GatePanel>
  )

  if (step === 3) return (
    <GatePanel title="2 · Official Branding Assets" note="Stored in object storage; only sha256 is bound into the snapshot.">
      <Stack spacing={1}>
        <AssetUploadField institutionId={institutionId} label="Logo" kind="onboarding_logo"
          value={gates.legal.assets?.logo} onChange={(a) => setAsset('legal', 'assets.logo', a)} />
        <AssetUploadField institutionId={institutionId} label="Letterhead" kind="onboarding_letterhead"
          value={gates.legal.assets?.letterhead} onChange={(a) => setAsset('legal', 'assets.letterhead', a)} />
        <AssetUploadField institutionId={institutionId} label="Seal" kind="onboarding_seal"
          value={gates.legal.assets?.seal} onChange={(a) => setAsset('legal', 'assets.seal', a)} />
      </Stack>
    </GatePanel>
  )

  if (step === 4) return (
    <GatePanel title="3 · DPDP & Consent" note="Data Fiduciary obligations under DPDP Act 2023 / Rules 2025.">
      <Stack spacing={1.5}>
        <AssetUploadField institutionId={institutionId} label="MSA" kind="onboarding_contract" docSubtype="msa"
          value={gates.compliance.msa_ref} onChange={(a) => nested('compliance', 'msa_ref', a)} />
        <AssetUploadField institutionId={institutionId} label="Order form" kind="onboarding_contract" docSubtype="order_form"
          value={gates.compliance.order_form_ref} onChange={(a) => nested('compliance', 'order_form_ref', a)} />
        <AssetUploadField institutionId={institutionId} label="DPA" kind="onboarding_contract" docSubtype="dpa"
          value={gates.compliance.dpa_ref} onChange={(a) => nested('compliance', 'dpa_ref', a)} />
        <FormControlLabel control={<Checkbox checked={gates.compliance.dpa_accepted}
          onChange={(e) => nested('compliance', 'dpa_accepted', e.target.checked)} />} label="DPA accepted" />
        <TextField label="DPA signatory" value={gates.compliance.dpa_signatory}
          onChange={(e) => nested('compliance', 'dpa_signatory', e.target.value)} />
        <IsoDateTimeField label="DPA accepted at" value={gates.compliance.dpa_accepted_at}
          onChange={(v) => nested('compliance', 'dpa_accepted_at', v)} />
        <Divider />
        <Typography variant="subtitle2">Grievance Officer</Typography>
        {(['name', 'email', 'phone', 'address'] as const).map((key) => (
          <TextField key={key} label={key[0].toUpperCase() + key.slice(1)} value={gates.compliance.grievance_officer[key]}
            onChange={(e) => nested('compliance', 'grievance_officer',
              { ...gates.compliance.grievance_officer, [key]: e.target.value })} />
        ))}
        <TextField label="SLA days (1–90)" type="number" value={gates.compliance.grievance_officer.sla_days}
          onChange={(e) => nested('compliance', 'grievance_officer',
            { ...gates.compliance.grievance_officer, sla_days: Number(e.target.value) })} />
        <Divider />
        <Typography variant="subtitle2">Consent notices</Typography>
        {['en', primary].filter((v, i, a) => a.indexOf(v) === i).map((lang) => (
          <TextField key={lang} label={`${LANG_LABELS[lang] ?? lang} consent notice`}
            value={gates.compliance.notices_by_lang[lang]?.body_text ?? ''}
            onChange={(e) => nested('compliance', 'notices_by_lang', {
              ...gates.compliance.notices_by_lang,
              [lang]: { version: 'v1', body_text: e.target.value },
            })} multiline minRows={2} />
        ))}
        <Divider />
        <Typography variant="subtitle2">Retention</Typography>
        {(['processing_logs', 'financial_tax', 'contracts', 'academic_tc'] as const).map((key) => (
          <TextField key={key} label={RETENTION_LABELS[key]} value={String(gates.compliance.retention[key])}
            helperText={key === 'academic_tc' ? 'Usually "permanent" for transfer certificates.' : undefined}
            onChange={(e) => nested('compliance', 'retention', {
              ...gates.compliance.retention,
              [key]: key === 'academic_tc' ? e.target.value : Number(e.target.value),
            })} />
        ))}
      </Stack>
    </GatePanel>
  )

  if (step === 5) return (
    <GatePanel title="4 · Fee Firms & Register Continuity" note="For each register series, enter the last number used on paper so numbering continues without collisions.">
      <Stack spacing={1.5}>
        {gates.financial.firms.map((firm: any, idx: number) => (
          <Box key={idx} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
            <Typography variant="subtitle2">Firm {idx + 1}</Typography>
            <TextField label="Code" value={firm.code} onChange={(e) => {
              const firms = [...gates.financial.firms]
              firms[idx] = { ...firm, code: e.target.value }
              nested('financial', 'firms', firms)
            }} />
            <TextField label="Name" value={firm.name} onChange={(e) => {
              const firms = [...gates.financial.firms]
              firms[idx] = { ...firm, name: e.target.value }
              nested('financial', 'firms', firms)
            }} />
            <TextField label="Firm GSTIN" value={firm.gstin ?? ''} onChange={(e) => {
              const firms = [...gates.financial.firms]
              firms[idx] = { ...firm, gstin: e.target.value.toUpperCase() || null }
              nested('financial', 'firms', firms)
            }} />
            <FormControlLabel control={<Checkbox checked={firm.taxable} onChange={(e) => {
              const firms = [...gates.financial.firms]
              firms[idx] = { ...firm, taxable: e.target.checked }
              nested('financial', 'firms', firms)
            }} />} label="Taxable firm" />
            <SecretRefField label={`Firm ${idx + 1} gateway`} value={firm.gateway_ref}
              onChange={(ref: VaultRefValue) => {
                const firms = [...gates.financial.firms]
                firms[idx] = { ...firm, gateway_ref: ref }
                nested('financial', 'firms', firms)
              }} />
          </Box>
        ))}
        <TextField label="Default GSTIN" value={gates.financial.default_gstin}
          onChange={(e) => nested('financial', 'default_gstin', e.target.value.toUpperCase())} />
        <Divider />
        <StartCounterFields value={gates.financial.counters as StartCounter[]}
          onChange={(counters) => nested('financial', 'counters', counters)} />
        <Divider />
        <TextField label="Fiscal year start month" type="number" value={gates.financial.policies.fiscal_year_start_month}
          onChange={(e) => nested('financial', 'policies',
            { ...gates.financial.policies, fiscal_year_start_month: Number(e.target.value) })} />
        <TextField label="Late fee rule" value={gates.financial.policies.late_fee_rule}
          onChange={(e) => nested('financial', 'policies',
            { ...gates.financial.policies, late_fee_rule: e.target.value })} />
        <TextField label="Concession ceiling (INR)" type="number" value={gates.financial.policies.concession_ceiling}
          onChange={(e) => nested('financial', 'policies',
            { ...gates.financial.policies, concession_ceiling: Number(e.target.value) })} />
        <TextField label="Refund policy" value={gates.financial.policies.refund_policy}
          onChange={(e) => nested('financial', 'policies',
            { ...gates.financial.policies, refund_policy: e.target.value })} />
      </Stack>
    </GatePanel>
  )

  if (step === 6) return (
    <GatePanel title="5 · Domain & Communication" note="Operator-attested channels; no invented verification.">
      <Stack spacing={1.5}>
        <TextField select label="Domain mode" value={gates.comms.domain.mode}
          onChange={(e) => nested('comms', 'domain', { ...gates.comms.domain, mode: e.target.value })}>
          <MenuItem value="platform_subdomain">Provided web address (subdomain)</MenuItem>
          <MenuItem value="custom_domain">Own domain</MenuItem>
        </TextField>
        {gates.comms.domain.mode === 'custom_domain' && (
          <>
            <TextField label="Host (bare FQDN)" value={gates.comms.domain.host ?? ''}
              onChange={(e) => nested('comms', 'domain', { ...gates.comms.domain, host: e.target.value })} />
            <FormControlLabel control={<Checkbox checked={gates.comms.domain.dns_attested}
              onChange={(e) => nested('comms', 'domain', { ...gates.comms.domain, dns_attested: e.target.checked })} />}
              label="DNS attested" />
            <FormControlLabel control={<Checkbox checked={gates.comms.domain.tls_attested}
              onChange={(e) => nested('comms', 'domain', { ...gates.comms.domain, tls_attested: e.target.checked })} />}
              label="TLS attested" />
            <TextField label="Evidence ref" value={gates.comms.domain.evidence_ref ?? ''}
              onChange={(e) => nested('comms', 'domain', { ...gates.comms.domain, evidence_ref: e.target.value })} />
          </>
        )}
        <Divider />
        <TextField select label="Email mode" value={gates.comms.email_mode}
          onChange={(e) => nested('comms', 'email_mode', e.target.value)}>
          <MenuItem value="platform_default">Platform email service</MenuItem>
          <MenuItem value="custom_smtp">Own SMTP server</MenuItem>
        </TextField>
        {gates.comms.email_mode === 'custom_smtp' && (
          <>
            <SecretRefField label="SMTP" value={gates.comms.smtp_ref}
              onChange={(ref) => nested('comms', 'smtp_ref', ref)} />
            <FormControlLabel control={<Checkbox checked={gates.comms.spf_dkim_attested}
              onChange={(e) => nested('comms', 'spf_dkim_attested', e.target.checked)} />} label="SPF/DKIM attested" />
          </>
        )}
        <Divider />
        <FormControlLabel control={<Checkbox checked={gates.comms.sms.enabled}
          onChange={(e) => nested('comms', 'sms', { ...gates.comms.sms, enabled: e.target.checked })} />}
          label="SMS enabled" />
        {gates.comms.sms.enabled ? (
          <Stack spacing={1.5}>
            <TextField label="DLT entity id" value={gates.comms.sms.dlt_entity_id}
              onChange={(e) => nested('comms', 'sms', { ...gates.comms.sms, dlt_entity_id: e.target.value })} />
            <TextField label="Sender header (6 chars)" value={gates.comms.sms.dlt_sender_header}
              onChange={(e) => nested('comms', 'sms', { ...gates.comms.sms, dlt_sender_header: e.target.value })} />
            <TextField label="Template IDs (comma separated)"
              value={(gates.comms.sms.dlt_template_ids ?? []).join(',')}
              onChange={(e) => nested('comms', 'sms', { ...gates.comms.sms,
                dlt_template_ids: e.target.value.split(',').map((v) => v.trim()).filter(Boolean) })} />
            <TextField label="DLT PE-TM chain id" value={gates.comms.sms.dlt_pe_tm_chain_id}
              onChange={(e) => nested('comms', 'sms', { ...gates.comms.sms, dlt_pe_tm_chain_id: e.target.value })} />
            <FormControlLabel control={<Checkbox checked={gates.comms.sms.dlt_pe_tm_chain_approved}
              onChange={(e) => nested('comms', 'sms',
                { ...gates.comms.sms, dlt_pe_tm_chain_approved: e.target.checked })} />}
              label="PE-TM chain approved" />
          </Stack>
        ) : (
          <FormControlLabel control={<Checkbox checked={gates.comms.sms.sms_disabled_attested}
            onChange={(e) => nested('comms', 'sms', { ...gates.comms.sms, sms_disabled_attested: e.target.checked })} />}
            label="SMS explicitly disabled" />
        )}
        <Divider />
        <FormControlLabel control={<Checkbox checked={gates.comms.waba.enabled}
          onChange={(e) => nested('comms', 'waba', { ...gates.comms.waba, enabled: e.target.checked })} />}
          label="WhatsApp Business enabled" />
        {gates.comms.waba.enabled && <SecretRefField label="WABA" value={gates.comms.waba.ref}
          onChange={(ref) => nested('comms', 'waba', { ...gates.comms.waba, ref })} />}
      </Stack>
    </GatePanel>
  )

  return (
    <GatePanel title="6 · Governance Sign-off" note="Named owners create the audit trail for this configuration.">
      <Stack spacing={1.5}>
        <TextField label="Academic owner name" value={gates.governance.academic_owner.name}
          onChange={(e) => nested('governance', 'academic_owner',
            { ...gates.governance.academic_owner, name: e.target.value })} />
        <TextField label="Academic owner email" value={gates.governance.academic_owner.email}
          onChange={(e) => nested('governance', 'academic_owner',
            { ...gates.governance.academic_owner, email: e.target.value })} />
        <TextField label="Accounts owner name" value={gates.governance.accounts_owner.name}
          onChange={(e) => nested('governance', 'accounts_owner',
            { ...gates.governance.accounts_owner, name: e.target.value })} />
        <TextField label="Accounts owner email" value={gates.governance.accounts_owner.email}
          onChange={(e) => nested('governance', 'accounts_owner',
            { ...gates.governance.accounts_owner, email: e.target.value })} />
        <FormControlLabel control={<Checkbox checked={gates.governance.single_owner_attested}
          onChange={(e) => nested('governance', 'single_owner_attested', e.target.checked)} />}
          label="Single owner attested (small institution)" />
        <TextField label="Attested by" value={gates.governance.attested_by}
          onChange={(e) => nested('governance', 'attested_by', e.target.value)} />
        <IsoDateTimeField label="Attested at" value={gates.governance.attested_at}
          onChange={(v) => nested('governance', 'attested_at', v)} />
      </Stack>
    </GatePanel>
  )
}
