import type { ChecklistKey, SongStatus } from '@shared/types'

export interface StatusMeta {
  label: string
  shortLabel: string
  dot: string
  badge: string
  selected: string
  description: string
}

export const STATUS_META: Record<SongStatus, StatusMeta> = {
  pending: {
    label: 'Pendiente',
    shortLabel: 'Pendiente',
    dot: 'bg-mist-400',
    badge: 'border-mist-500/30 bg-mist-500/10 text-mist-300',
    selected: 'border-mist-400/60 bg-mist-400/10 text-mist-100',
    description: 'Sin revisar todavía',
  },
  approved: {
    label: 'Aprobada',
    shortLabel: 'Aprobada',
    dot: 'bg-approved',
    badge: 'border-approved/30 bg-approved/10 text-approved',
    selected: 'border-approved/60 bg-approved/10 text-approved',
    description: 'Lista para el máster',
  },
  needs_work: {
    label: 'Por mejorar',
    shortLabel: 'Revisar',
    dot: 'bg-warn',
    badge: 'border-warn/30 bg-warn/10 text-warn',
    selected: 'border-warn/60 bg-warn/10 text-warn',
    description: 'Requiere otra pasada',
  },
  rejected: {
    label: 'Descartada',
    shortLabel: 'Descartada',
    dot: 'bg-danger',
    badge: 'border-danger/30 bg-danger/10 text-danger',
    selected: 'border-danger/60 bg-danger/10 text-danger',
    description: 'Fuera del catálogo',
  },
}

export interface ChecklistItem {
  key: ChecklistKey
  label: string
  hint: string
}

export const CHECKLIST_ITEMS: ChecklistItem[] = [
  { key: 'lyrics_ok', label: 'Letra', hint: 'Letra completa y revisada' },
  { key: 'vocals_ok', label: 'Voz', hint: 'Interpretación y afinación' },
  { key: 'beat_ok', label: 'Instrumental', hint: 'Beat / arreglo aprobado' },
  { key: 'mix_ok', label: 'Mezcla', hint: 'Balance y edición final' },
  { key: 'master_ok', label: 'Máster', hint: 'Loudness y export listo' },
]

export const VOCAL_RANGES = [
  'Soprano',
  'Mezzo-soprano',
  'Contralto',
  'Tenor',
  'Barítono',
  'Bajo',
  'Contratenor',
  'Rango amplio',
]
