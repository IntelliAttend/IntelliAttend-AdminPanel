/**
 * Step 1 — institution profile, before type & kind.
 *
 * Mirrors an account's first-run profile setup: what should we call you,
 * add your photo, then the rest of your details. Facts provisioned by the
 * super admin (legal name, code, slug, affiliation) stay read-only.
 */
import { useEffect, useRef, useState } from 'react'
import {
  Alert, Avatar, Button, Chip, Grid, Stack, TextField, Typography,
} from '@mui/material'
import { InlineLoader, PageHeader, Panel } from '@features/platform/ui'
import {
  useInstitutionProfile, useRemoveInstitutionLogo, useUpdateInstitutionProfile, useUploadInstitutionLogo,
  type InstitutionProfile,
} from '@hooks/useApi'
import { apiErrorDetail } from '@shared/lib/apiErrors'

const EDITABLE_FIELDS = [
  'name', 'display_name', 'contact_email', 'contact_phone', 'address_line1',
  'address_line2', 'city', 'state', 'postal_code', 'country', 'timezone',
] as const

const pick = (p: InstitutionProfile) => {
  const out: Record<string, string> = {}
  for (const k of EDITABLE_FIELDS) out[k] = String((p as unknown as Record<string, unknown>)[k] ?? '')
  return out
}

