import { ArtistDialog } from '@/components/ArtistDialog'
import { Inspector } from '@/components/Inspector'
import { Sidebar } from '@/components/Sidebar'
import { SongBrowser } from '@/components/SongBrowser'
import { ToastViewport } from '@/components/ToastViewport'
import { TopBar } from '@/components/TopBar'
import { Onboarding } from '@/components/Onboarding'
import { StudioBanner } from '@/components/StudioBanner'
import { LibraryProvider } from '@/state/LibraryContext'

export default function App() {
  return (
    <LibraryProvider>
      <div className="flex h-full min-h-0 flex-col bg-ink-950">
        <TopBar />
        <StudioBanner />
        <div className="grid min-h-0 flex-1 grid-cols-[272px_minmax(0,1fr)_400px]">
          <Sidebar />
          <SongBrowser />
          <Inspector />
        </div>
        <ArtistDialog />
        <ToastViewport />
        <Onboarding />
      </div>
    </LibraryProvider>
  )
}
