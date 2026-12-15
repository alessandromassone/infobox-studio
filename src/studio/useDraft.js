import { useEffect, useState } from 'react'

const openDrafts = new Map()

export default function useDraft(type, initialValue) {
  const key = `infobox-studio:draft:v1:${type}`
  const [value, setValue] = useState(() => {
    if (openDrafts.has(key)) return openDrafts.get(key)
    try {
      const saved = localStorage.getItem(key)
      if (saved) return JSON.parse(saved)
    } catch {
      // Storage can be disabled or the saved draft can be unreadable.
    }
    return typeof initialValue === 'function' ? initialValue() : initialValue
  })

  useEffect(() => {
    openDrafts.set(key, value)
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Large images can exceed browser storage limits. Keep them in this tab.
    }
  }, [key, value])

  return [value, setValue]
}
