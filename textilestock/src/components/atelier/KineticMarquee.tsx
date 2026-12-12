'use client'

import { useRef } from 'react'
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'framer-motion'
import { cn } from '@/lib/utils'

interface KineticMarqueeProps {
  items: string[]
  /** Base horizontal speed in percent-of-track per second. Negative scrolls left. */
  baseVelocity?: number
  variant?: 'ink' | 'lime' | 'paper'
  className?: string
  separator?: string
}

function wrapPercent(min: number, max: number, v: number) {
  const rangeSize = max - min
  return ((((v - min) % rangeSize) + rangeSize) % rangeSize) + min
}

/**
 * Scroll-velocity-reactive infinite marquee ticker.
 * Accelerates and reverses direction smoothly based on scroll velocity.
 * Freezes cleanly when `prefers-reduced-motion` is enabled.
 */
export function KineticMarquee({
  items,
  baseVelocity = -3.2,
  variant = 'ink',
  className,
  separator = '✦',
}: KineticMarqueeProps) {
  const prefersReducedMotion = useReducedMotion()
  const baseX = useMotionValue(0)
  const { scrollY } = useScroll()
  const scrollVelocity = useVelocity(scrollY)
  const smoothVelocity = useSpring(scrollVelocity, {
    damping: 50,
    stiffness: 380,
  })
  const velocityFactor = useTransform(smoothVelocity, [0, 1200], [0, 4], {
    clamp: false,
  })
  const directionFactor = useRef<number>(baseVelocity < 0 ? -1 : 1)
  const hoveredRef = useRef(false)

  const x = useTransform(baseX, (v) => `${wrapPercent(-50, 0, v)}%`)

  useAnimationFrame((_, delta) => {
    if (prefersReducedMotion || hoveredRef.current) return
    const speed = Math.abs(baseVelocity)
    const vf = velocityFactor.get()
    if (vf < -0.05) {
      directionFactor.current = 1
    } else if (vf > 0.05) {
      directionFactor.current = -1
    }
    const moveBy =
      directionFactor.current * speed * (delta / 1000) * (1 + Math.min(Math.abs(vf), 4))
    baseX.set(baseX.get() + moveBy)
  })

  const variantClasses: Record<NonNullable<KineticMarqueeProps['variant']>, string> = {
    ink: 'bg-[#111111] text-[#F7F6F0] dark:bg-[#181A18] dark:text-[#F5F5F0] border-y-[1.5px] border-[#111111] dark:border-[#3E423E]',
    lime: 'bg-[var(--highlight)] text-[#111111] border-y-[1.5px] border-[#111111]',
    paper: 'bg-[var(--surface-muted)] text-[var(--text-primary)] border-y-[1.5px] border-[var(--border)]',
  }

  const sepClasses: Record<NonNullable<KineticMarqueeProps['variant']>, string> = {
    ink: 'text-[var(--highlight)]',
    lime: 'text-[#1E7B59]',
    paper: 'text-[var(--primary)]',
  }

  const repeated = [...items, ...items, ...items, ...items]

  return (
    <div
      className={cn(
        'relative w-full overflow-hidden py-3.5 select-none',
        variantClasses[variant],
        className
      )}
      onMouseEnter={() => {
        hoveredRef.current = true
      }}
      onMouseLeave={() => {
        hoveredRef.current = false
      }}
      aria-label="Featured highlights ticker"
    >
      <motion.div
        style={{ x: prefersReducedMotion ? '0%' : x }}
        className="flex w-max items-center whitespace-nowrap will-change-transform"
      >
        {repeated.map((item, idx) => (
          <span
            key={`${item}-${idx}`}
            className="inline-flex items-center gap-5 px-5 font-display text-xs font-bold uppercase tracking-[0.2em] sm:text-sm"
          >
            <span>{item}</span>
            <span className={cn('text-sm', sepClasses[variant])} aria-hidden="true">
              {separator}
            </span>
          </span>
        ))}
      </motion.div>
    </div>
  )
}
