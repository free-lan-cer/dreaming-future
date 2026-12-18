import { useEffect, useState } from 'react'
import { localDateKey } from '../lib/calendar.js'

export function useLocalClock() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    let timer
    function refresh() {
      clearTimeout(timer)
      const current = new Date()
      setNow(current)
      timer = setTimeout(refresh, 60000 - (current.getTime() % 60000))
    }
    refresh()
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  return { today: localDateKey(now), minute: now.getHours() * 60 + now.getMinutes() }
}
