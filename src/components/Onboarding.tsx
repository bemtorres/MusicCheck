import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, FolderOpen, ListMusic, Radio, Sparkles, Star } from 'lucide-react'
import { LOCALES, useI18n } from '@/i18n'
import { getReactBitsEnabled, saveReactBitsEnabled } from '@/lib/reactbits'

const ONBOARDING_KEY = 'musiccheck.onboarding.dismissed'

const steps = [
  {
    icon: FolderOpen,
    eyebrow: '01 / CATÁLOGO',
    title: 'Tu biblioteca, en un solo lugar.',
    body: 'Elige una carpeta y MusicCheck encontrará tus temas, leerá sus metadatos y conservará tu trabajo aunque los archivos se muevan.',
  },
  {
    icon: Star,
    eyebrow: '02 / REVISIÓN',
    title: 'Escucha y decide con contexto.',
    body: 'Reproduce cada canción, asigna estado y puntuación, completa el checklist de producción y guarda letras y notas del productor.',
  },
  {
    icon: ListMusic,
    eyebrow: '03 / ORGANIZACIÓN',
    title: 'Convierte ideas en sesiones.',
    body: 'Crea playlists, ordena tus temas, edita fichas de artistas y encuentra cualquier detalle desde la búsqueda del catálogo.',
  },
  {
    icon: Radio,
    eyebrow: '04 / SESIÓN LAN',
    title: 'Comparte la escucha en tu red.',
    body: 'Activa una sesión local, muestra el QR y permite que invitados controlen la reproducción o pidan temas desde su celular.',
  },
]

function wasDismissed(): boolean {
  try {
    return window.localStorage.getItem(ONBOARDING_KEY) === '1'
  } catch {
    return false
  }
}

export function Onboarding() {
  const { t, locale, setLocale } = useI18n()
  const [visible, setVisible] = useState(() => !wasDismissed())
  const [stepIndex, setStepIndex] = useState(0)
  const [remember, setRemember] = useState(false)
  const [reactBitsEnabled, setReactBitsEnabled] = useState(getReactBitsEnabled)
  const step = steps[stepIndex]
  const Icon = step.icon
  const last = stepIndex === steps.length - 1

  if (!visible) return null

  const finish = () => {
    if (remember) {
      try {
        window.localStorage.setItem(ONBOARDING_KEY, '1')
      } catch {
        // La introducción se cierra aunque el almacenamiento no esté disponible.
      }
    }
    setVisible(false)
  }

  return (
    <motion.div className="onboarding-backdrop" role="dialog" aria-modal="true" aria-labelledby="onboarding-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <motion.div className="onboarding-shell" initial={{ opacity: 0, y: 26, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 24 }}>
        <div className="onboarding-visual" aria-hidden="true">
          <div className="onboarding-glow onboarding-glow-one" />
          <div className="onboarding-glow onboarding-glow-two" />
          <div className="onboarding-logo">
            <svg viewBox="0 0 72 72" className="size-16" fill="none">
              <rect x="3" y="3" width="66" height="66" rx="19" stroke="currentColor" strokeWidth="3" />
              <path d="M11 39h13l6-17 9 30 9-23 6 10h8" stroke="url(#onboarding-wave)" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
              <defs>
                <linearGradient id="onboarding-wave" x1="11" y1="36" x2="61" y2="36" gradientUnits="userSpaceOnUse">
                  <stop stopColor="var(--mc-accent-2)" />
                  <stop offset="0.52" stopColor="var(--mc-warn)" />
                  <stop offset="1" stopColor="var(--mc-accent)" />
                </linearGradient>
              </defs>
            </svg>
          </div>
          <p className="onboarding-side-label">CATALOG · MANAGE · STUDIO</p>
        </div>

        <div className="onboarding-content">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="panel-label text-accent">MUSICCHECK STUDIO</p>
              <h1 id="onboarding-title" className="mt-2 text-2xl font-bold tracking-tight text-mist-100 sm:text-3xl">{t('Bienvenido a tu estudio.')}</h1>
            </div>
            <Sparkles className="size-5 shrink-0 text-accent" />
          </div>

          <div className="mt-5 rounded-xl border border-ink-700 bg-ink-900/55 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold text-mist-200">{t('Idioma base')}</p>
                <p className="mt-0.5 text-[10px] text-mist-600">{t('Selecciona el idioma de tu estudio')}</p>
              </div>
              <div className="flex items-center gap-1">
                {LOCALES.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => setLocale(option.id)}
                    className={`rounded-md border px-2 py-1.5 text-[10px] font-semibold transition ${locale === option.id ? 'border-accent/50 bg-accent/15 text-accent' : 'border-ink-600 text-mist-500 hover:border-ink-500 hover:text-mist-200'}`}
                    aria-pressed={locale === option.id}
                  >
                    {option.short}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-accent/20 bg-accent/[0.06] p-3">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-mist-200">ReactBits · Motion UI</p>
              <p className="mt-0.5 text-[10px] text-mist-600">Activa microanimaciones y fondos interactivos para tu estudio.</p>
              <a className="mt-1 inline-block text-[9px] text-accent hover:underline" href="https://reactbits.dev/" target="_blank" rel="noreferrer">Explorar reactbits.dev</a>
            </div>
            <input type="checkbox" checked={reactBitsEnabled} onChange={(event) => { setReactBitsEnabled(event.target.checked); saveReactBitsEnabled(event.target.checked) }} className="checkbox-accent" aria-label="Activar ReactBits" />
          </div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={stepIndex} className="onboarding-step-card" initial={{ opacity: 0, x: 22 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -22 }} transition={{ duration: 0.24, ease: 'easeOut' }}>
              <motion.div className="onboarding-step-icon" initial={{ rotate: -12, scale: 0.8 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 380, damping: 16 }}><Icon className="size-5" /></motion.div>
              <p className="panel-label text-mist-500">{t(step.eyebrow)}</p>
              <h2 className="mt-2 text-xl font-semibold tracking-tight text-mist-100">{t(step.title)}</h2>
              <p className="mt-3 max-w-[520px] text-sm leading-6 text-mist-300">{t(step.body)}</p>
            </motion.div>
          </AnimatePresence>

          <div className="mt-5 flex items-center gap-1.5" aria-label={t('Progreso de introducción')}>
            {steps.map((item, index) => <span key={item.eyebrow} className={`onboarding-dot ${index === stepIndex ? 'is-active' : ''}`} />)}
            <span className="ml-2 font-mono text-[10px] text-mist-600">{String(stepIndex + 1).padStart(2, '0')} / {String(steps.length).padStart(2, '0')}</span>
          </div>

          <label className="mt-6 flex cursor-pointer items-center gap-2 text-[11px] text-mist-400">
            <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="checkbox-accent" />
            {t('No volver a mostrar esta introducción')}
          </label>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <button type="button" onClick={finish} className="onboarding-skip">{t('Saltar introducción')}</button>
            <div className="flex items-center gap-2">
              <button type="button" disabled={stepIndex === 0} onClick={() => setStepIndex((value) => value - 1)} className="icon-button border border-ink-600 disabled:opacity-30" aria-label={t('Paso anterior')}><ArrowLeft className="size-4" /></button>
              <button type="button" onClick={() => last ? finish() : setStepIndex((value) => value + 1)} className="onboarding-next">
                {last ? <><Check className="size-4" />{t('Comenzar')}</> : <>{t('Siguiente')}<ArrowRight className="size-4" /></>}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}
