/**
 * Employee workflow — mirrors the Admissions module's workflow presentation:
 * a lifecycle state machine with a named next action per state, onboarding
 * progress computed from completed profile sections, and tier colours.
 *
 * Lifecycle: Enrolled -> Invited (link shared) -> Mobile verified (OTP or
 * admin-assisted) -> Submitted -> Approved. Rejected returns to the link
 * step so a corrected submission can be shared again.
 */
import type { Employee } from './api'

export const ONBOARDING_TABS: Array<{ key: string; label: string }> = [
  { key: 'identity', label: 'Identity' },
  { key: 'personal', label: 'Personal' },
  { key: 'address', label: 'Address' },
  { key: 'qualifications', label: 'Qualifications' },
  { key: 'emergency', label: 'Emergency' },
  { key: 'skills', label: 'Skills' },
  { key: 'documents', label: 'Documents' },
  { key: 'photo', label: 'Photo' },
]

/**
 * Human-facing result of the automatic WhatsApp send that happens when an
 * onboarding link is minted. "accepted" = gateway accepted the send;
 * handset delivery is not confirmed by the gateway response.
 */
export function onboardingDeliveryNotice(
  status?: string | null,
  maskedPhone?: string | null,
): { severity: 'success' | 'warning'; text: string } | null {
  const where = maskedPhone ? ` (${maskedPhone})` : ''
  switch (status) {
    case 'accepted':
      return {
        severity: 'success',
        text: `Onboarding link automatically sent to the employee's verified WhatsApp number${where}. They can open it on their phone and complete onboarding after OTP verification. (Gateway accepted the send — handset delivery isn't confirmed here; copy/share manually if they don't receive it.)`,
      }
    case 'skipped_unverified':
      return {
        severity: 'warning',
        text: 'Link not sent automatically — the employee mobile is not verified yet. Verify it first (Enroll OTP, or Manage → Assisted verify for staff without WhatsApp), then generate a new link — or share this link manually.',
      }
    case 'not_configured':
      return {
        severity: 'warning',
        text: 'Link not sent automatically — WhatsApp messaging is not configured on this server. Share the link manually below.',
      }
    case 'gateway_not_connected':
      return {
        severity: 'warning',
        text: 'Link not sent automatically — the WhatsApp gateway is not connected right now. Share the link manually below, or reconnect OpenWA and generate a new link.',
      }
    case 'failed':
    case 'invalid_number':
      return {
        severity: 'warning',
        text: 'Link could not be sent automatically via WhatsApp. Share the link manually below (WhatsApp, email, print, or in person).',
      }
    default:
      return null
  }
}

export type EmployeeWorkflowAction = 'link' | 'approve' | 'reject'

/** Which action each onboarding state offers next. Mirrors the employee lifecycle. */
export const NEXT_ACTIONS: Record<string, Array<{ action: EmployeeWorkflowAction; label: string }>> = {
  not_invited: [{ action: 'link', label: 'Onboarding link' }],
  invited: [{ action: 'link', label: 'Onboarding link' }],
  otp_verified: [{ action: 'link', label: 'Onboarding link' }],
  submitted: [
    { action: 'approve', label: 'Approve' },
    { action: 'reject', label: 'Reject' },
  ],
  rejected: [{ action: 'link', label: 'Onboarding link' }],
  approved: [],
}

