import { BellRing, Info, Siren, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'

/**
 * Visual identity + sample copy for each broadcast priority. Kept separate
 * from the component file so fast refresh stays happy.
 *
 * `tone` drives the on-screen accent, `wash` is the light panel tint used on
 * the bright smartboard display, and `bandText` keeps the accent band legible.
 */

export type BroadcastPriority = 'P0' | 'P1' | 'P2' | 'P3'

export const PRIORITY_KEYS: readonly BroadcastPriority[] = ['P0', 'P1', 'P2', 'P3']

export type NotificationPresentation = 'banner' | 'stripe' | 'tint'

export interface PriorityDesign {
  /** Human label used in the compose UI. */
  label: string
  /** Uppercase label shown on the smartboard itself. */
  displayLabel: string
  /** Primary accent used by the notification. */
  tone: string
  /** Darker companion shade for gradients. */
  deep: string
  /** Light tint for text sitting on the accent. */
  tint: string
  /** Text colour on the accent band. */
  bandText: string
  /** Very light tint for the notification panel. */
  wash: string
  /** Notification layout family. */
  presentation: NotificationPresentation
  icon: ReactNode
  sampleTitle: string
  sampleBody: string
}

export const PRIORITY_DESIGN: Record<BroadcastPriority, PriorityDesign> = {
  P0: {
    label: 'Emergency',
    displayLabel: 'Emergency',
    tone: '#dc2626',
    deep: '#7f1d1d',
    tint: '#fecaca',
    bandText: '#ffffff',
    wash: '#fef2f2',
    presentation: 'banner',
    icon: <Siren size={20} strokeWidth={2.2} />,
    sampleTitle: 'FIRE ALARM — EVACUATE IMMEDIATELY',
    sampleBody:
      'Fire/smoke has been detected in Block B. Evacuate immediately using the nearest exit. Do not use elevators.',
  },
  P1: {
    label: 'Alert',
    displayLabel: 'Alert',
    tone: '#d97706',
    deep: '#78350f',
    tint: '#fde68a',
    bandText: '#fffbeb',
    wash: '#fffbeb',
    presentation: 'banner',
    icon: <TriangleAlert size={20} strokeWidth={2.2} />,
    sampleTitle: 'CAMPUS UPDATE: COLLEGE CLOSES AT 1:30 PM TODAY DUE TO HEAVY RAIN',
    sampleBody:
      'Due to heavy rain, the college will close at 1:30 PM today.\nClasses: All afternoon classes and labs are cancelled.\nCollege Buses: Buses will start at 1:45 PM.\nSafety: Please reach home safely and avoid waterlogged roads.\n- Principal MRCET',
  },
  P2: {
    label: 'Notice',
    displayLabel: 'Notice',
    tone: '#0d9488',
    deep: '#115e59',
    tint: '#99f6e4',
    bandText: '#ffffff',
    wash: '#f0fdfa',
    presentation: 'stripe',
    icon: <BellRing size={20} strokeWidth={2.2} />,
    sampleTitle: 'OFFICIAL NOTICE: CENTRAL LIBRARY CLOSURE TODAY',
    sampleBody:
      'Please be advised that the Central Library will remain closed for the remainder of the day today due to unscheduled maintenance. All standard physical services, including reading room access, book issuing, and document reference facilities, are temporarily suspended.',
  },
  P3: {
    label: 'Info',
    displayLabel: 'Information',
    tone: '#0284c7',
    deep: '#075985',
    tint: '#bae6fd',
    bandText: '#ffffff',
    wash: '#eff6ff',
    presentation: 'tint',
    icon: <Info size={20} strokeWidth={2.2} />,
    sampleTitle: 'Central Library Extended Hours',
    sampleBody: 'Dear Students, the Central Library will remain open until 9:00 PM today.',
  },
}

/** Applies the per-field sample fallback used by the on-screen preview. */
export function resolvePreviewCopy(priority: BroadcastPriority, title: string, body: string) {
  const design = PRIORITY_DESIGN[priority]
  return {
    heading: title.trim() || design.sampleTitle,
    message: body.trim() || design.sampleBody,
    isSample: !title.trim() || !body.trim(),
  }
}
