import { motion, useReducedMotion } from 'framer-motion'
import type { CSSProperties, ElementType, ReactNode } from 'react'

// Static motion wrappers for the HTML tags Reveal can render as. Created once
// at module scope — never during render (react-hooks/static-components).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MotionTag = React.ComponentType<any>
const MOTION_TAGS: Record<string, MotionTag> = {
  div: motion.div,
  section: motion.section,
  span: motion.span,
  article: motion.article,
  aside: motion.aside,
  header: motion.header,
  footer: motion.footer,
  main: motion.main,
  p: motion.p,
  li: motion.li,
  ul: motion.ul,
  h1: motion.h1,
  h2: motion.h2,
  h3: motion.h3,
}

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
  const MotionTag =
    (typeof as === 'string' && MOTION_TAGS[as]) || motion.div
  // QE-015: honour prefers-reduced-motion — render content in its final
  // state with no entrance animation for users who requested reduced motion.
  const reduceMotion = useReducedMotion()

  return (
    <MotionTag
      className={className}
      style={style}
      initial={reduceMotion ? false : { opacity: 0, y, filter: `blur(${blur}px)` }}
      animate={reduceMotion ? undefined : { opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{ duration, delay, ease: 'easeOut' }}
    >
      {children}
    </MotionTag>
  )
}