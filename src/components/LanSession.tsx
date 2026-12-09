import { useEffect, useState, useCallback } from 'react'
import { Wifi, WifiOff, QrCode, X, Copy, Users, Loader2, Play, Square, AlertTriangle } from 'lucide-react'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import type { LanSessionInfo } from '@/client/types'

export interface LanSessionPanelProps {
  isOpen: boolean
  onClose: () => void
  onStart?: () => void
  onStop?: () => void
}

export function LanSessionPanel({ isOpen, onClose, onStart, onStop }: LanSessionPanelProps) {
  const { t } = useI18n()
  const { activeRoot, notify } = useLibrary()

  const [sessionInfo, setSessionInfo] = useState<LanSessionInfo | null>(null)
  const [starting, setStarting] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const fetchInfo = useCallback(async () => {
    try {
      const res = await window.musiccheck.lanInfo()
      setSessionInfo(res)
    } catch (e) {
      console.warn('[LAN] Could not fetch session info', e)
    }
  }, [])

  useEffect(() => {
    if (isOpen) {
      fetchInfo()
      const interval = setInterval(fetchInfo, 3000)
      return () => clearInterval(interval)
    }
  }, [isOpen, fetchInfo])

  const handleStart = useCallback(async () => {
    if (!activeRoot) {
      notify(t('No hay carpeta activa para compartir'), 'error')
      return
    }
    setStarting(true)
    setError(null)
    try {
      const songs = await window.musiccheck.listSongs({
        rootPath: activeRoot.path,
        status: 'all',
        artistId: null,
        search: '',
      })
      await window.musiccheck.lanSetPlaylist(songs)
      const result = await window.musiccheck.lanStart()
      notify(t('Sesión iniciada en {url}', { url: result.url }), 'success')
      fetchInfo()
      onStart?.()
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      setError(msg)
      notify(t('No se pudo iniciar la sesión: {error}', { error: msg }), 'error')
    } finally {
      setStarting(false)
    }
  }, [activeRoot, notify, t, fetchInfo, onStart])

  const handleStop = useCallback(async () => {
    setStopping(true)
    try {
      await window.musiccheck.lanStop()
      notify(t('Sesión detenida'), 'info')
      setSessionInfo(null)
      onStop?.()
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      notify(t('No se pudo detener: {error}', { error: msg }), 'error')
    } finally {
      setStopping(false)
    }
  }, [notify, onStop])

  const copyUrl = async () => {
    if (!sessionInfo?.url) return
    try {
      await navigator.clipboard.writeText(sessionInfo.url)
      setCopied(true)
      notify(t('URL copiada'), 'success')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      notify(t('No se pudo copiar'), 'error')
    }
  }

  const copyCode = async () => {
    if (!sessionInfo?.code) return
    try {
      await navigator.clipboard.writeText(sessionInfo.code)
      setCopied(true)
      notify(t('Código copiado'), 'success')
      setTimeout(() => setCopied(false), 2000)
    } catch {
      notify(t('No se pudo copiar'), 'error')
    }
  }

  if (!isOpen) return null

  const isActive = sessionInfo !== null

  return (
    <div
      className="lan-session-panel animate-slide-up"
      role="dialog"
      aria-label={t('Sesión en red')}
    >
      <div className="lan-session-header">
        <div className="lan-session-title-row">
          <div className="lan-session-icon">
            {isActive ? (
              <Wifi size={24} className="lan-wifi-active" />
            ) : (
              <WifiOff size={24} className="lan-wifi-inactive" />
            )}
          </div>
          <div>
            <h3 className="lan-session-title">{t('Sesión en red')}</h3>
            <p className="lan-session-subtitle">
              {isActive ? t('Compartiendo tu biblioteca en la red local') : t('Inicia una sesión para que otros escuchen')}
            </p>
          </div>
        </div>
        <button
          className="lan-session-close"
          onClick={onClose}
          aria-label={t('Cerrar')}
        >
          <X size={20} />
        </button>
      </div>

      {error && (
        <div className="lan-session-error" role="alert">
          <AlertTriangle size={16} />
          <span>{error}</span>
        </div>
      )}

      {!isActive ? (
        <div className="lan-session-empty">
          <QrCode size={48} className="lan-empty-icon" />
          <h4>{t('Ninguna sesión activa')}</h4>
          <p>{t('Pulsa "Iniciar sesión" para compartir tu música en la red local')}</p>
          <button
            className="lan-btn-primary lan-btn-lg"
            onClick={handleStart}
            disabled={starting || !activeRoot}
          >
            {starting ? (
              <>
                <Loader2 size={18} className="lan-spinner" />
                {t('Iniciando…')}
              </>
            ) : (
              <>
                <Play size={18} />
                {t('Iniciar sesión')}
              </>
            )}
          </button>
          {!activeRoot && (
            <p className="lan-session-hint">
              <AlertTriangle size={14} /> {t('Selecciona una carpeta en la barra lateral primero')}
            </p>
          )}
        </div>
      ) : (
        <div className="lan-session-active">
          {/* QR Code */}
          <div className="lan-qr-section">
            <h4>{t('Escanea para unirte')}</h4>
            <div className="lan-qr-container">
              {sessionInfo.qr && (
                <img
                  src={sessionInfo.qr}
                  alt="QR code to join session"
                  className="lan-qr-code"
                  width={200}
                  height={200}
                />
              )}
            </div>
          </div>

          {/* Session Info */}
          <div className="lan-info-grid">
            <div className="lan-info-item">
              <label>{t('URL de la sesión')}</label>
              <div className="lan-info-value-row">
                <code className="lan-info-value">{sessionInfo.url}</code>
                <button
                  className="lan-copy-btn"
                  onClick={copyUrl}
                  aria-label={t('Copiar URL')}
                  title={copied ? t('¡Copiado!') : t('Copiar')}
                >
                  <Copy size={16} />
                </button>
              </div>
            </div>

            <div className="lan-info-item">
              <label>{t('Código de acceso')}</label>
              <div className="lan-info-value-row">
                <code className="lan-info-code">{sessionInfo.code}</code>
                <button
                  className="lan-copy-btn"
                  onClick={copyCode}
                  aria-label={t('Copiar código')}
                  title={copied ? t('¡Copiado!') : t('Copiar')}
                >
                  <Copy size={16} />
                </button>
              </div>
            </div>

            <div className="lan-info-item">
              <label>{t('Clientes conectados')}</label>
              <div className="lan-info-value-row">
                <span className="lan-client-count">
                  <Users size={16} />
                  {sessionInfo.clients}
                </span>
              </div>
            </div>

            <div className="lan-info-item">
              <label>{t('Canciones en cola')}</label>
              <div className="lan-info-value-row">
                <span>{sessionInfo.playlist}</span>
              </div>
            </div>
          </div>

          {/* Stop button */}
          <button
            className="lan-btn-danger lan-btn-lg lan-stop-btn"
            onClick={handleStop}
            disabled={stopping}
          >
            {stopping ? (
              <>
                <Loader2 size={18} className="lan-spinner" />
                {t('Deteniendo…')}
              </>
            ) : (
              <>
                <Square size={18} />
                {t('Detener sesión')}
              </>
            )}
          </button>
        </div>
      )}
    </div>
  )
}