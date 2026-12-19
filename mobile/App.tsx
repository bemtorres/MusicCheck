import { ProfilePicker, views, type Profile } from './src/ProfilePicker'
import { BandPlayer, clock } from './src/BandPlayer'
import type { BandControl, BandTransport, BandModule } from '../shared/band-protocol'
import { useEffect, useRef, useState } from 'react'
import { AppState, Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { StatusBar } from 'expo-status-bar'
import { colors, styles as s } from './src/styles'
import { demoSongs } from './src/demo'
import { connectBand, parseInvitation, parseQR, positionAt } from './src/connection'
import type { Connection, Join, Monitor } from './src/connection'

function Brand() {
  return <View style={s.brand}>
    <View style={s.brandMark}><Text style={s.brandMarkText}>M</Text></View>
    <Text style={s.brandText}>MUSIC<Text style={s.brandAccent}>CHECK</Text></Text>
  </View>
}

function Button({ children, onPress, secondary = false }: { children: string; onPress: () => void; secondary?: boolean }) {
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({pressed}) => [s.button, secondary && s.buttonSecondary, pressed && s.pressed]}>
    <Text style={[s.buttonText, secondary && s.buttonSecondaryText]}>{children}</Text>
  </Pressable>
}

function Connect({ join, demo, message }: { join: (data: Join) => void; demo: (profile: Profile) => void; message: string }) {
  const [profile,setProfile] = useState<Profile>()
  const [editing,setEditing] = useState(true)
  const [address, setAddress] = useState('')
  const [code, setCode] = useState('')
  const [manual, setManual] = useState(false)
  const [scan, setScan] = useState(false)
  const [permission, ask] = useCameraPermissions()
  const [error, setError] = useState(message)
  const scanned = useRef(false)

  if (editing || !profile) return <ScrollView contentContainerStyle={s.connectWrap} keyboardShouldPersistTaps="handled">
    <Brand />
    {!!error && <Text style={[s.cardBody,{color:'#ffd590'}]}>{error}</Text>}
    <ProfilePicker initial={profile} save={value => {setProfile(value); setEditing(false); setError('')}}/>
  </ScrollView>

  async function camera() {
    setError('')
    try {
      if (permission?.granted || (await ask()).granted) {
        scanned.current = false
        setManual(false)
        setScan(true)
        return
      }
    } catch { /* La conexión manual sigue disponible. */ }
    setError('Cámara no disponible. Ingresa la dirección y el código del ensayo.')
    setManual(true)
  }

  function submit(invite: ReturnType<typeof parseQR>) {
    if (!profile) return
    if (!invite) return setError('Revisa la dirección local, el puerto y el código de ocho dígitos.')
    join({ ...invite, ...profile })
  }

  return <ScrollView contentContainerStyle={s.connectWrap} keyboardShouldPersistTaps="handled">
    <Brand />
    <View style={s.connectHero}>
      <Text style={s.eyebrow}>CONECTAR BANDA</Text>
      <Text style={s.title}>Sigue el ensayo{ '\n' }desde tu lugar.</Text>
      <Text style={s.subtitle}>Conéctate a la misma red privada que el computador del director.</Text>
    </View>
    <View style={s.card}>
      <Text style={s.cardTitle}>Unirse a un ensayo</Text>
      {scan ? <>
        <CameraView style={{width:'100%', aspectRatio:1, marginVertical:16}} facing="back"
          barcodeScannerSettings={{barcodeTypes:['qr']}}
          onMountError={() => {setScan(false); setManual(true); setError('No se pudo abrir la cámara.')}}
          onBarcodeScanned={({data}) => {
            if (scanned.current) return
            scanned.current = true
            setScan(false)
            const invite = parseQR(data)
            if (invite) submit(invite)
            else setError('Usa el QR de Conectar banda. El QR de la sesión web es diferente.')
          }} />
        <Button secondary onPress={() => setScan(false)}>Cancelar escaneo</Button>
      </> : <>
        <View style={{width:'100%',marginBottom:18}}>
          <Text style={s.sessionName}>{profile.name} · {profile.instrument}</Text>
          <Text style={s.cardBody}>{profile.modules.map(m => views.find(v => v.key === m)?.label).join(' · ')}</Text>
          <Pressable onPress={() => setEditing(true)} hitSlop={8}><Text style={s.link}>Cambiar perfil o módulos</Text></Pressable>
        </View>
        <Button onPress={camera}>Escanear código QR</Button>
        <Pressable onPress={() => setManual(!manual)} hitSlop={8}>
          <Text style={s.link}>{manual ? 'Ocultar conexión manual' : 'Ingresar datos manualmente'}</Text>
        </Pressable>
        {manual && <View style={s.manual}>
          <Text style={s.inputLabel}>DIRECCIÓN Y PUERTO</Text>
          <TextInput style={s.input} value={address} onChangeText={setAddress} autoCorrect={false} autoCapitalize="none"
            accessibilityLabel="Dirección y puerto" placeholder="192.168.1.24:48120" placeholderTextColor={colors.muted} />
          <Text style={s.inputLabel}>CÓDIGO TEMPORAL</Text>
          <TextInput style={s.input} value={code} onChangeText={setCode} maxLength={8} keyboardType="number-pad"
            accessibilityLabel="Código temporal" placeholder="8 dígitos" placeholderTextColor={colors.muted} />
          <Button secondary onPress={() => submit(parseInvitation(address,code))}>Conectar</Button>
        </View>}
      </>}
      {!!error && <Text accessibilityRole="alert" style={[s.cardBody,{color:'#ffd590'}]}>{error}</Text>}
    </View>
    {!scan && <Pressable onPress={() => demo(profile)} hitSlop={10}><Text style={s.link}>Explorar demostración sin conexión</Text></Pressable>}
    <Text style={s.footer}>Red local de prueba · Sin cifrado</Text>
  </ScrollView>
}

