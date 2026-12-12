import { ButtonHTMLAttributes, forwardRef } from 'react'

/**
 * @deprecated Use `.btn-lime` or `.btn-primary` in new code.
 * Re-skinned onto Kinetic Atelier Acid Lime / Volt tokens.
 */
interface GoldButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'solid' | 'outline' | 'ghost'
  size?: 'sm' | 'md' | 'lg'
}

export const GoldButton = forwardRef<HTMLButtonElement, GoldButtonProps>(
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
        'bg-[var(--highlight)] text-[var(--highlight-fg)] border-[1.5px] border-[var(--border-ink)] shadow-[var(--shadow-brutal-sm)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-brutal)]',
      outline:
        'border-[1.5px] border-[var(--border-ink)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]',
      ghost: 'text-[var(--text-primary)] hover:bg-[var(--surface-muted)]',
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

GoldButton.displayName = 'GoldButton'
