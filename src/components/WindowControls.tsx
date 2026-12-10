import { Maximize2, Minimize2, Minus, X } from 'lucide-react'
import { useEffect, useState } from 'react'

export function WindowControls() {
  const [maximized, setMaximized] = useState(false)

  useEffect(() => {
    let alive = true
    void window.musiccheck.getWindowState().then((state) => {
      if (alive) setMaximized(state.maximized)
    })
    return () => {
      alive = false
    }
  }, [])

  const toggleMaximize = async () => {
    const state = await window.musiccheck.toggleMaximizeWindow()
    setMaximized(state.maximized)
  }

  return (
    <div className="window-controls window-no-drag" aria-label="Controles de ventana">
      <button type="button" className="window-control" onClick={() => void window.musiccheck.minimizeWindow()} aria-label="Minimizar" title="Minimizar">
        <Minus className="size-4" />
      </button>
      <button type="button" className="window-control" onClick={() => void toggleMaximize()} aria-label={maximized ? 'Restaurar' : 'Maximizar'} title={maximized ? 'Restaurar' : 'Maximizar'}>
        {maximized ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
      </button>
      <button type="button" className="window-control window-control-close" onClick={() => void window.musiccheck.closeWindow()} aria-label="Cerrar" title="Cerrar">
        <X className="size-4" />
      </button>
    </div>
  )
}
