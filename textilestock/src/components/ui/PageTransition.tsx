'use client'

import { motion, useReducedMotion } from 'framer-motion'
import { usePathname } from 'next/navigation'
import { silk, REDUCED_TRANSITION } from '@/lib/motion-seeds'

export default function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const prefersReduced = useReducedMotion()

  return (
    <motion.div
      key={pathname}
      initial={prefersReduced ? false : silk.entrance.initial}
      animate={silk.entrance.animate}
      transition={prefersReduced ? REDUCED_TRANSITION : silk.entrance.transition}
      className="min-w-0"
    >
      {children}
    </motion.div>
  )
}
