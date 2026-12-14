import '../id-card.css'
import type { CardTemplateMock, InstitutionMock, LogicalCardMock, PersonMock } from '../types'
import { CarsCard, FlowerCard, HeroCard, ProfessionalCard } from './templates'
import FlowerNewOneCard from './FlowerNewOneCard'
import CardDesignRenderer from './CardDesignRenderer'
import { isFlowerNewOneTemplate } from '../utils/flowerNewOne'

interface Props {
  side: 'front' | 'back'
  card: LogicalCardMock
  person: PersonMock
  template: CardTemplateMock
  institution: InstitutionMock
  className?: string
  /** Signed QR payload when QR governance is enabled; falls back to card ref. */
  qrValue?: string
}

export default function CardArtwork({ side, card, person, template, institution, className, qrValue }: Props) {
  const code = (template?.code || '').toUpperCase()
  const style = template?.frontStyle || ''
  const audience = template?.audience || ''
  const id = template?.id || ''

  // 0. Data-driven design. New platform templates carry a `design` document;
  // legacy themes below never set it, so their rendering is untouched.
  if (template?.design) {
    return (
      <CardDesignRenderer
        side={side}
        card={card}
        person={person}
        template={template}
        institution={institution}
        design={template.design}
        className={className}
        qrValue={qrValue}
      />
    )
  }

  // 1. flower_new_one — isolated pink floral school ID. This must be checked
  // BEFORE the broad FLOWER-01 branch below (code.includes('FLOWER') would
  // otherwise catch it). Existing themes are untouched.
  if (isFlowerNewOneTemplate(template)) {
    return (
      <FlowerNewOneCard
        side={side}
        card={card}
        person={person}
        template={template}
        institution={institution}
        className={className}
        qrValue={qrValue}
      />
    )
  }

  // 1. CARS-01 — Cars & Bikes Student ID (Automotive racing theme)
  if (code.includes('CARS') || style === 'speed' || audience === 'student_vehicles' || id.includes('cars')) {
    return (
      <CarsCard
        side={side}
        card={card}
        person={person}
        template={template}
        institution={institution}
        className={className}
        qrValue={qrValue}
      />
    )
  }

  // 2. FLOWER-01 — Modern Flower Student ID (Pastel floral theme)
  if (code.includes('FLOWER') || style === 'floral' || audience === 'student_floral' || id.includes('flower')) {
    return (
      <FlowerCard
        side={side}
        card={card}
        person={person}
        template={template}
        institution={institution}
        className={className}
        qrValue={qrValue}
      />
    )
  }

  // 3. HERO-01 — Superhero Student ID (Comic superhero adventure theme)
  if (code.includes('HERO') || style === 'hero' || audience === 'student_hero' || id.includes('hero')) {
    return (
      <HeroCard
        side={side}
        card={card}
        person={person}
        template={template}
        institution={institution}
        className={className}
        qrValue={qrValue}
      />
    )
  }

  // 4. PRO-01 — Professional Staff ID (Executive navy & silver formal theme)
  return (
    <ProfessionalCard
      side={side}
      card={card}
      person={person}
      template={template}
      institution={institution}
      className={className}
      qrValue={qrValue}
    />
  )
}
