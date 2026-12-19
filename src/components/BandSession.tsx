import { useEffect, useRef, useState } from 'react'
import { Users, X, Check, RefreshCw, Radio, UserMinus } from 'lucide-react'
import type { BandInfo, BandCommand, BandModule } from '@shared/band-protocol'
import { useLibrary } from '@/state/LibraryContext'
import { errorMessage } from '@/lib/format'

const modules: [BandModule, string][] = [['now', 'Ahora'], ['lyrics', 'Letra'], ['setlist', 'Repertorio'], ['audio', 'Audio']]

export function BandSession() {
  const { queue, activePlaylist, notify } = useLibrary()
  const [info, setInfo] = useState<BandInfo | null>(null)
  const [addresses, setAddresses] = useState<{name: string; address: string}[]>([])
  const [address, setAddress] = useState('')
  const [name, setName] = useState('')
  const [lyrics, setLyrics] = useState(false)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const songs = queue.filter(s => !s.missing && s.format !== 'WEB')
  const selector = info?.members.find(member => member.canSelect)
  const ordered = [...(info?.members ?? [])].sort((a,b) => {
    const rank = {pending:0, online:1, offline:2}
    return rank[a.status] - rank[b.status] || a.name.localeCompare(b.name, 'es')
  })
  const pending = info?.members.filter(p => p.status === 'pending').length ?? 0
  const online = info?.members.filter(p => p.status === 'online').length ?? 0

  async function refresh() {
    try {
      const state = await window.musiccheck.bandStatus()
      setInfo(state.info)
      setAddresses(state.addresses)
      setAddress(old => state.addresses.find(n => n.address === old)?.address ?? state.addresses[0]?.address ?? '')
    } catch (e) { setError(errorMessage(e)) }
  }

  useEffect(() => {
    void refresh()
    return window.musiccheck.onBandChange(setInfo)
  }, [])

  useEffect(() => {
    if (open) dialog.current?.showModal()
  }, [open])

  async function run(command: BandCommand) {
    setBusy(true)
    setError('')
    try {
      await window.musiccheck.bandCommand(command)
      if (command.action === 'stop') {
        dialog.current?.close()
        notify('Ensayo finalizado', 'success')
      }
    } catch (e) { setError(errorMessage(e)) }
    finally { setBusy(false) }
  }

  return <>
    <button type="button" data-band-launch className="toolbar-button" onClick={() => {
      setError('')
      if (!info) setName(activePlaylist?.name.slice(0,40) || 'Ensayo de banda')
      void refresh()
      setOpen(true)
    }}>
      <Users size={15} className={info ? 'text-approved' : 'text-accent'} />
      {info ? 'Banda · ' + online : 'Conectar banda'}
      {pending > 0 && <span className="rounded-full bg-accent px-1.5 text-ink-950">{pending}</span>}
    </button>
    {open && <dialog ref={dialog} onClose={() => setOpen(false)} aria-label="Conectar banda" style={{width:info ? 970 : 500}} className="window-no-drag m-auto max-h-[92vh] max-w-[96vw] overflow-y-auto rounded-2xl border border-ink-600 bg-ink-900 p-5 text-xs text-mist-200 shadow-2xl backdrop:bg-black/70">
      <header className="mb-4 flex items-center gap-3">
        <Users className="text-accent" size={20} />
        <h2 className="min-w-0 flex-1 truncate text-base font-semibold">{info?.name ?? 'Conectar banda'}</h2>
        <button className="icon-button" aria-label="Cerrar" onClick={() => dialog.current?.close()}><X size={16} /></button>
      </header>
      {!info ? <form className="space-y-4" onSubmit={e => {
        e.preventDefault()
        void run({action: 'start', address, name, ids: songs.map(s => s.id), lyrics})
      }}>
        <p className="leading-relaxed text-mist-400">Cada músico seguirá el ensayo desde su teléfono. Tú controlas la reproducción en este equipo.</p>
        <label className="block">Nombre del ensayo
          <input className="field mt-1" value={name} maxLength={40} onChange={e => setName(e.target.value)} required />
        </label>
        <div className="rounded-lg border border-ink-600 p-3">
          <p className="truncate font-medium">{activePlaylist?.name ?? 'Cola del catálogo'} · {songs.length} temas locales</p>
          <p className="mt-1 text-mist-400">Se compartirá esta lista en su orden actual. El audio se activa por participante después de admitirlo.</p>
          <label className="mt-3 flex items-center gap-2"><input type="checkbox" checked={lyrics} onChange={e => setLyrics(e.target.checked)} />Compartir también las letras</label>
        </div>
        <div className="flex items-center gap-2">
          <select className="field min-w-0 flex-1" value={address} aria-label="Red local" onChange={e => setAddress(e.target.value)}>
            {!addresses.length && <option value="">Conecta el equipo a una red local</option>}
            {addresses.map(n => <option value={n.address} key={n.address}>{n.name} · {n.address}</option>)}
          </select>
          <button className="icon-button" type="button" title="Actualizar redes" onClick={() => void refresh()}><RefreshCw size={16}/></button>
        </div>
        <p className="text-warn">Usa solo una red privada de confianza y material de prueba. La conexión local no está cifrada.</p>
        {(!songs.length || songs.length > 300) && <p>Selecciona una lista de 1 a 300 temas locales antes de iniciar.</p>}
        <button className="toolbar-button w-full justify-center" disabled={busy || !name.trim() || !address || !songs.length || songs.length > 300}>Iniciar ensayo</button>
      </form> : <>
        <section className="flex items-center gap-5 rounded-xl border border-ink-600 bg-ink-950/40 p-3">
          {info.qr && <img src={info.qr} className="size-32 rounded-lg" alt="Invitación al ensayo" />}
          <div className="min-w-0 flex-1">
            <p className="panel-label">Invitar a la banda</p>
            <p className="mt-1 font-mono text-2xl font-semibold tracking-widest text-accent">{info.code || 'QR vencido'}</p>
            <p className="mt-1 text-mist-300">{info.address}
              {info.code && <span className="ml-3 text-mist-400">Vence a las {new Date(info.expiresAt).toLocaleTimeString()}</span>}
            </p>
            <button className="toolbar-button mt-3" disabled={busy} onClick={() => void run({action:'renew'})}>
              <RefreshCw size={13}/> Renovar invitación
            </button>
          </div>
          <div className="w-[38%] border-l border-ink-600 px-5">
            <div className="flex items-center gap-2 text-mist-400"><Radio size={16} className="text-accent"/>Control del ensayo</div>
            <p className="mt-1 truncate text-base font-semibold" title={selector?.name}>{selector?.name ?? 'Solo el computador'}</p>
            <p className="mt-1 text-mist-400">{selector ? (selector.canControl ? 'Reproductor completo' : 'Solo cambio de canciones') : 'Sin control móvil delegado'}</p>
            <p className="mt-3 text-mist-300">{info.count} temas · {info.lyricsEnabled ? 'Letras disponibles' : 'Sin letras compartidas'}</p>
          </div>
        </section>
        <div className="mb-2 mt-5 flex items-center gap-3">
          <h3 className="flex-1 text-sm font-semibold">Participantes ({info.members.length})</h3>
          <span className="text-approved">{online} en línea</span>
          <span className={pending ? 'text-warn' : 'text-mist-400'}>{pending} en espera</span>
          <span className="text-mist-400">{info.members.length-online-pending} sin conexión</span>
        </div>
        <div className="max-h-[38vh] overflow-auto rounded-xl border border-ink-600">
          <table className="w-full min-w-[865px] table-fixed border-separate border-spacing-0 text-left" aria-label="Participantes de la banda">
            <colgroup>
              <col/><col className="w-[120px]"/><col className="w-[115px]"/>
              <col className="w-[60px]"/><col className="w-[54px]"/><col className="w-[80px]"/>
              <col className="w-[166px]"/><col className="w-[130px]"/>
            </colgroup>
            <thead className="sticky top-0 z-10 bg-ink-800 text-[11px] text-mist-300">
              <tr>
                <th scope="col" className="px-3 py-3">Nombre</th>
                <th scope="col">Cargo</th><th scope="col">Estado</th>
                {modules.map(([key,label]) => <th key={key} scope="col" className="text-center">{label}</th>)}
                <th scope="col" className="pl-2">Control móvil</th>
                <th scope="col" className="pr-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {!ordered.length && <tr><td colSpan={8} className="px-6 py-9 text-center text-mist-400">
                Escanea el QR desde MusicCheck Mobile. Las solicitudes aparecerán aquí.
              </td></tr>}
              {ordered.map(member => {
                const waiting = member.status === 'pending'
                const connected = member.status === 'online'
                const hasList = member.modules.includes('setlist')
                const status = {pending:'En espera', online:'En línea', offline:'Sin conexión'}[member.status]
                const hint = !connected ? 'Disponible al conectar' : !member.supportsSelect ? 'Actualiza la app móvil'
                  : !hasList ? 'Activa Repertorio para delegar' : 'Permiso de reproducción'
                return <tr key={member.id} className={`[&>td]:border-t [&>td]:border-ink-700 [&>th]:border-t [&>th]:border-ink-700 ${member.canSelect ? 'bg-accent/10' : 'hover:bg-ink-800/60'}`}>
                  <th scope="row" className="px-3 py-3 font-medium">
                    <div className="flex items-center gap-2">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-ink-700 text-accent" aria-hidden="true">
                        {member.name.slice(0,1).toUpperCase()}
                      </span>
                      <span className="truncate" title={member.name}>{member.name}</span>
                    </div>
                  </th>
                  <td className="truncate pr-2 text-mist-300" title={member.instrument}>{member.instrument || 'Integrante'}</td>
                  <td className={connected ? 'text-approved' : waiting ? 'text-warn' : 'text-mist-400'}>
                    <span className="mr-1.5 inline-block size-1.5 rounded-full bg-current"/>{status}
                  </td>
                  {modules.map(([key,label]) => {
                    const active = member.modules.includes(key)
                    const unavailable = (key === 'lyrics' && !info.lyricsEnabled) || (key === 'audio' && !connected)
                    const last = active && member.modules.length === 1
                    return <td key={key} className="text-center">
                      <button type="button" aria-pressed={active} aria-label={label+' de '+member.name}
                        title={unavailable ? 'No hay letras compartidas' : last ? 'Deja un módulo activo' : label}
                        disabled={busy || unavailable || last}
                        className="inline-flex size-9 items-center justify-center rounded-md hover:bg-ink-700/60"
                        onClick={() => void run({action:'modules', id:member.id, modules:active
                          ? member.modules.filter(m => m !== key) : [...member.modules,key]})}>
                        <span className="sr-only">{label}</span>
                        <span className={`flex size-[18px] items-center justify-center rounded-[5px] border ${active
                          ? 'border-accent bg-accent text-ink-950' : unavailable ? 'border-ink-700 bg-ink-800' : 'border-mist-600'}`}>
                          {active && <Check size={13} strokeWidth={3}/>}
                        </span>
                      </button>
                    </td>
                  })}
                  <td className="px-2">
                    <select data-band-selector aria-label={'Control de '+member.name} title={hint}
                      className="field-compact text-[11px] disabled:opacity-50"
                      value={member.canControl ? 'full' : member.canSelect ? 'select' : 'read'}
                      disabled={busy || !connected || !hasList || !member.supportsSelect}
                      onChange={event => {
                        const value = event.target.value
                        void run({action:'selector', id:value === 'read' ? null : member.id, transport:value === 'full'})
                      }}>
                      <option value="read">Solo lectura</option>
                      <option value="select">Cambiar temas</option>
                      <option value="full" disabled={!member.supportsTransport}>Reproductor</option>
                    </select>
                  </td>
                  <td className="pr-2">
                    <div className="flex items-center justify-end gap-1">
                      {waiting && <button className="toolbar-button" disabled={busy}
                        onClick={() => void run({action:'accept',id:member.id})}>Admitir</button>}
                      <button className="icon-button hover:text-danger" disabled={busy}
                        aria-label={(waiting ? 'Rechazar a ' : 'Retirar a ')+member.name}
                        title={waiting ? 'Rechazar' : 'Retirar'} onClick={() => void run({action:'remove',id:member.id})}>
                        {waiting ? <X size={15}/> : <UserMinus size={15}/>}
                      </button>
                    </div>
                  </td>
                </tr>
              })}
            </tbody>
          </table>
        </div>
        <footer className="mt-4 flex items-center gap-6">
          <p className="flex-1 leading-relaxed text-mist-400">Activa Letras y Audio por integrante según corresponda. Repertorio permite delegar el reproductor a un solo móvil; el audio se sirve por la red local y no incluye YouTube.</p>
          <button className="toolbar-button shrink-0 text-danger" disabled={busy} onClick={() => void run({action:'stop'})}>Finalizar ensayo</button>
        </footer>
      </>}
      {error && <p className="mt-3 text-danger" role="alert">{error}</p>}
    </dialog>}
  </>
}
