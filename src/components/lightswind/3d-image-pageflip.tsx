import { memo, useEffect, useId, useState } from 'react'
import { motion, MotionConfig, type Transition } from 'framer-motion'
import clsx from 'clsx'

export type PageFlipLeaf = {
  frontImage: string
  frontTitle: string
  frontSubtitle?: string
  frontBadge?: string
  backImage: string
  backTitle: string
  backSubtitle?: string
  backBadge?: string
}

type ThreeDImagePageflipProps = {
  pages: PageFlipLeaf[]
  pageWidth?: number
  pageHeight?: number
  perspective?: number
  duration?: number
  peekAngle?: number
  spineShift?: boolean
  showPageNumbers?: boolean
  className?: string
}

const DEFAULT_PROPS = {
  pageWidth: 230,
  pageHeight: 330,
  perspective: 1300,
  duration: 0.65,
  peekAngle: 14,
  spineShift: true,
  showPageNumbers: true,
}

const preloadImage = (src?: string) => {
  if (!src || typeof window === 'undefined' || typeof Image === 'undefined') return
  const img = new Image()
  img.src = src
}

type LeafProps = {
  leaf: PageFlipLeaf
  pageWidth: number
  pageHeight: number
  duration: number
  peekAngle: number
  spineShift: boolean
  showPageNumbers: boolean
  leafIndex: number
  leafCount: number
}

const Face = memo(function Face({
  image,
  title,
  subtitle,
  badge,
  pageNumber,
  isFront,
}: {
  image: string
  title: string
  subtitle?: string
  badge?: string
  pageNumber: string
  isFront: boolean
}) {
  return (
    <div
      className="absolute inset-0 flex flex-col overflow-hidden rounded-md"
      style={{
        backfaceVisibility: 'hidden',
        transform: isFront ? 'rotateY(0deg)' : 'rotateY(180deg)',
        boxShadow: isFront
          ? 'inset 0 0 1px rgba(255,255,255,0.25), 0 1px 3px rgba(0,0,0,0.2)'
          : 'inset 0 0 1px rgba(0,0,0,0.15), 0 1px 3px rgba(0,0,0,0.25)',
      }}
    >
      <img
        src={image}
        alt={title}
        loading="lazy"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.18) 42%, rgba(0,0,0,0.05) 70%, rgba(0,0,0,0) 100%)',
        }}
      />
      <div className="relative mt-auto flex flex-col gap-1 p-3 text-white">
        {badge ? (
          <span
            className="w-fit rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
            style={{
              background: 'rgba(255,255,255,0.18)',
              border: '1px solid rgba(255,255,255,0.3)',
            }}
          >
            {badge}
          </span>
        ) : null}
        <h3 className="text-sm font-bold leading-tight drop-shadow-sm">{title}</h3>
        {subtitle ? <p className="text-[11px] leading-snug opacity-80">{subtitle}</p> : null}
      </div>
      <span className="pointer-events-none absolute bottom-1 right-1.5 text-[10px] font-medium text-white/70">
        {pageNumber}
      </span>
    </div>
  )
})

const Leaf = memo(function Leaf({
  leaf,
  pageWidth,
  pageHeight,
  duration,
  peekAngle,
  spineShift,
  showPageNumbers,
  leafIndex,
  leafCount,
}: LeafProps) {
  const [flipped, setFlipped] = useState(false)
  const transition: Transition = {
    duration,
    ease: 'easeInOut',
  }

  const frontNumber = leafIndex * 2 + 1
  const pageNumberText = showPageNumbers
    ? `${String(frontNumber).padStart(2, '0')} — ${String(frontNumber + 1).padStart(2, '0')}`
    : ''

  return (
    <div
      className="absolute shrink-0 select-none transition-shadow"
      style={{
        width: pageWidth,
        height: pageHeight,
        left: spineShift ? leafIndex * (pageWidth * 0.008) + leafCount * (pageWidth * 0.01) : leafCount * (pageWidth * 0.01),
        top: leafIndex * (pageHeight * 0.035),
        transform: `rotateY(${-peekAngle * (leafIndex / 2)}deg)`,
        transformStyle: 'preserve-3d',
        zIndex: leafCount - leafIndex,
        filter: `brightness(${1 - leafIndex * 0.045})`,
      }}
      onMouseEnter={() => setFlipped(true)}
      onMouseLeave={() => setFlipped(false)}
    >
      <MotionConfig transition={transition}>
        <motion.div
          className="relative h-full w-full rounded-md"
          style={{
            transformStyle: 'preserve-3d',
            transformOrigin: 'left center',
            aspectRatio: `${pageWidth} / ${pageHeight}`,
            cursor: 'pointer',
            willChange: 'transform',
          }}
          animate={{ rotateY: flipped ? -180 : 0 }}
        >
          <Face
            isFront
            image={leaf.frontImage}
            title={leaf.frontTitle}
            subtitle={leaf.frontSubtitle}
            badge={leaf.frontBadge}
            pageNumber={pageNumberText}
          />
          <Face
            isFront={false}
            image={leaf.backImage}
            title={leaf.backTitle}
            subtitle={leaf.backSubtitle}
            badge={leaf.backBadge}
            pageNumber={pageNumberText}
          />
        </motion.div>
      </MotionConfig>
    </div>
  )
})

export default function ThreeDImagePageflip({
  pages,
  pageWidth = DEFAULT_PROPS.pageWidth,
  pageHeight = DEFAULT_PROPS.pageHeight,
  perspective = DEFAULT_PROPS.perspective,
  duration = DEFAULT_PROPS.duration,
  peekAngle = DEFAULT_PROPS.peekAngle,
  spineShift = DEFAULT_PROPS.spineShift,
  showPageNumbers = DEFAULT_PROPS.showPageNumbers,
  className,
}: ThreeDImagePageflipProps) {
  const uid = useId()

  useEffect(() => {
    pages.forEach((leaf) => {
      preloadImage(leaf.frontImage)
      preloadImage(leaf.backImage)
    })
  }, [pages])

  const contentWidth =
    pageWidth + (spineShift ? (pages.length - 1) * (pageWidth * 0.008) : 0) + pages.length * (pageWidth * 0.01)
  const depth = (pages.length - 1) * (pageHeight * 0.035)

  return (
    <motion.div
      className={clsx('flex items-center justify-center', className)}
      data-pageflip={uid}
      style={{
        perspective: `${perspective}px`,
        minHeight: pageHeight + depth,
        padding: 12,
      }}
    >
      <div
        className="relative"
        style={{
          width: contentWidth,
          height: pageHeight + depth,
        }}
      >
        {pages.map((leaf, i) => (
          <Leaf
            key={`${uid}-${i}-${leaf.frontImage}`}
            leaf={leaf}
            pageWidth={pageWidth}
            pageHeight={pageHeight}
            duration={duration}
            peekAngle={peekAngle}
            spineShift={spineShift}
            showPageNumbers={showPageNumbers}
            leafIndex={i}
            leafCount={pages.length}
          />
        ))}
      </div>
    </motion.div>
  )
}