const fontKey = 'musiccheck.band.font'
function Rehearsal({ data, leave, demo, identity, selectSong, control }: {control?: (command: BandControl) => void; selectSong?: (id: number) => void; identity: string; data: Monitor; leave: () => void; demo?: (next: Monitor) => void}) {
  const [choice, setTab] = useState<BandModule>(data.modules[0])
  const tab = data.modules.includes(choice) ? choice : data.modules[0]
  const canRead = data.modules.includes('lyrics')
  const hasList = data.modules.includes('setlist')
  useEffect(() => { if (choice !== tab) setTab(tab) }, [choice,tab])
  const [preview, setPreview] = useState<number | null>(null)
  const [size, setSize] = useState(24)
  const [now,setNow] = useState(Date.now)
  const song = data.songs.find(item => item.id === data.songId)
  const canSelect = data.canSelect && hasList && !!selectSong
  const currentIndex = data.songs.findIndex(item => item.id === data.songId)
  const previous = data.songs[currentIndex - 1]
  const following = data.songs[currentIndex + 1]
  const next = hasList ? data.songs.find(item => item.id === data.nextSongId) : undefined
  const shown = data.songs.find(item => item.id === preview) ?? song
  const position = positionAt(data,now)
  const canListen = data.modules.includes('audio') && !!song?.audioUrl
  const showPlayer = canSelect || canListen || !!demo
  const canControl = !!demo || (canSelect && data.canControl && !!control)
  const playing = data.playing && !(demo && song && position >= song.duration)
  useEffect(() => {
    void AsyncStorage.getItem(fontKey).then(value => {
      if (value && +value >= 16 && +value <= 42) setSize(+value)
    }).catch(() => {})
  }, [])
  useEffect(() => {
    if (!data.playing) return
    const timer = setInterval(() => setNow(Date.now()), 350)
    return () => clearInterval(timer)
  }, [data.playing])
  useEffect(() => {setPreview(null)}, [data.songId, canRead, hasList])
  function adjust(delta: number) {
    const value = Math.max(16, Math.min(42, size + delta))
    setSize(value)
    void AsyncStorage.setItem(fontKey, String(value)).catch(() => {})
  }
  function choose(id: number) {
    if (!demo) return selectSong?.(id)
    const index = data.songs.findIndex(item => item.id === id)
    demo({...data, songId:id, nextSongId:data.songs[index+1]?.id ?? null,
      positionSec:0, playing:true, received:Date.now()})
  }
  function transport(action: BandTransport) {
    if (!song) return
    if (!demo) return control?.({...action, songId:song.id})
    const current = positionAt(data, Date.now())
    const target = action.action === 'seek' ? action.positionSec :
      action.action === 'skip' ? current + action.seconds :
      action.action === 'play' && current >= song.duration ? 0 : current
    demo({...data, positionSec:Math.max(0, Math.min(song.duration,target)), received:Date.now(),
      playing:action.action === 'play' || (action.action !== 'pause' && playing)})
  }
  function inspect(id: number) {
    if (canRead) {setPreview(id); setTab('lyrics')}
    else if (hasList) setTab('setlist')
  }
  return <>
    <View style={s.appBar}>
      <Brand />
      <Pressable onPress={leave} hitSlop={12}><Text style={{color:colors.blue,fontWeight:'700'}}>Salir</Text></Pressable>
    </View>
    <View style={s.sessionHeader}>
      <Text style={s.muted}>{demo ? 'DEMOSTRACIÓN LOCAL' : 'ENSAYO ACTIVO'}</Text>
      <Text numberOfLines={1} style={s.sessionName}>{data.name}</Text>
      <Text style={s.connection}>{identity} · {demo ? 'Demo' : 'Conectado'}</Text>
    </View>
    <View style={s.tabs}>{views.filter(v => data.modules.includes(v.key)).map(v =>
      <Pressable key={v.key} accessibilityRole="tab" accessibilityState={{selected:tab===v.key}}
        onPress={() => {setTab(v.key); setPreview(null)}} style={[s.tab, tab === v.key && s.tabActive]}>
        <Text style={[s.tabText,tab===v.key && s.tabTextActive]}>{v.label.toUpperCase()}</Text>
      </Pressable>)}</View>
    <ScrollView key={tab === 'lyrics' ? 'lyrics'+shown?.id : tab} contentContainerStyle={s.content}>
      {tab === 'now' && <>
        <Text style={s.sectionLabel}>{!song ? 'EN ESPERA' : playing ? 'REPRODUCIENDO' : 'EN PAUSA'}</Text>
        <View style={s.nowCard}>
          <View style={s.cover}><Text style={s.coverText}>{song && hasList ? String(data.songs.indexOf(song)+1).padStart(2,'0') : 'MC'}</Text></View>
          <Text style={s.nowTitle}>{song?.title ?? 'Esperando al director'}</Text>
          <Text style={s.nowArtist}>{song?.artist ?? 'Aún no se ha seleccionado un tema del repertorio.'}</Text>
          {song && !canControl && <View style={s.progressRow}>
            <Text style={s.time}>{clock(position)}</Text>
            <View style={s.progressTrack}><View style={[s.progressFill,{width: song.duration ? `${Math.min(100,100*position/song.duration)}%` : '0%'}]} /></View>
            <Text style={s.time}>{clock(song.duration)}</Text>
          </View>}
        </View>
        {next && <>
          <Text style={[s.sectionLabel,{marginTop:24}]}>A CONTINUACIÓN</Text>
          <Pressable onPress={() => inspect(next.id)} style={s.nextCard}>
            <View style={s.nextInfo}><Text style={s.nextTitle}>{next.title}</Text><Text style={s.nextArtist}>{next.artist}</Text></View>
            <Text style={s.chevron}>›</Text>
          </Pressable>
        </>}
      </>}
      {tab === 'lyrics' && <>
        <View style={s.lyricsTop}>
          <View style={{flex:1}}>
            <Text style={s.sectionLabel}>{preview && preview !== data.songId ? 'VISTA PREVIA' : 'LETRA ACTUAL'}</Text>
            <Text style={s.lyricsTitle}>{shown?.title ?? 'En espera'}</Text>
            {preview && preview !== data.songId ? <Pressable onPress={() => setPreview(null)}><Text style={s.link}>Seguir al director</Text></Pressable> : null}
          </View>
          {[-2,2].map(delta => <Pressable accessibilityLabel={delta>0?'Aumentar letra':'Reducir letra'} key={delta}
            style={{padding:12}} onPress={() => adjust(delta)}><Text style={s.fontSize}>{delta>0?'A+':'A−'}</Text></Pressable>)}
        </View>
        {shown?.lyrics ? <Text style={[s.lyrics,{fontSize:size,lineHeight:size*1.55}]}>{shown.lyrics}</Text>
          : <Text style={s.emptyTitle}>Letra no disponible</Text>}
      </>}
      {tab === 'setlist' && <>
        <Text style={s.sectionLabel}>REPERTORIO · {data.songs.length}</Text>
        {data.songs.map((item,index) => <View key={item.id} style={[s.songRow,item.id===data.songId && s.songRowActive]}>
          <Pressable disabled={!canRead} onPress={() => inspect(item.id)} style={{flex:1,flexDirection:'row',alignItems:'center'}}>
            <Text style={s.songNumber}>{String(index+1).padStart(2,'0')}</Text>
            <View style={s.songInfo}><Text style={s.songTitle}>{item.title}</Text><Text style={s.nextArtist}>{item.artist}</Text></View>
            <Text style={s.songDuration}>{clock(item.duration)}</Text>
          </Pressable>
          {item.id===data.songId ? <View style={s.currentDot}/> : showPlayer &&
            <Pressable accessibilityRole="button" accessibilityLabel={`Reproducir ${item.title} para la banda`}
              onPress={() => choose(item.id)} style={{padding:12,marginLeft:6,backgroundColor:colors.surface2,borderRadius:10}}>
              <Text style={{color:colors.accent,fontWeight:'700'}}>Reproducir</Text>
            </Pressable>}
        </View>)}
      </>}
      {tab === 'audio' && <>
        <Text style={s.sectionLabel}>AUDIO DE LA BANDA</Text>
        <View style={s.nowCard}>
          <Text style={s.nowTitle}>{song?.title ?? 'Esperando al director'}</Text>
          <Text style={s.nowArtist}>{canListen ? 'Este móvil tiene permiso para escuchar el audio local.' : 'El administrador aún no ha activado el audio para este móvil.'}</Text>
        </View>
      </>}
    </ScrollView>
    {showPlayer && <BandPlayer title={song?.title ?? 'Repertorio de la banda'}
      duration={song?.duration ?? 0} position={position} playing={playing} demo={!!demo}
      audioUrl={song?.audioUrl} listen={canListen}
      previous={previous ? () => choose(previous.id) : undefined}
      next={following ? () => choose(following.id) : undefined}
      transport={song && canControl ? transport : undefined}/>}
  </>
}

