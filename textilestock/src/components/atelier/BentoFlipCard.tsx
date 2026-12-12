'use client'

import { useState, type ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'
import { cn } from '@/lib/utils'

interface BentoFlipCardProps {
  front: ReactNode
  back: ReactNode
  className?: string
  minHeightClass?: string
  ariaLabel?: string
}

/**
 * 3D Perspective Bento Flip Card.
 * Follows `figma-3d-transforms` structural rules:
 * - Outer container carries `perspective: 1100px` (never mixed with transform3d on same layer)
 * - Inner wrapper carries `transform-style: preserve-3d` and rotates Y 180deg
 * - Front & back faces enforce `backface-visibility: hidden`
 * - Accessible via mouse hover, keyboard Enter/Space toggle, and touch tap
 * - Degrades gracefully to an instant opacity swap when `prefers-reduced-motion` is set
 */
export function BentoFlipCard({
  front,
  back,
  className,
  minHeightClass = 'min-h-[260px]',
  ariaLabel = 'Interactive detail card — hover or activate to flip',
}: BentoFlipCardProps) {
  const [hovered, setHovered] = useState(false)
  const [pinned, setPinned] = useState(false)
  const prefersReducedMotion = useReducedMotion()
  const flipped = hovered || pinned

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      setPinned((prev) => !prev)
    }
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={ariaLabel}
      aria-pressed={flipped}
      onClick={() => setPinned((prev) => !prev)}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={cn(
        'perspective-scene group relative cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] rounded-2xl',
        minHeightClass,
        className
      )}
    >
      {prefersReducedMotion ? (
        <div className={cn('relative h-full w-full', minHeightClass)}>
          <div className={cn('h-full w-full', flipped ? 'hidden' : 'block')}>{front}</div>
          <div className={cn('h-full w-full', flipped ? 'block' : 'hidden')}>{back}</div>
        </div>
      ) : (
        <div
          className={cn(
            'preserve-3d relative h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
            minHeightClass
          )}
          style={{ transform: flipped ? 'rotateY(180deg)' : 'rotateY(0deg)' }}
        >
          {/* Front Face */}
          <div className="backface-hidden absolute inset-0 h-full w-full">
            {front}
          </div>

          {/* Back Face */}
          <div className="backface-hidden rotate-y-180 absolute inset-0 h-full w-full">
            {back}
          </div>
        </div>
      )}
    </div>
  )
}
