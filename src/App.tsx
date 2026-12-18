import { ArtistDialog } from '@/components/ArtistDialog'
import { Inspector } from '@/components/Inspector'
import { Sidebar } from '@/components/Sidebar'
import { SkinBackdrop } from '@/components/SkinBackdrop'
import { SongBrowser } from '@/components/SongBrowser'
import { ToastViewport } from '@/components/ToastViewport'
import { TopBar } from '@/components/TopBar'
import { Onboarding } from '@/components/Onboarding'
import { LibraryProvider } from '@/state/LibraryContext'

export default function App() {
  return (
    <LibraryProvider>
      <div className="mc-workbench relative flex h-full min-h-0 flex-col bg-ink-950">
        <SkinBackdrop />
        <div className="relative z-10 flex h-full min-h-0 flex-col">
          <TopBar />
          <div className="grid min-h-0 flex-1 grid-cols-[272px_minmax(0,1fr)_400px]">
            <Sidebar />
            <SongBrowser />
            <Inspector />
          </div>
          <ArtistDialog />
          <ToastViewport />
          <Onboarding />
        </div>
      </div>
    </LibraryProvider>
  )
}
