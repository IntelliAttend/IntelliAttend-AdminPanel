import { motion } from 'framer-motion'
import type { CSSProperties, ElementType, ReactNode } from 'react'

interface RevealProps {
  children?: ReactNode
  /** Seconds to wait before the element starts animating in. */
  delay?: number
  /** Duration of the entrance animation in seconds. */
  duration?: number
  /** Initial vertical offset in px (default 10). */
  y?: number
  /** Initial blur radius in px (default 3). */
  blur?: number
  /** Render the wrapper as a different element (default 'div'). */
  as?: ElementType
  className?: string
  style?: CSSProperties
}

/**
 * Wraps children in a mount-only "build-in" entrance: opacity 0 -> 1,
 * translateY(8-10px) -> 0, blur(3px) -> 0, ~400ms ease-out.
 * Pass an explicit `delay` to build a staggered reveal order.
 */
export function Reveal({
  children,
  delay = 0,
  duration = 0.4,
  y = 10,
  blur = 3,
  as = 'div',
  className,
  style,
}: RevealProps) {
  const MotionTag = motion(as as ElementType)

  return (
    <MotionTag
      className={className}
      style={style}
      initial={{ opacity: 0, y, filter: `blur(${blur}px)` }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration, delay, ease: 'easeOut' }}
    >
      {children}
    </MotionTag>
  )
}