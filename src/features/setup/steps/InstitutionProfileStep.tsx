/**
 * Step 1 — institution profile, branding & watermark setup.
 *
 * Progressive first-run profile: name → logo/banner/watermark → contact/address
 * → optional statutory codes. A sticky 3-tab live preview shows exactly how the
 * data will print on receipts, the portal and ID cards before saving.
 */
import { useEffect, useRef, useState } from 'react'
import {
  Accordion, AccordionDetails, AccordionSummary, Alert, Avatar, Box, Button,
  Checkbox, Chip, Divider, FormControl, FormControlLabel, Grid, InputLabel,
  MenuItem, Select, Slider, Stack, Tab, Tabs, TextField, Typography,
} from '@mui/material'
import { ChevronDown } from 'lucide-react'
import { InlineLoader, PageHeader, Panel } from '@features/platform/ui'
import {
  useInstitutionProfile, useRemoveInstitutionBanner, useRemoveInstitutionLogo,
  useRemoveInstitutionWatermark, useUpdateInstitutionProfile, useUploadInstitutionBanner,
  useUploadInstitutionLogo, useUploadInstitutionWatermark, type InstitutionProfile,
} from '@hooks/useApi'
import { apiErrorDetail } from '@shared/lib/apiErrors'

const TEXT_FIELDS = [
  'name', 'display_name', 'motto', 'managing_trust_name', 'established_year',
  'website_url', 'district', 'admissions_phone', 'whatsapp_number',
  'contact_email', 'contact_phone', 'address_line1', 'address_line2',
  'city', 'state', 'postal_code', 'country', 'timezone',
] as const
const BRANDING_FIELDS = [
  'primary_color', 'watermark_mode', 'watermark_opacity',
  'watermark_placement', 'watermark_apply_to',
] as const
const TIMEZONES = [
  'Asia/Kolkata', 'Asia/Dubai', 'Asia/Singapore', 'Asia/Kathmandu',
  'Europe/London', 'America/New_York', 'UTC',
]
const WATERMARK_TARGETS: [string, string][] = [
  ['receipts', 'Fee receipts'], ['vouchers', 'Vouchers'], ['admissions', 'Admission forms'],
  ['certificates', 'Certificates & TCs'], ['id_cards', 'ID cards'],
]

type Draft = Record<string, any>

const toDraft = (p: InstitutionProfile): Draft => {
  const d: Draft = {}
  for (const k of TEXT_FIELDS) d[k] = String((p as unknown as Record<string, unknown>)[k] ?? '')
  const b = p.branding
  d.primary_color = b?.primary_color ?? ''
  d.watermark_mode = b?.watermark_mode ?? 'auto'
  d.watermark_opacity = b?.watermark_opacity ?? 16
  d.watermark_placement = b?.watermark_placement ?? 'center'
  d.watermark_apply_to = { ...(b?.watermark_apply_to ?? {}) }
  d.official_codes = { ...(p.official_codes ?? {}) }
  return d
}

