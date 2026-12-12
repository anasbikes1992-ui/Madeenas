'use client'
import { useState, useEffect } from 'react'
import { WifiOff } from 'lucide-react'

export default function OfflineStatus() {
  const [isOffline, setIsOffline] = useState(false)

  useEffect(() => {
    const handleOnline = () => setIsOffline(false)
    const handleOffline = () => setIsOffline(true)

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setTimeout(() => setIsOffline(true), 0)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  if (!isOffline) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-3 rounded-full bg-[var(--destructive)] px-5 py-2.5 text-white shadow-2xl"
    >
      <WifiOff className="h-4 w-4" aria-hidden />
      <span className="text-sm font-semibold">Offline — changes will sync when you reconnect.</span>
    </div>
  )
}
