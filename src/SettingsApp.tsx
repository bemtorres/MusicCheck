import { Settings2 } from 'lucide-react'
import { SettingsMenu } from '@/components/SettingsMenu'
import { ToastViewport } from '@/components/ToastViewport'
import { LibraryProvider } from '@/state/LibraryContext'
import { WindowControls } from '@/components/WindowControls'

export default function SettingsApp() {
  return (
    <LibraryProvider>
      <div className="flex h-full min-h-0 flex-col bg-ink-950">
        <header className="window-drag-region flex h-14 shrink-0 items-center gap-3 border-b border-ink-700 bg-ink-900 px-5">
          <span className="brand-mark" aria-hidden="true">
            <Settings2 className="size-4" />
          </span>
          <div>
            <h1 className="text-sm font-bold tracking-tight text-mist-100">MusicCheck</h1>
            <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-mist-500">
              Ajustes · Catalog · Manage · Studio
            </p>
          </div>
          <div className="ml-auto"><WindowControls /></div>
        </header>
        <main className="min-h-0 flex-1">
          <SettingsMenu standalone />
        </main>
        <ToastViewport />
      </div>
    </LibraryProvider>
  )
}