export default function InstitutionProfileStep() {
  const { data: profile, isLoading, isError, refetch } = useInstitutionProfile()
  const updateProfile = useUpdateInstitutionProfile()
  const uploadLogo = useUploadInstitutionLogo()
  const removeLogo = useRemoveInstitutionLogo()
  const uploadBanner = useUploadInstitutionBanner()
  const removeBanner = useRemoveInstitutionBanner()
  const uploadWatermark = useUploadInstitutionWatermark()
  const removeWatermark = useRemoveInstitutionWatermark()
  const logoRef = useRef<HTMLInputElement>(null)
  const bannerRef = useRef<HTMLInputElement>(null)
  const watermarkRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<Draft>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [previewTab, setPreviewTab] = useState(0)
  const [showDuplicate, setShowDuplicate] = useState(false)

  useEffect(() => {
    if (!profile) return
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from server profile */
    setDraft(toDraft(profile))
  }, [profile])

  if (isLoading) return <InlineLoader label="Loading your institution profile…" />
  if (isError || !profile) return (
    <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
      Could not load your institution profile.
    </Alert>
  )

  const branding = profile.branding
  const logoUrl = branding?.logo_url ?? profile.logo_url
  const bannerUrl = branding?.banner_url ?? null
  const watermarkUrl = branding?.watermark_url ?? null
  const primaryColor = draft.primary_color || branding?.suggested_primary_color || '#0F766E'
  const initials = (draft.display_name || draft.name || 'I').split(/\s+/).slice(0, 2)
    .map((w: string) => w[0]?.toUpperCase() ?? '').join('') || 'I'
  const set = (k: string, v: unknown) => { setDraft((d) => ({ ...d, [k]: v })); setNotice(null) }
  const setCode = (k: string, v: string) =>
    setDraft((d) => ({ ...d, official_codes: { ...(d.official_codes ?? {}), [k]: v } }))
  const setWatermarkTarget = (k: string, v: boolean) =>
    setDraft((d) => ({ ...d, watermark_apply_to: { ...(d.watermark_apply_to ?? {}), [k]: v } }))

  const save = async (fields: readonly string[], label: string) => {
    setNotice(null); setError(null)
    const patch: Record<string, unknown> = {}
    for (const k of fields) {
      const v = draft[k]
      patch[k] = typeof v === 'string' ? v.trim() : v
    }
    if (fields.includes('established_year')) {
      patch.established_year = draft.established_year ? Number(draft.established_year) : null
    }
    if (fields.includes('official_codes')) {
      patch.official_codes = Object.fromEntries(
        Object.entries(draft.official_codes ?? {}).filter(([, v]) => String(v ?? '').trim()),
      )
    }
    try {
      await updateProfile.mutateAsync(patch)
      setNotice(`${label} saved.`)
    } catch (e: unknown) { setError(apiErrorDetail(e, `Could not save ${label.toLowerCase()}.`)) }
  }

  const onUpload = async (file: File | undefined, kind: 'logo' | 'banner' | 'watermark') => {
    if (!file) return
    setNotice(null); setError(null)
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Image must be a PNG, JPG or WebP under 5 MB.')
      return
    }
    const fn = kind === 'logo' ? uploadLogo : kind === 'banner' ? uploadBanner : uploadWatermark
    try {
      await fn.mutateAsync(file)
      setNotice(`${kind === 'watermark' ? 'Custom watermark' : kind} updated — variants regenerated automatically.`)
    } catch (e: unknown) { setError(apiErrorDetail(e, 'Could not upload image.')) }
  }

  const removeAsset = async (kind: 'logo' | 'banner' | 'watermark') => {
    setNotice(null); setError(null)
    const fn = kind === 'logo' ? removeLogo : kind === 'banner' ? removeBanner : removeWatermark
    try {
      await fn.mutateAsync()
      setNotice(`${kind === 'watermark' ? 'Custom watermark' : kind} removed.`)
    } catch (e: unknown) { setError(apiErrorDetail(e, 'Could not remove image.')) }
  }

  const dirty = (keys: readonly string[]) => keys.some((k) => JSON.stringify(draft[k]) !== JSON.stringify(toDraft(profile)[k]))
  const type = profile.institution_type
  const codes: [string, string][] = type === 'k12'
    ? [['board_school_code', 'Board School Code (e.g. CBSE 5-digit)'], ['udise_code', 'UDISE+ Code (11-digit)'], ['state_recognition_no', 'State Recognition / NOC No.'], ['affiliation_valid_until', 'Affiliation Valid Until (YYYY-MM-DD)']]
    : ['college', 'university'].includes(type)
      ? [['aishe_code', 'AISHE Code (C-/U-/S-)'], ['affiliating_university', 'Affiliating University'], ['university_college_code', 'University College Code'], ['regulatory_approvals', 'Regulatory Approvals (AICTE / UGC / NAAC)']]
      : []
  const uploadBusy = uploadLogo.isPending || uploadBanner.isPending || uploadWatermark.isPending

  return (
    <Stack spacing={2}>
      <PageHeader
        title="Set up your institution"
        subtitle="Step 1 — your name, branding and contact details. Everything here powers receipts, ID cards, exam papers and your portal automatically."
        breadcrumb="Setup / Institution profile"
      />
      {notice && <Alert severity="success">{notice}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.5fr) minmax(320px, 1fr)' }, gap: 2, alignItems: 'start' }}>
        <Stack spacing={2}>
          {/* Card 1 — Institution identity */}
          <Panel title="Institution identity" subtitle="Short name for the app; working name for official documents.">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth size="small" label="Display name (short name)"
                  value={draft.display_name ?? ''} onChange={(e) => set('display_name', e.target.value)}
                  helperText="Sidebar, app bar, SMS/WhatsApp, ID badge (under 30 chars)." />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth size="small" label="Official working name"
                  value={draft.name ?? ''} onChange={(e) => set('name', e.target.value)}
                  helperText="Receipts, admission forms, report cards, portal." />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth size="small" label="Managing Trust / Society (optional)"
                  value={draft.managing_trust_name ?? ''} onChange={(e) => set('managing_trust_name', e.target.value)}
                  helperText="Printed as the top letterhead line." />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth size="small" label="Motto / Tagline (optional)"
                  value={draft.motto ?? ''} onChange={(e) => set('motto', e.target.value)}
                  helperText="Login screen, ID cards, letterhead." />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField fullWidth size="small" label="Year of establishment (optional)"
                  value={draft.established_year ?? ''} onChange={(e) => set('established_year', e.target.value)}
                  helperText="4-digit year, e.g. 2012." />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ pt: 1 }}>
                  <Chip size="small" color="default" variant="outlined" label="Verified Legal Record (Locked)" />
                </Stack>
                <Typography variant="body2" sx={{ mt: 1 }}>Legal name: {profile.legal_name || '—'}</Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  {profile.affiliation_board ? `${profile.affiliation_board} ${profile.affiliation_code ?? ''} · ` : ''}
                  Slug: {profile.slug} {profile.legal_locked ? '· locked after handover' : ''}
                </Typography>
              </Grid>
            </Grid>
            <Button sx={{ mt: 2 }} size="small" variant="contained"
              disabled={updateProfile.isPending || !dirty(['display_name', 'name', 'managing_trust_name', 'motto', 'established_year'])}
              onClick={() => void save(['display_name', 'name', 'managing_trust_name', 'motto', 'established_year'], 'Institution identity')}>
              Save identity
            </Button>
          </Panel>

          {/* Card 2 — Branding, banner & watermark */}
          <Panel title="Branding & document assets"
            subtitle="Upload once — logos, variants and print-safe watermarks propagate automatically.">
            <Stack spacing={2}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
                {logoUrl ? (
                  <Avatar src={logoUrl} alt="Institution logo" sx={{ width: 76, height: 76 }} />
                ) : (
                  <Avatar sx={{ width: 76, height: 76, bgcolor: primaryColor, fontSize: 26 }}>{initials}</Avatar>
                )}
                <Box>
                  <input ref={logoRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
                    onChange={(e) => { void onUpload(e.target.files?.[0], 'logo'); e.target.value = '' }} />
                  <Stack direction="row" spacing={1}>
                    <Button size="small" variant="outlined" disabled={uploadBusy} onClick={() => logoRef.current?.click()}>
                      {logoUrl ? 'Replace logo' : 'Upload logo'}
                    </Button>
                    {logoUrl && <Button size="small" color="error" disabled={uploadBusy} onClick={() => void removeAsset('logo')}>Remove</Button>}
                  </Stack>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                    PNG (transparent), JPG or WebP ≤ 5 MB. Auto-generates grayscale watermark + dominant brand colour.
                  </Typography>
                </Box>
              </Stack>
              <Divider />
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
                {bannerUrl ? (
                  <Box component="img" src={bannerUrl} alt="Portal banner"
                    sx={{ width: 140, height: 52, objectFit: 'cover', borderRadius: 1, border: '1px solid', borderColor: 'divider' }} />
                ) : (
                  <Box sx={{ width: 140, height: 52, borderRadius: 1, background: `linear-gradient(120deg, ${primaryColor}, #0F172A)` }} />
                )}
                <Box>
                  <input ref={bannerRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
                    onChange={(e) => { void onUpload(e.target.files?.[0], 'banner'); e.target.value = '' }} />
                  <Stack direction="row" spacing={1}>
                    <Button size="small" variant="outlined" disabled={uploadBusy} onClick={() => bannerRef.current?.click()}>
                      {bannerUrl ? 'Replace banner' : 'Upload portal banner'}
                    </Button>
                    {bannerUrl && <Button size="small" color="error" disabled={uploadBusy} onClick={() => void removeAsset('banner')}>Remove</Button>}
                  </Stack>
                  <Typography variant="caption" color="text.secondary" display="block">Optional 16:9 / 3:1 hero, ≤ 5 MB.</Typography>
                </Box>
              </Stack>
              <Divider />
              <Grid container spacing={2} alignItems="center">
                <Grid size={{ xs: 12, sm: 5 }}>
                  <TextField fullWidth size="small" label="Primary brand colour"
                    value={draft.primary_color ?? ''} placeholder="#0F766E"
                    onChange={(e) => set('primary_color', e.target.value)}
                    helperText={branding?.suggested_primary_color ? `Suggested from logo: ${branding.suggested_primary_color}` : 'Hex, e.g. #0F766E'} />
                </Grid>
                <Grid size={{ xs: 12, sm: 7 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Document watermark</InputLabel>
                    <Select label="Document watermark" value={draft.watermark_mode ?? 'auto'}
                      onChange={(e) => set('watermark_mode', e.target.value)}>
                      <MenuItem value="auto">Auto from Logo (default)</MenuItem>
                      <MenuItem value="custom">Custom Watermark Image</MenuItem>
                      <MenuItem value="text">Text Watermark</MenuItem>
                      <MenuItem value="off">Off</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                {draft.watermark_mode === 'custom' && (
                  <Grid size={{ xs: 12 }}>
                    <input ref={watermarkRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
                      onChange={(e) => { void onUpload(e.target.files?.[0], 'watermark'); e.target.value = '' }} />
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Button size="small" variant="outlined" disabled={uploadBusy} onClick={() => watermarkRef.current?.click()}>
                        {branding?.signature_present ? 'Upload custom watermark' : 'Upload custom watermark'}
                      </Button>
                      {watermarkUrl && <Button size="small" color="error" onClick={() => void removeAsset('watermark')}>Remove custom</Button>}
                    </Stack>
                  </Grid>
                )}
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Typography variant="caption" color="text.secondary">
                    Watermark opacity: {draft.watermark_opacity ?? 16}% (15–20% is optimal for office laser printers)
                  </Typography>
                  <Slider size="small" min={8} max={30} value={Number(draft.watermark_opacity ?? 16)}
                    onChange={(_, v) => set('watermark_opacity', v)} />
                </Grid>
                <Grid size={{ xs: 12, sm: 6 }}>
                  <FormControl fullWidth size="small">
                    <InputLabel>Placement</InputLabel>
                    <Select label="Placement" value={draft.watermark_placement ?? 'center'}
                      onChange={(e) => set('watermark_placement', e.target.value)}>
                      <MenuItem value="center">Centered Emblem</MenuItem>
                      <MenuItem value="tiled">Diagonal Tiled</MenuItem>
                    </Select>
                  </FormControl>
                </Grid>
                <Grid size={{ xs: 12 }}>
                  <Typography variant="caption" color="text.secondary">Apply watermark to</Typography>
                  <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                    {WATERMARK_TARGETS.map(([key, label]) => (
                      <FormControlLabel key={key} sx={{ mr: 1 }}
                        control={<Checkbox size="small" checked={Boolean(draft.watermark_apply_to?.[key])}
                          onChange={(e) => setWatermarkTarget(key, e.target.checked)} />}
                        label={<Typography variant="caption">{label}</Typography>} />
                    ))}
                  </Stack>
                </Grid>
              </Grid>
              <Button size="small" variant="contained"
                disabled={updateProfile.isPending || !dirty([...BRANDING_FIELDS])}
                onClick={() => void save([...BRANDING_FIELDS], 'Branding & watermark settings')}>
                Save branding settings
              </Button>
            </Stack>
          </Panel>

          {/* Card 3 — Contact & address */}
          <Panel title="Contact & address" subtitle="Printed on receipts, admission forms, TCs and portal headers.">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth size="small" label="Contact email" value={draft.contact_email ?? ''} onChange={(e) => set('contact_email', e.target.value)} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth size="small" label="Primary phone" value={draft.contact_phone ?? ''} onChange={(e) => set('contact_phone', e.target.value)} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth size="small" label="Admissions helpline (optional)" value={draft.admissions_phone ?? ''} onChange={(e) => set('admissions_phone', e.target.value)} /></Grid>
              <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth size="small" label="Official WhatsApp (optional)" value={draft.whatsapp_number ?? ''} onChange={(e) => set('whatsapp_number', e.target.value)} /></Grid>
              <Grid size={{ xs: 12 }}><TextField fullWidth size="small" label="Official website (optional)" value={draft.website_url ?? ''} onChange={(e) => set('website_url', e.target.value)} placeholder="https://school.edu.in" /></Grid>
              <Grid size={{ xs: 12 }}><TextField fullWidth size="small" label="Address line 1" value={draft.address_line1 ?? ''} onChange={(e) => set('address_line1', e.target.value)} /></Grid>
              <Grid size={{ xs: 12 }}><TextField fullWidth size="small" label="Address line 2" value={draft.address_line2 ?? ''} onChange={(e) => set('address_line2', e.target.value)} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth size="small" label="City / Town" value={draft.city ?? ''} onChange={(e) => set('city', e.target.value)} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth size="small" label="District" value={draft.district ?? ''} onChange={(e) => set('district', e.target.value)} helperText="Required by UDISE+ & state portals." /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth size="small" label="State" value={draft.state ?? ''} onChange={(e) => set('state', e.target.value)} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth size="small" label="PIN code" value={draft.postal_code ?? ''} onChange={(e) => set('postal_code', e.target.value)} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth size="small" label="Country" value={draft.country ?? ''} onChange={(e) => set('country', e.target.value)} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <FormControl fullWidth size="small">
                  <InputLabel>Timezone</InputLabel>
                  <Select label="Timezone" value={TIMEZONES.includes(draft.timezone) ? draft.timezone : 'Asia/Kolkata'}
                    onChange={(e) => set('timezone', e.target.value)}>
                    {TIMEZONES.map((tz) => <MenuItem key={tz} value={tz}>{tz}</MenuItem>)}
                  </Select>
                </FormControl>
              </Grid>
            </Grid>
            <Button sx={{ mt: 2 }} size="small" variant="contained"
              disabled={updateProfile.isPending}
              onClick={() => void save(TEXT_FIELDS, 'Contact and address')}>
              Save contact & address
            </Button>
          </Panel>

          {/* Card 4 — Official & statutory codes (collapsible, never blocks save) */}
          <Accordion disableGutters elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
            <AccordionSummary expandIcon={<ChevronDown size={18} />}>
              <Stack>
                <Typography variant="subtitle2" fontWeight={700}>Official & board codes</Typography>
                <Typography variant="caption" color="text.secondary">Complete now or later — never blocks setup.</Typography>
              </Stack>
            </AccordionSummary>
            <AccordionDetails>
              <Grid container spacing={2}>
                {codes.map(([key, label]) => (
                  <Grid key={key} size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth size="small" label={label}
                      value={draft.official_codes?.[key] ?? ''} onChange={(e) => setCode(key, e.target.value)} />
                  </Grid>
                ))}
                <Grid size={{ xs: 12 }}><Divider sx={{ my: 1 }} /><Typography variant="caption" color="text.secondary">Financial & tax (optional — all types)</Typography></Grid>
                {([['trust_reg_no', 'Trust / Society Reg. No.'], ['pan_number', 'Institution PAN'], ['gstin', 'GSTIN']] as [string, string][]).map(([key, label]) => (
                  <Grid key={key} size={{ xs: 12, sm: 4 }}>
                    <TextField fullWidth size="small" label={label}
                      value={draft.official_codes?.[key] ?? ''} onChange={(e) => setCode(key, e.target.value)} />
                  </Grid>
                ))}
              </Grid>
              <Button sx={{ mt: 2 }} size="small" variant="contained"
                disabled={updateProfile.isPending || !dirty(['official_codes'])}
                onClick={() => void save(['official_codes'], 'Official codes')}>
                Save official codes
              </Button>
            </AccordionDetails>
          </Accordion>
        </Stack>

        {/* Sticky live preview */}
        <Box sx={{ position: { lg: 'sticky' }, top: 80 }}>
          <Panel title="Live preview" subtitle="Updates as you type and upload.">
            <Tabs value={previewTab} onChange={(_, v) => setPreviewTab(v)} sx={{ mb: 2, minHeight: 36 }}>
              <Tab label="Receipt" sx={{ minHeight: 36, fontSize: 12 }} />
              <Tab label="Portal" sx={{ minHeight: 36, fontSize: 12 }} />
              <Tab label="ID card" sx={{ minHeight: 36, fontSize: 12 }} />
            </Tabs>
            {previewTab === 0 && (
              <Box sx={{ position: 'relative', border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2, minHeight: 250, overflow: 'hidden', bgcolor: '#fff' }}>
                {watermarkUrl && draft.watermark_mode !== 'off' && (
                  <Box component="img" src={watermarkUrl} alt="Watermark"
                    sx={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)', width: 140, opacity: 0.85, pointerEvents: 'none' }} />
                )}
                {draft.watermark_mode === 'text' && (
                  <Typography sx={{ position: 'absolute', top: '45%', left: '50%', transform: 'translate(-50%,-50%) rotate(-25deg)', color: 'rgba(0,0,0,0.14)', fontWeight: 800, fontSize: 16, textAlign: 'center', whiteSpace: 'nowrap', pointerEvents: 'none' }}>
                    {(draft.name || 'INSTITUTION NAME').toUpperCase()}
                  </Typography>
                )}
                {showDuplicate && (
                  <Typography sx={{ position: 'absolute', top: '55%', left: '50%', transform: 'translate(-50%,-50%) rotate(-20deg)', color: 'rgba(180,30,30,0.6)', fontWeight: 800, fontSize: 22, pointerEvents: 'none' }}>
                    DUPLICATE
                  </Typography>
                )}
                <Stack direction="row" spacing={1.5} alignItems="center">
                  {logoUrl ? <Avatar src={logoUrl} sx={{ width: 40, height: 40 }} /> : <Avatar sx={{ width: 40, height: 40, bgcolor: primaryColor }}>{initials}</Avatar>}
                  <Box>
                    {draft.managing_trust_name && <Typography variant="caption" color="text.secondary" display="block">{draft.managing_trust_name}</Typography>}
                    <Typography variant="subtitle2" fontWeight={800}>{draft.name || 'Official Working Name'}</Typography>
                    <Typography variant="caption" color="text.secondary" display="block">
                      {[profile.affiliation_board, profile.affiliation_code, draft.official_codes?.board_school_code, draft.official_codes?.udise_code].filter(Boolean).join(' · ') || 'Affiliation / Board codes'}
                    </Typography>
                  </Box>
                </Stack>
                <Divider sx={{ my: 1.5 }} />
                <Typography variant="caption" color="text.secondary" display="block">
                  {[draft.address_line1, draft.address_line2, draft.city, draft.district && draft.district !== draft.city ? draft.district : null, draft.state, draft.postal_code].filter(Boolean).join(', ') || 'Full address'}
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  {[draft.contact_phone, draft.contact_email, draft.website_url].filter(Boolean).join('  |  ') || 'Contact details'}
                </Typography>
                <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 2 }}>
                  <Typography variant="caption" color="text.secondary">Fee Receipt · Preview</Typography>
                  <FormControlLabel sx={{ m: 0 }} control={<Checkbox size="small" checked={showDuplicate} onChange={(e) => setShowDuplicate(e.target.checked)} />}
                    label={<Typography variant="caption">DUPLICATE stamp</Typography>} />
                </Stack>
              </Box>
            )}
            {previewTab === 1 && (
              <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden' }}>
                <Box sx={{ height: 96, background: bannerUrl ? `url(${bannerUrl}) center/cover` : `linear-gradient(120deg, ${primaryColor}, #0F172A)`, display: 'flex', alignItems: 'center', px: 2, gap: 1.5 }}>
                  {logoUrl && <Avatar src={logoUrl} sx={{ width: 36, height: 36, bgcolor: '#fff' }} />}
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700} sx={{ color: '#fff' }}>{draft.display_name || 'Short Name'}</Typography>
                    {draft.motto && <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.8)' }}>{draft.motto}</Typography>}
                  </Box>
                </Box>
                <Box sx={{ p: 2 }}>
                  <Typography variant="body2" fontWeight={600}>{draft.name || 'Official Working Name'}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {[draft.city, draft.district, draft.state].filter(Boolean).join(', ') || 'Location'}
                  </Typography>
                </Box>
              </Box>
            )}
            {previewTab === 2 && (
              <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden', maxWidth: 250, mx: 'auto' }}>
                <Box sx={{ bgcolor: primaryColor, color: '#fff', p: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  {logoUrl ? <Avatar src={logoUrl} sx={{ width: 32, height: 32, bgcolor: '#fff' }} /> : <Avatar sx={{ width: 32, height: 32, bgcolor: '#fff', color: primaryColor }}>{initials}</Avatar>}
                  <Typography variant="caption" fontWeight={700}>{draft.display_name || 'Short Name'}</Typography>
                </Box>
                <Box sx={{ p: 1.5 }}>
                  <Typography variant="caption" color="text.secondary">STUDENT ID CARD</Typography>
                  <Typography variant="body2" fontWeight={700} sx={{ mt: 0.5 }}>Student Name</Typography>
                  <Typography variant="caption" color="text.secondary" display="block">Class / Section · Roll No</Typography>
                  {draft.admissions_phone && <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>Helpline: {draft.admissions_phone}</Typography>}
                </Box>
              </Box>
            )}
          </Panel>
        </Box>
      </Box>
    </Stack>
  )
}
