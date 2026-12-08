import { useCallback, useEffect, useRef, useState } from 'react'
import { errorMessage } from '@/lib/format'

export type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error'

export interface DebouncedSave<T extends object> {
  state: SaveState
  error: string | null
  schedule: (patch: Partial<T>) => void
  flush: () => Promise<void>
  retry: () => void
}

/**
 * Autoguardado con debounce. Los cambios parciales se fusionan, de modo que
 * editar estado + checklist + notas en rápida sucesión genera un solo update.
 */
export function useDebouncedSave<T extends object>(
  save: (payload: T) => Promise<unknown>,
  delay = 650,
): DebouncedSave<T> {
  const [state, setState] = useState<SaveState>('idle')
  const [error, setError] = useState<string | null>(null)

  const saveRef = useRef(save)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pendingRef = useRef<Partial<T> | null>(null)
  const lastRef = useRef<Partial<T> | null>(null)

  useEffect(() => {
    saveRef.current = save
  }, [save])

  const flush = useCallback(async () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }

    const payload = pendingRef.current
    if (!payload || Object.keys(payload).length === 0) return

    pendingRef.current = null
    lastRef.current = payload
    setState('saving')
    setError(null)

    try {
      await saveRef.current(payload as T)
      setState('saved')
    } catch (saveError) {
      setState('error')
      setError(errorMessage(saveError))
    }
  }, [])

  const schedule = useCallback(
    (patch: Partial<T>) => {
      pendingRef.current = { ...(pendingRef.current ?? {}), ...patch }
      lastRef.current = pendingRef.current
      setState('pending')

      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => {
        void flush()
      }, delay)
    },
    [delay, flush],
  )

  const retry = useCallback(() => {
    if (!lastRef.current) return
    pendingRef.current = { ...lastRef.current }
    void flush()
  }, [flush])

  // Al desmontar (cambio de pestaña, de canción o cierre del inspector) se
  // intenta persistir lo pendiente sin esperar el debounce.
  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      const payload = pendingRef.current
      if (payload && Object.keys(payload).length > 0) {
        void saveRef.current(payload as T).catch(() => undefined)
      }
    }
  }, [])

  return { state, error, schedule, flush, retry }
}