/** Same tier thresholds/colours as Admissions progress. */
export const progressTierColor = (pct: number) => (pct >= 75 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444')
export const progressTierLabel = (pct: number) =>
  pct >= 100 ? 'Complete' : pct >= 75 ? 'On track' : pct >= 50 ? 'In progress' : 'Incomplete'

/** Client fallback mirror of the backend onboarding_progress computation. */
export function computeProgress(emp: Pick<Employee, 'first_name' | 'display_name' | 'mobile_verified_at' | 'dob' | 'gender' | 'address_line1' | 'city' | 'state_name' | 'qualifications' | 'emergency_contacts' | 'skills' | 'documents' | 'photo_url'>): { pct: number; tabs: Record<string, boolean> } {
  const skillKeys = emp.skills ? Object.keys(emp.skills).filter((k) => k !== 'declaration') : []
  const tabs: Record<string, boolean> = {
    identity: Boolean((emp.display_name || emp.first_name) && emp.mobile_verified_at),
    personal: Boolean(emp.dob && emp.gender),
    address: Boolean(emp.address_line1 && emp.city && emp.state_name),
    qualifications: Boolean(emp.qualifications?.length),
    emergency: Boolean(emp.emergency_contacts?.length),
    skills: skillKeys.length > 0,
    documents: Boolean(emp.documents?.length),
    photo: Boolean(emp.photo_url),
  }
  const pct = Math.round((Object.values(tabs).filter(Boolean).length / ONBOARDING_TABS.length) * 100)
  return { pct, tabs }
}

export function progressOf(emp: Employee): { pct: number; tabs: Record<string, boolean> } {
  if (typeof emp.onboarding_progress === 'number' && emp.onboarding_tabs) {
    return { pct: emp.onboarding_progress, tabs: emp.onboarding_tabs }
  }
  return computeProgress(emp)
}

export const WORKFLOW_STEPS = ['Enrolled', 'Invited', 'Mobile verified', 'Submitted', 'Approved'] as const

/** Onboarding state labels/colors — same pattern as Admissions STATE_LABELS/STATE_COLORS. */
export const EMPLOYEE_STATE_LABELS: Record<string, string> = {
  not_invited: 'Not invited',
  invited: 'Invited',
  otp_verified: 'Mobile verified',
  submitted: 'Submitted',
  approved: 'Approved',
  rejected: 'Rejected',
}

export const EMPLOYEE_STATE_COLORS: Record<string, 'default' | 'info' | 'warning' | 'primary' | 'success' | 'error'> = {
  not_invited: 'default',
  invited: 'info',
  otp_verified: 'warning',
  submitted: 'primary',
  approved: 'success',
  rejected: 'error',
}

export type ReadinessCheck = { key: string; label: string; ok: boolean; required: boolean }

/**
 * Approval readiness, mirroring AdmissionEntryPage's "Ready to enrol" card.
 * Required checks are the identity/contact essentials plus submission itself;
 * the rest are optional profile content. Informational for the approver —
 * the backend guard (submitted-only) remains the hard rule.
 */
export function approvalReadiness(emp: Employee): { checks: ReadinessCheck[]; blocking: string[]; canApprove: boolean } {
  const { tabs } = progressOf(emp)
  const checks: ReadinessCheck[] = [
    { key: 'identity', label: 'Identity verified (name + mobile)', ok: Boolean(tabs.identity), required: true },
    { key: 'mobile', label: 'Mobile verified', ok: Boolean(emp.mobile_verified_at), required: true },
    { key: 'personal', label: 'Personal details', ok: Boolean(tabs.personal), required: true },
    { key: 'address', label: 'Address', ok: Boolean(tabs.address), required: true },
    { key: 'emergency', label: 'Emergency contact', ok: Boolean(tabs.emergency), required: true },
    { key: 'qualifications', label: 'Qualifications', ok: Boolean(tabs.qualifications), required: false },
    { key: 'skills', label: 'Skills answers', ok: Boolean(tabs.skills), required: false },
    { key: 'documents', label: 'Documents', ok: Boolean(tabs.documents), required: false },
    { key: 'photo', label: 'Photo', ok: Boolean(tabs.photo), required: false },
    { key: 'submitted', label: 'Onboarding submitted', ok: emp.onboarding_status === 'submitted' || emp.onboarding_status === 'approved', required: true },
  ]
  return {
    checks,
    blocking: checks.filter((c) => c.required && !c.ok).map((c) => c.label),
    canApprove: emp.onboarding_status === 'submitted',
  }
}

/**
 * Enrollment started (record created at mobile verification) but the admin
 * never finished the enroll wizard / generated the onboarding link. Such
 * employees are mid-enrollment — not yet active in the lifecycle sense —
 * and clicking them in the directory resumes the wizard where it was left.
 */
export function enrollmentIncomplete(emp: Pick<Employee, 'status' | 'onboarding_status'>): boolean {
  return emp.status === 'draft' && emp.onboarding_status === 'not_invited'
}

/** Index of the first incomplete lifecycle stage (== steps.length when fully approved). */
export function workflowStageIndex(emp: Pick<Employee, 'onboarding_status'>): number {
  const s = emp.onboarding_status
  if (s === 'approved') return WORKFLOW_STEPS.length
  if (s === 'submitted') return 4
  if (s === 'otp_verified') return 3
  if (s === 'rejected') return 3
  if (s === 'invited') return 2
  return 1
}
