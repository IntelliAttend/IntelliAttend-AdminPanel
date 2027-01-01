/** Maps backend DTOs to the view model used by the existing UI components. */
import { useMemo } from 'react'
import { createSeedStore } from '../mockData'

const seed = createSeedStore()
const STYLE_TEMPLATES = seed.templates
import { useMeContext } from '@hooks/useMeContext'
import { useDirectoryPeople } from '../hooks/useDirectoryPeople'
import type {
  CardOrderMock,
  CardTemplateMock,
  LogicalCardMock,
  MockStore,
  PersonType,
} from '../types'
import { isCardDesign } from '../design/types'
import type { CardOut, OrderOut, TemplateOut } from './types'
import { useCards, useOrders, useTemplates } from './hooks'

const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value ? value : undefined

function toUiType(role: string): PersonType {
  if (role === 'student') return 'student'
  if (role === 'faculty') return 'faculty'
  return 'staff'
}

function styleFor(code: string, audience: string): CardTemplateMock {
  const style = STYLE_TEMPLATES.find(
    (template) => template.code.toLowerCase() === code.toLowerCase(),
  )
  if (style) return style
  const professional = audience === 'professional'
  return {
    id: code,
    code,
    name: code,
    audience: professional ? 'professional' : 'student_floral',
    description: 'Custom institution template.',
    fields: professional
      ? ['name', 'department', 'designation', 'photo', 'qr']
      : ['name', 'rollNumber', 'className', 'section', 'branch', 'photo', 'qr'],
    frontStyle: professional ? 'professional' : 'floral',
    backStyle: professional ? 'professional' : 'floral',
    accent: professional ? '#1f2937' : '#0f766e',
    enabled: true,
    version: 1,
  }
}

function mapTemplate(row: TemplateOut): CardTemplateMock {
  const style = styleFor(row.code, row.audience)
  return {
    ...style,
    id: String(row.id),
    code: row.code,
    name: row.name,
    audience: (row.audience === 'professional' || row.audience === 'visitor' || row.audience.startsWith('student_')
      ? row.audience
      : style.audience) as CardTemplateMock['audience'],
    enabled: row.enabled,
    version: row.version,
    design: isCardDesign(row.design) ? row.design : null,
  }
}

function mapOrder(row: OrderOut): CardOrderMock {
  return {
    id: String(row.id),
    ref: row.id_code,
    templateId: String(row.template_id),
    personId: row.person_id,
    personType: toUiType(row.person_role),
    status: row.status as CardOrderMock['status'],
    createdAt: row.created_at,
  }
}

function mapCard(row: CardOut, orders: OrderOut[]): LogicalCardMock {
  const snapshot = row.data_snapshot ?? {}
  const order = orders.find((item) => item.id === row.order_id)
  return {
    id: String(row.id),
    orderId: String(row.order_id),
    personId: row.person_id,
    personType: toUiType(row.person_role),
    templateId: String(order?.template_id ?? 0),
    verificationRef: row.card_number,
    status: row.status as LogicalCardMock['status'],
    generatedAt: str(snapshot.generated_at) ?? str(snapshot.issued_at) ?? '',
    issuedAt: str(snapshot.issued_at),
    validUntil: row.valid_until ?? undefined,
    artworkVersion: row.version,
  }
}

export function useIdCardsStore() {
  const templatesQuery = useTemplates()
  const ordersQuery = useOrders()
  const cardsQuery = useCards()
  const directory = useDirectoryPeople()
  const { data: me } = useMeContext()

  const store = useMemo<MockStore>(() => {
    const templateRows = templatesQuery.data ?? []
    const orderRows = ordersQuery.data ?? []
    const cardRows = cardsQuery.data ?? []
    return {
      version: 1,
      institution: {
        ...seed.institution,
        name: me?.institution?.display_name || me?.institution?.name || seed.institution.name,
        logo: me?.institution?.logo_url || seed.institution.logo,
        brandColor: me?.institution?.branding?.primary_color || seed.institution.brandColor,
        tagline: me?.institution?.motto || seed.institution.tagline,
        website: me?.institution?.website_url || seed.institution.website,
        contact: me?.institution?.contact_email || seed.institution.contact,
        phone: me?.institution?.admissions_phone || me?.institution?.contact_phone || seed.institution.phone,
        address: [me?.institution?.address?.line1, me?.institution?.city, me?.institution?.state]
          .filter(Boolean).join(', ') || seed.institution.address,
      },
      templates: templateRows.map(mapTemplate),
      people: directory.people,
      orders: orderRows.map(mapOrder),
      cards: cardRows.map((card) => mapCard(card, orderRows)),
      inventory: [],
      assignments: [],
      zones: [],
      readers: [],
      events: [],
    }
  }, [templatesQuery.data, ordersQuery.data, cardsQuery.data, directory.people, me?.institution])

  return {
    store,
    loading: templatesQuery.isPending || ordersQuery.isPending || cardsQuery.isPending || directory.loading,
    error: templatesQuery.error ?? ordersQuery.error ?? cardsQuery.error,
  }
}