function Session({join, exit}: {join: Join; exit: (message: string) => void}) {
  const remote = useRef<ReturnType<typeof connectBand> | null>(null)
  const [state,setState] = useState<Connection>({phase:'connecting',label:'Conectando al ensayo…'})
  useEffect(() => {
    const connection = connectBand(join,next => {
      if (next.phase === 'closed') exit(next.label)
      else setState(next)
    })
    remote.current = connection
    const subscription = AppState.addEventListener('change', value => {
      if (value === 'active') connection.resume()
    })
    return () => {remote.current = null; subscription.remove(); connection.leave()}
  }, [join,exit])
  if (state.monitor) return <Rehearsal identity={join.name+' · '+join.instrument} data={state.monitor} control={cmd => remote.current?.control(cmd)} selectSong={id => remote.current?.selectSong(id)} leave={() => exit('')} />
  return <ScrollView contentContainerStyle={s.connectWrap}>
    <Brand />
    <View style={s.pendingIcon}><Text style={s.pendingIconText}>…</Text></View>
    <Text style={s.eyebrow}>{state.phase === 'pending' ? 'ESPERANDO ADMISIÓN' : 'CONECTAR BANDA'}</Text>
    <Text style={s.title}>{state.label}</Text>
    <Text style={s.subtitle}>{join.name} · {join.instrument}</Text>
    <Text style={s.subtitle}>{state.phase === 'reconnecting' ? 'Intentando recuperar la sesión del director.' : 'El director debe aceptar este dispositivo para compartir el repertorio.'}</Text>
    <Button secondary onPress={() => exit('')}>Cancelar solicitud</Button>
  </ScrollView>
}

export default function App() {
  const [demoIdentity, setDemoIdentity] = useState('')
  const [mode,setMode] = useState<string | Join | Monitor>('')
  return <SafeAreaProvider><SafeAreaView style={s.safe}><StatusBar style="light"/>
    {typeof mode === 'string' ? <Connect message={mode} join={setMode} demo={profile => {
      setDemoIdentity(profile.name+' · '+profile.instrument)
      setMode({ canSelect:false, modules: profile.modules,
      songs:demoSongs, songId:2, nextSongId:3, sessionId:'demo', name:'Banda Demo', sequence:1,
      positionSec:88, playing:true, received:Date.now(),
    })}}/> : 'songs' in mode ? <Rehearsal identity={demoIdentity} data={mode} leave={() => setMode('')} demo={setMode}/>
      : <Session join={mode} exit={setMode}/>}
  </SafeAreaView></SafeAreaProvider>
}
