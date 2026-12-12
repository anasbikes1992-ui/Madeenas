/**
 * @deprecated Use `.surface-card` or `.atelier-card` in new code.
 * Re-skinned onto Kinetic Atelier semantic tokens for Phase 2 backward compatibility.
 */
'use client'

import { motion, type HTMLMotionProps } from 'framer-motion'
import { type ReactNode } from 'react'
import { fadeUp, SPRING_RESPONSIVE } from '@/lib/animations'
import { cn } from '@/lib/utils'

interface GlassCardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode
  variant?: 'elevated' | 'flat' | 'bordered' | 'glow'
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl'
  rounded?: 'md' | 'lg' | 'xl' | '2xl'
  hover?: boolean
  className?: string
}

const variantStyles = {
  elevated: 'bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-sm)]',
  flat: 'bg-[var(--surface)] border border-[var(--border)]',
  bordered: 'bg-[var(--surface)] border-[1.5px] border-[var(--border-ink)] shadow-[var(--shadow-brutal-sm)]',
  glow: 'bg-[var(--surface)] border-[1.5px] border-[var(--primary)] shadow-[var(--shadow-md)]',
}

const paddingStyles = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
  xl: 'p-10',
}

const roundedStyles = {
  md: 'rounded-md',
  lg: 'rounded-lg',
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
}

export function GlassCard({
  children,
  variant = 'elevated',
  padding = 'md',
  rounded = 'xl',
  hover = false,
  className,
  ...props
}: GlassCardProps) {
  return (
    <motion.div
      variants={fadeUp}
      whileHover={hover ? { y: -2 } : undefined}
      transition={{ type: 'spring', ...SPRING_RESPONSIVE }}
      className={cn(
        'relative overflow-hidden text-[var(--text-primary)]',
        variantStyles[variant],
        paddingStyles[padding],
        roundedStyles[rounded],
        'transition-all duration-150',
        hover && 'cursor-pointer hover:border-[var(--border-ink)] hover:shadow-[var(--shadow-brutal-sm)]',
        className
      )}
      {...props}
    >
      <div className="relative z-10">{children}</div>
    </motion.div>
  )
}
