import type { MotionProps, Transition } from 'framer-motion'

/**
 * StyleSeed Motion Recipes for Madeena ("Silk" product personality).
 *
 * Rules (@ui-motion):
 * 1. One primary seed per product: `silk` (smooth, composed enterprise feel),
 *    with `snap` reserved for dense dashboard cards & frequent menus.
 * 2. Never delay numeric KPI/price/stock payloads — animate containers only.
 * 3. Always honor `prefers-reduced-motion` via `REDUCED_TRANSITION`.
 */

export const SILK_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1]
export const SNAP_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1]

export const REDUCED_TRANSITION: Transition = {
  duration: 0,
}

export const silk = {
  entrance: {
    initial: { opacity: 0, y: 8 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.22, ease: SILK_EASE },
  } satisfies MotionProps,

  exit: {
    exit: { opacity: 0, y: -4, transition: { duration: 0.15, ease: SILK_EASE } },
  } satisfies MotionProps,

  modal: {
    initial: { opacity: 0, scale: 0.97, y: 6 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.98, y: 4 },
    transition: { duration: 0.2, ease: SILK_EASE },
  } satisfies MotionProps,
}

export const snap = {
  entrance: {
    initial: { opacity: 0, scale: 0.98 },
    animate: { opacity: 1, scale: 1 },
    transition: { duration: 0.14, ease: SNAP_EASE },
  } satisfies MotionProps,

  hover: {
    whileHover: { y: -2 },
    transition: { duration: 0.15, ease: SNAP_EASE },
  } satisfies MotionProps,

  press: {
    whileTap: { scale: 0.98 },
    transition: { duration: 0.1, ease: SNAP_EASE },
  } satisfies MotionProps,
}

/** Looping heartbeat indicator for active UHF RFID scanning / online status (`pulse-beat`). */
export const pulseBeat: MotionProps = {
  animate: { scale: [1, 1.18, 1], opacity: [1, 0.72, 1] },
  transition: { duration: 1.6, repeat: Infinity, ease: 'easeInOut' },
}
