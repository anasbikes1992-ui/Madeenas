import { ButtonHTMLAttributes, forwardRef } from 'react'

/**
 * @deprecated Use `.btn-primary` or `.btn-secondary` in new code.
 * Re-skinned onto Kinetic Atelier Botanical / Ink tokens.
 */
interface NavyButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'solid' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
}

export const NavyButton = forwardRef<HTMLButtonElement, NavyButtonProps>(
  ({ className = '', variant = 'solid', size = 'md', children, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-[var(--primary)] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 active:scale-[0.98]'

    const sizeStyles = {
      sm: 'px-3.5 py-2 text-xs',
      md: 'px-5 py-2.5 text-sm',
      lg: 'px-7 py-3.5 text-base',
    }

    const variantStyles = {
      solid:
        'bg-[var(--primary)] text-[var(--primary-fg)] border-[1.5px] border-[var(--border-ink)] shadow-[var(--shadow-brutal-sm)] hover:bg-[var(--primary-strong)] hover:-translate-y-0.5',
      outline:
        'border-[1.5px] border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:border-[var(--border-ink)] hover:bg-[var(--surface-muted)]',
      ghost: 'text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text-primary)]',
    }

    return (
      <button
        ref={ref}
        className={`${baseStyles} ${sizeStyles[size]} ${variantStyles[variant]} ${className}`}
        {...props}
      >
        {children}
      </button>
    )
  }
)

NavyButton.displayName = 'NavyButton'
