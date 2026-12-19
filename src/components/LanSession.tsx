import { useEffect, useState, useCallback } from 'react'
import {
  Wifi,
  WifiOff,
  QrCode,
  X,
  Copy,
  Users,
  Loader2,
  Play,
  Square,
  AlertTriangle,
  Radio,
  ListMusic,
  Check,
  Ban,
} from 'lucide-react'
import { useLibrary } from '@/state/LibraryContext'
import { useI18n } from '@/i18n'
import type { LanSessionInfo } from '@/client/types'
import type { LanRequest, LanSessionMode } from '@shared/lan-protocol'

export interface LanSessionPanelProps {
  isOpen: boolean
  onClose: () => void
  onStart?: () => void
  onStop?: () => void
}

export function LanSessionPanel({ isOpen, onClose, onStart, onStop }: LanSessionPanelProps) {
  const { t } = useI18n()
  const { activeRoot, notify, queue } = useLibrary()

  const [sessionInfo, setSessionInfo] = useState<LanSessionInfo | null>(null)
  const [starting, setStarting] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [mode, setMode] = useState<LanSessionMode>('live')
  const [requests, setRequests] = useState<LanRequest[]>([])

  const fetchInfo = useCallback(async () => {
    try {
      const res = await window.musiccheck.lanInfo()
      setSessionInfo(res)
      setMode(res.mode ?? 'live')
      setRequests(res.requests ?? [])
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

  // El servidor avisa en tiempo real de cambios de modo y pedidos.
  useEffect(() => {
    if (!isOpen) return
    const unsubscribe = window.musiccheck.onLanSessionUpdate((update) => {
      setMode(update.mode)
      setRequests(update.requests)
    })
    return unsubscribe
  }, [isOpen])

  // Mantiene la cola y la letra sincronizadas mientras la sesión está activa:
  // si el host edita la letra de un tema, los invitados la reciben sin reiniciar.
  useEffect(() => {
    if (!isOpen || sessionInfo?.active !== true) return
    const timer = window.setTimeout(() => {
      void window.musiccheck.lanSetPlaylist(queue.filter(song => song.format !== 'WEB'))
    }, 400)
    return () => window.clearTimeout(timer)
  }, [isOpen, sessionInfo?.active, queue])

  const handleStart = useCallback(async () => {
    if (!activeRoot) {
      notify(t('No hay carpeta activa para compartir'), 'error')
      return
    }
    setStarting(true)
    setError(null)
    try {
      // Se comparte exactamente la cola visible del host (catálogo filtrado o
      // playlist activa), así los índices coinciden con lo que suena.
      await window.musiccheck.lanSetPlaylist(queue.filter(song => song.format !== 'WEB'))
      const result = await window.musiccheck.lanStart()
      window.dispatchEvent(new CustomEvent('musiccheck-lan-started'))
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
  }, [activeRoot, queue, notify, t, fetchInfo, onStart])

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

  const changeMode = useCallback(
    async (next: LanSessionMode) => {
      if (next === mode) return
      setMode(next)
      try {
        await window.musiccheck.lanSetMode(next)
        notify(
          next === 'requests'
            ? t('Modo solicitudes activado: los invitados pueden pedir temas')
            : t('Modo en vivo activado: los invitados pueden controlar la reproducción'),
          'info',
        )
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        notify(t('No se pudo cambiar el modo: {error}', { error: msg }), 'error')
        fetchInfo()
      }
    },
    [mode, notify, t, fetchInfo],
  )

  const resolveRequest = useCallback(
    async (requestId: string, action: 'play' | 'reject') => {
      try {
        await window.musiccheck.lanResolveRequest(requestId, action)
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        notify(t('No se pudo resolver el pedido: {error}', { error: msg }), 'error')
      }
    },
    [notify, t],
  )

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

  const isActive = sessionInfo?.active === true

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

          {/* Mode selector */}
          <div className="lan-mode-section">
            <label className="lan-mode-label">{t('Modo de la sesión')}</label>
            <div className="lan-mode-toggle" role="group" aria-label={t('Modo de la sesión')}>
              <button
                type="button"
                className={`lan-mode-option ${mode === 'live' ? 'active' : ''}`}
                onClick={() => changeMode('live')}
                aria-pressed={mode === 'live'}
              >
                <Radio size={16} />
                <span>
                  <strong>{t('En vivo')}</strong>
                  <small>{t('Los invitados controlan play, pausa y saltos')}</small>
                </span>
              </button>
              <button
                type="button"
                className={`lan-mode-option ${mode === 'requests' ? 'active' : ''}`}
                onClick={() => changeMode('requests')}
                aria-pressed={mode === 'requests'}
              >
                <ListMusic size={16} />
                <span>
                  <strong>{t('Solicitudes')}</strong>
                  <small>{t('Los invitados piden y votan; vos aprobás')}</small>
                </span>
              </button>
            </div>
          </div>

          {/* Requests queue */}
          {mode === 'requests' && (
            <div className="lan-requests-panel">
              <div className="lan-requests-panel-header">
                <h4>{t('Pedidos de la sala')}</h4>
                <span className="lan-requests-panel-count">{requests.length}</span>
              </div>
              {requests.length === 0 ? (
                <p className="lan-requests-empty">
                  {t('Todavía no hay pedidos. Los invitados pueden pedir temas desde su celular.')}
                </p>
              ) : (
                <ul className="lan-host-requests">
                  {[...requests]
                    .sort((a, b) => b.voters.length - a.voters.length || a.createdAt - b.createdAt)
                    .map((request) => (
                      <li key={request.id} className="lan-host-request">
                        <div className="lan-host-request-info">
                          <span className="lan-host-request-title">{request.title}</span>
                          <span className="lan-host-request-meta">
                            {request.artist} · {t('pedido por {name}', { name: request.requestedBy })} ·{' '}
                            {request.voters.length} {t('voto(s)')}
                          </span>
                        </div>
                        <div className="lan-host-request-actions">
                          <button
                            type="button"
                            className="lan-request-play"
                            onClick={() => resolveRequest(request.id, 'play')}
                            title={t('Reproducir ahora')}
                            aria-label={t('Reproducir ahora')}
                          >
                            <Check size={16} />
                          </button>
                          <button
                            type="button"
                            className="lan-request-reject"
                            onClick={() => resolveRequest(request.id, 'reject')}
                            title={t('Rechazar')}
                            aria-label={t('Rechazar')}
                          >
                            <Ban size={16} />
                          </button>
                        </div>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          )}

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