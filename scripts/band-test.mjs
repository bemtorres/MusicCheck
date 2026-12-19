import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import { BandServer } from '../electron/band-server.ts'
import { connectBand, parseInvitation, parseQR, positionAt } from '../mobile/src/connection.ts'

const selections = []
const controls = []
const server = new BandServer(() => {}, songId => selections.push(songId), command => controls.push(command))
const roster = [
  { id: 7, title: 'Tema A', artist: 'Prueba', duration: 218, lyrics: 'Texto de prueba' },
  { id: 4, title: 'Tema B', artist: 'Prueba', duration: 144 },
]
async function until(ok) {
  for (let i=0;i<200;i++) {
    if (ok()) return
    await sleep(25)
  }
  throw new Error('Timeout: '+ok)
}
const connections = []
const NativeSocket = globalThis.WebSocket
const sockets = []
globalThis.WebSocket = class extends NativeSocket {
  constructor(url) { super(url); sockets.push(this) }
}
try {
  assert.equal(parseQR('http://192.168.1.3:8080/lan/client/?code=111111'),null)
  assert.equal(parseInvitation('public.example:1234','12345678'),null)
  assert.equal(parseInvitation('192.168.1.300:1234','12345678'),null)
  assert.equal(parseQR('musiccheck://band/192.168.1.2:7000/12345678').code,'12345678')
  await server.start('127.0.0.1','Ensayo',roster)
  const {address,code,qr} = server.status()
  assert.match(qr,/^data:image\/png;base64,/)
  function join(name, pin=code, modules) {
    const events=[]
    const handle = connectBand({address,code:pin,name,instrument:name === 'A' ? 'Cantante' : 'Baterista',modules}, event => events.push(event))
    connections.push(handle)
    return {handle, last:()=>events.at(-1), socket:sockets.at(-1)}
  }
  const bad = join('Invitado','invalid')
  await until(()=>bad.last()?.phase==='closed')
  assert.equal(server.status().members.length,0)
  const first = join('A',code,['lyrics','now','setlist'])
  const second = join('B')
  await until(()=>first.last()?.phase==='pending' && second.last()?.phase==='pending')
  const id = name=>server.status().members.find(p=>p.name===name).id
  assert.equal(server.status().members.find(p=>p.id===id('A')).instrument,'Cantante')
  server.setModules(id('B'),['now'])
  assert.throws(()=>server.setSelector(id('A'),true))
  server.accept(id('A'))
  server.update({songId:7,positionSec:72,playing:false})
  await until(()=>first.last()?.monitor?.songId===7)
  assert.equal(first.last().monitor.nextSongId,4)
  assert.equal(positionAt(first.last().monitor,Date.now()),72)
  assert.equal(second.last().monitor,undefined)
  server.accept(id('B'))
  await until(()=>second.last()?.monitor?.songId===7)
  assert.equal(first.last().monitor.songs[0].lyrics,roster[0].lyrics)
  assert.deepEqual(second.last().monitor.modules,['now'])
  assert.equal(second.last().monitor.songs.length,1)
  assert.equal(second.last().monitor.songs[0].lyrics,undefined)
  assert.equal(second.last().monitor.nextSongId,null)
  assert.throws(()=>server.setSelector(id('B')))
  assert.equal(first.last().monitor.canSelect,false)
  server.setSelector(id('A'),true)
  await until(()=>first.last().monitor.canSelect)
  assert.equal(first.last().monitor.canControl,true)
  second.socket.send(JSON.stringify({type:'band.control',songId:7,action:'pause'}))
  first.socket.send(JSON.stringify({type:'band.control',songId:4,action:'play'}))
  first.socket.send(JSON.stringify({type:'band.control',songId:7,action:'skip',seconds:100}))
  first.handle.control({songId:7,action:'seek',positionSec:500})
  first.handle.control({songId:7,action:'skip',seconds:10})
  first.handle.control({songId:7,action:'pause'})
  await until(()=>controls.length>=3)
  assert.deepEqual(controls,[{songId:7,action:'seek',positionSec:218},{songId:7,action:'skip',seconds:10},{songId:7,action:'pause'}])
  second.socket.send(JSON.stringify({type:'band.select',songId:4}))
  first.socket.send(JSON.stringify({type:'band.select',songId:999}))
  first.handle.selectSong(4)
  await until(()=>selections.length>0)
  assert.deepEqual(selections,[4])
  server.setModules(id('B'), ['setlist','lyrics'])
  await until(()=>second.last().monitor.songs.length===2)
  assert.equal(second.last().monitor.songs[0].lyrics,roster[0].lyrics)
  server.setSelector(id('B'))
  await until(()=>!first.last().monitor.canSelect && second.last().monitor.canSelect)
  assert.equal(first.last().monitor.canControl,false)
  assert.equal(second.last().monitor.canControl,false)
  second.socket.send(JSON.stringify({type:'band.control',songId:7,action:'pause'}))
  first.socket.send(JSON.stringify({type:'band.control',songId:7,action:'play'}))
  await sleep(500)
  assert.equal(controls.length,3)
  first.socket.send(JSON.stringify({type:'band.select',songId:7}))
  second.handle.selectSong(7)
  await until(()=>selections.length===2)
  await sleep(60)
  assert.deepEqual(selections,[4,7])
  server.setSelector(null)
  await until(()=>!second.last().monitor.canSelect)
  server.setSelector(id('A'),true)
  server.setModules(id('A'), ['now'])
  await until(()=>first.last().monitor.songs.length===1)
  assert.equal(first.last().monitor.canSelect,false)
  assert.equal(first.last().monitor.songs[0].lyrics,undefined)
  assert.equal(second.last().monitor.songs[0].lyrics,roster[0].lyrics)
  server.update({songId:99,playing:true,positionSec:30})
  await until(()=>first.last().monitor.songId===null)
  assert.equal(first.last().monitor.songs.length,0)
  assert.equal(first.last().monitor.positionSec,0)
  assert.equal(first.last().monitor.playing,false)
  server.setSelector(id('B'))
  await until(()=>second.last().monitor.canSelect)
  second.socket.close()
  await until(()=>second.last().phase==='reconnecting')
  await until(()=>second.last().phase==='online')
  assert.equal(second.last().monitor.canSelect,false)
  first.socket.close()
  await until(()=>first.last().phase==='reconnecting')
  await server.renew()
  server.update({songId:4,playing:true,positionSec:11})
  await until(()=>first.last().monitor?.songId===4)
  assert.deepEqual(first.last().monitor.modules,['now'])
  assert.equal(first.last().monitor.songs[0].id,4)
  assert.equal(server.status().members.length,2)
  assert.ok(positionAt(first.last().monitor,Date.now())>=11)
  server.remove(id('B'))
  await until(()=>second.last().phase==='closed')
  assert.equal(first.last().phase,'online')
  const third = join('C',server.status().code)
  await until(()=>third.last()?.phase==='pending')
  third.handle.leave()
  await until(()=>server.status().members.length===1)
  server.stop()
  await until(()=>first.last().phase==='closed')
  assert.equal(server.status(),null)
  console.log('Conectar banda OK: delegación y retirada de cambio de temas, perfiles, módulos por integrante, QR, admisión, espera, sincronización, reconexión, revocación, cancelación y cierre.')
} finally {
  connections.forEach(c=>c.leave())
  server.stop()
  globalThis.WebSocket = NativeSocket
}