export default function InstitutionProfileStep() {
  const { data: profile, isLoading, isError, refetch } = useInstitutionProfile()
  const updateProfile = useUpdateInstitutionProfile()
  const uploadLogo = useUploadInstitutionLogo()
  const removeLogo = useRemoveInstitutionLogo()
  const fileRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!profile) return
    /* eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate from server profile */
    setDraft(pick(profile))
  }, [profile])

  if (isLoading) return <InlineLoader label="Loading your institution profile…" />
  if (isError || !profile) return (
    <Alert severity="error" action={<Button size="small" onClick={() => void refetch()}>Retry</Button>}>
      Could not load your institution profile.
    </Alert>
  )

  const initials = (profile.display_name || profile.name || 'I')
    .split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'I'
  const dirty = EDITABLE_FIELDS.some((k) => draft[k] !== pick(profile)[k])
  const setField = (k: string, v: string) => { setDraft((d) => ({ ...d, [k]: v })); setNotice(null) }

  const save = async (fields: readonly string[], label: string) => {
    setNotice(null); setError(null)
    const patch: Record<string, string> = {}
    for (const k of fields) patch[k] = (draft[k] ?? '').trim()
    try {
      await updateProfile.mutateAsync(patch)
      setNotice(`${label} saved.`)
    } catch (e: unknown) { setError(apiErrorDetail(e, `Could not save ${label.toLowerCase()}.`)) }
  }

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setNotice(null); setError(null)
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setError('Logo must be a PNG, JPG or WebP image under 5 MB.')
      return
    }
    try {
      await uploadLogo.mutateAsync(file)
      setNotice('Logo updated.')
    } catch (e: unknown) { setError(apiErrorDetail(e, 'Could not upload logo.')) }
  }

  const removeLogoHandler = async () => {
    setNotice(null); setError(null)
    try {
      await removeLogo.mutateAsync()
      setNotice('Logo removed.')
    } catch (e: unknown) { setError(apiErrorDetail(e, 'Could not remove logo.')) }
  }

  return (
    <Stack spacing={2}>
      <PageHeader
        title="Set up your institution"
        subtitle="Step 1 — give your institution a name, a logo and its contact details before configuring the rest."
        breadcrumb="Setup / Institution profile"
      />
      {notice && <Alert severity="success">{notice}</Alert>}
      {error && <Alert severity="error">{error}</Alert>}

      <Panel title="What should we call your institution?"
        subtitle="The short name appears in your sidebar and headers; the working name is used on records and reports.">
        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <TextField fullWidth size="small" label="Display name (short name / nickname)"
              value={draft.display_name ?? ''} onChange={(e) => setField('display_name', e.target.value)}
              helperText="Shown in the app bar and sidebar." />
          </Grid>
          <Grid size={{ xs: 12 }}>
            <TextField fullWidth size="small" label="Institution name"
              value={draft.name ?? ''} onChange={(e) => setField('name', e.target.value)}
              helperText="Official working name used on records." />
          </Grid>
        </Grid>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
          <Button size="small" variant="contained"
            disabled={updateProfile.isPending || !dirty || !(draft.name ?? '').trim() || !(draft.display_name ?? '').trim()}
            onClick={() => void save(['name', 'display_name'], 'Institution names')}>
            Save names
          </Button>
          <Chip size="small" variant="outlined" label={`Legal name: ${profile.legal_name || '—'}`} />
          {profile.code && <Chip size="small" variant="outlined" label={`Code: ${profile.code}`} />}
          <Chip size="small" variant="outlined" label={`Slug: ${profile.slug}`} />
        </Stack>
      </Panel>

      <Panel title="Add your institution logo"
        subtitle="Shown on your ID cards, receipts and portal. PNG, JPG or WebP, up to 5 MB.">
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
          {profile.logo_url ? (
            <Avatar src={profile.logo_url} alt={profile.display_name || profile.name}
              sx={{ width: 88, height: 88, bgcolor: 'primary.main', fontSize: 28 }} />
          ) : (
            <Avatar sx={{ width: 88, height: 88, bgcolor: 'primary.main', fontSize: 28 }}>{initials}</Avatar>
          )}
          <Stack spacing={1}>
            <Stack direction="row" spacing={1}>
              <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
                onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
              <Button size="small" variant="outlined" disabled={uploadLogo.isPending}
                onClick={() => fileRef.current?.click()}>
                {profile.logo_url ? 'Replace logo' : 'Upload logo'}
              </Button>
              {profile.logo_url && (
                <Button size="small" color="error" disabled={removeLogo.isPending} onClick={() => void removeLogoHandler()}>
                  Remove
                </Button>
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {profile.logo_url ? 'A presigned image URL is loaded from your institution storage.' : 'No logo uploaded yet — initials are shown until you add one.'}
            </Typography>
          </Stack>
        </Stack>
      </Panel>

      <Panel title="Contact & address"
        subtitle="Used on receipts, admission documents and official communication.">
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth size="small" label="Contact email" value={draft.contact_email ?? ''} onChange={(e) => setField('contact_email', e.target.value)} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth size="small" label="Contact phone" value={draft.contact_phone ?? ''} onChange={(e) => setField('contact_phone', e.target.value)} /></Grid>
          <Grid size={{ xs: 12 }}><TextField fullWidth size="small" label="Address line 1" value={draft.address_line1 ?? ''} onChange={(e) => setField('address_line1', e.target.value)} /></Grid>
          <Grid size={{ xs: 12 }}><TextField fullWidth size="small" label="Address line 2" value={draft.address_line2 ?? ''} onChange={(e) => setField('address_line2', e.target.value)} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth size="small" label="City" value={draft.city ?? ''} onChange={(e) => setField('city', e.target.value)} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth size="small" label="State" value={draft.state ?? ''} onChange={(e) => setField('state', e.target.value)} /></Grid>
          <Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth size="small" label="Postal code" value={draft.postal_code ?? ''} onChange={(e) => setField('postal_code', e.target.value)} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth size="small" label="Country" value={draft.country ?? ''} onChange={(e) => setField('country', e.target.value)} /></Grid>
          <Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth size="small" label="Timezone" value={draft.timezone ?? ''} onChange={(e) => setField('timezone', e.target.value)} helperText="e.g. Asia/Kolkata" /></Grid>
        </Grid>
        <Button sx={{ mt: 2 }} size="small" variant="contained" disabled={updateProfile.isPending}
          onClick={() => void save(EDITABLE_FIELDS, 'Contact and address')}>
          Save contact & address
        </Button>
      </Panel>

      <Alert severity="info" variant="outlined">
        Provisioned by your super admin and read-only: legal name ({profile.legal_name || '—'}),
        affiliation ({profile.affiliation_board || '—'} {profile.affiliation_code || ''}) and tenant code.
        {profile.legal_locked ? ' Legal facts are locked after handover.' : ''}
      </Alert>
    </Stack>
  )
}
