/**
 * @deprecated Use `.btn-primary`, `.btn-lime`, or `.btn-secondary` in new code.
 * Re-skinned onto Kinetic Atelier tokens.
 */
'use client'

import { motion } from 'framer-motion'
import { type ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface LuxuryButtonProps {
  children: ReactNode
  variant?: 'primary' | 'secondary' | 'accent' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  disabled?: boolean
  loading?: boolean
  onClick?: () => void
  type?: 'button' | 'submit' | 'reset'
  className?: string
}

const variantStyles = {
  primary:
    'bg-[var(--primary)] text-[var(--primary-fg)] border-[1.5px] border-[var(--border-ink)] shadow-[var(--shadow-brutal-sm)] hover:bg-[var(--primary-strong)]',
  secondary:
    'bg-[var(--surface)] text-[var(--text-primary)] border-[1.5px] border-[var(--border)] hover:border-[var(--border-ink)] hover:bg-[var(--surface-muted)]',
  accent:
    'bg-[var(--highlight)] text-[var(--highlight-fg)] border-[1.5px] border-[var(--border-ink)] shadow-[var(--shadow-brutal-sm)]',
  ghost:
    'bg-transparent text-[var(--text-primary)] border border-transparent hover:bg-[var(--surface-muted)]',
  danger:
    'bg-[var(--negative-tint)] text-[var(--negative)] border border-[var(--negative)]/30 hover:bg-[var(--negative)] hover:text-white',
}

const sizeStyles = {
  sm: 'px-3.5 py-1.5 text-xs',
  md: 'px-5 py-2.5 text-sm',
  lg: 'px-7 py-3.5 text-base',
}

export function LuxuryButton({
  children,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  onClick,
  type = 'button',
  className,
}: LuxuryButtonProps) {
  return (
    <motion.button
      type={type}
      onClick={onClick}
      disabled={disabled || loading}
      whileHover={!disabled && !loading ? { y: -1 } : undefined}
      whileTap={!disabled && !loading ? { scale: 0.98 } : undefined}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        'relative inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2',
        variantStyles[variant],
        sizeStyles[size],
        (disabled || loading) && 'cursor-not-allowed opacity-50',
        className
      )}
    >
      {loading && (
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </motion.button>
  )
}
