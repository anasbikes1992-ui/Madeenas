import { HTMLAttributes, ReactNode } from 'react'

/**
 * @deprecated Use `.atelier-card` or `.surface-card` in new code.
 * Re-skinned onto Kinetic Atelier dual-theme tokens.
 */
interface PremiumCardProps extends HTMLAttributes<HTMLDivElement> {
  hover?: boolean
  glow?: boolean
  children: ReactNode
}

export function PremiumCard({
  className = '',
  hover = false,
  glow = false,
  children,
  ...props
}: PremiumCardProps) {
  const baseStyles =
    'relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
  const hoverStyles = hover
    ? 'transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--border-ink)] hover:shadow-[var(--shadow-brutal-sm)]'
    : ''
  const glowStyles = glow ? 'border-[var(--primary)]' : ''

  return (
    <div className={`${baseStyles} ${hoverStyles} ${glowStyles} ${className}`} {...props}>
      {children}
    </div>
  )
}
