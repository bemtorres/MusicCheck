import { useEffect, useState } from 'react'
import { View, Text, Pressable, StyleSheet, useWindowDimensions } from 'react-native'
import Slider from '@react-native-community/slider'
import Icon from '@expo/vector-icons/MaterialCommunityIcons'
import type { BandTransport } from '../../shared/band-protocol'
import { colors } from './styles'
import { useAudioPlayer, setAudioModeAsync } from 'expo-audio'

export function clock(seconds: number) {
  const t = Math.max(0, Math.floor(seconds))
  return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0')
}

type Props = {
  title: string
  duration: number
  position: number
  playing: boolean
  previous?: () => void
  next?: () => void
  transport?: (action: BandTransport) => void
  demo: boolean
  audioUrl?: string
  listen?: boolean
}

function Control({ icon, label, press, primary }: {
  icon: keyof typeof Icon.glyphMap; label: string; press?: () => void; primary?: boolean
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={{disabled: !press}} disabled={!press} onPress={press}
    style={({pressed}) => [styles.control, primary && styles.play, {opacity: !press ? 0.3 : pressed ? 0.65 : 1}]}>
    <Icon name={icon} size={primary ? 32 : 26} color={primary ? colors.bg : colors.text} />
  </Pressable>
}

export function BandPlayer({title, duration, position, playing, previous, next, transport, demo, audioUrl, listen}: Props) {
  const [drag, setDrag] = useState<number | null>(null)
  const [muted, setMuted] = useState(false)
  const player = useAudioPlayer(listen ? (audioUrl ?? null) : null, {updateInterval:300})
  const compact = useWindowDimensions().height < 540
  const seekable = !!transport && duration > 0
  useEffect(() => { void setAudioModeAsync({playsInSilentMode:true, shouldPlayInBackground:true}).catch(() => {}) }, [])
  useEffect(() => {
    if (!listen || !audioUrl) { player.pause(); return }
    if (playing) player.play(); else player.pause()
  }, [listen, audioUrl, playing, player])
  useEffect(() => {
    if (!listen || !audioUrl || !playing || !Number.isFinite(position)) return
    if (Math.abs(player.currentTime - position) > 1.5) void player.seekTo(Math.max(0, position)).catch(() => {})
  }, [listen, audioUrl, playing, position, player])
  useEffect(() => { player.muted = muted }, [player, muted])
  return <View style={[styles.panel, compact && {paddingVertical:2}]}>
    <View style={styles.inner}>
      {!compact && <View style={styles.meta}>
        <Text numberOfLines={1} style={styles.title}>{title}</Text>
        <Text style={styles.badge}>{demo ? 'DEMO' : listen ? 'AUDIO LOCAL' : 'CONTROL DE BANDA'}</Text>
      </View>}
      {transport && <View style={styles.timeline}>
        <Text style={styles.time}>{clock(drag ?? position)}</Text>
        <Slider style={styles.slider} accessibilityLabel="Posición de la canción"
          minimumValue={0} maximumValue={duration || 1} disabled={!seekable}
          minimumTrackTintColor={colors.accent} maximumTrackTintColor="#49576b" thumbTintColor={colors.accent}
          value={drag ?? position} onSlidingStart={setDrag} onValueChange={setDrag}
          onSlidingComplete={value => {
            setDrag(null)
            if (seekable) transport({action:'seek', positionSec:value})
          }}/>
        <Text style={styles.time}>{clock(duration)}</Text>
      </View>}
      <View style={styles.buttons}>
        {listen && <Control icon={muted ? 'volume-off' : 'volume-high'} label={muted ? 'Activar sonido local' : 'Silenciar este móvil'} press={() => setMuted(value => !value)}/>} 
        <Control icon="skip-previous" label="Canción anterior" press={previous}/>
        {transport && <>
          <Control icon="rewind-10" label="Retroceder 10 segundos"
            press={seekable ? () => transport({action:'skip',seconds:-10}) : undefined}/>
          <Control primary icon={playing ? 'pause' : 'play'} label={playing ? 'Pausar' : 'Reproducir'}
            press={() => transport({action:playing ? 'pause' : 'play'})}/>
          <Control icon="fast-forward-10" label="Adelantar 10 segundos"
            press={seekable ? () => transport({action:'skip',seconds:10}) : undefined}/>
        </>}
        {!transport && <Pressable disabled={!next} onPress={next} style={styles.start}>
          <Text style={{color:colors.accent,fontWeight:'700'}}>{duration ? 'Siguiente' : 'Iniciar lista'}</Text>
        </Pressable>}
        <Control icon="skip-next" label="Canción siguiente" press={next}/>
      </View>
    </View>
  </View>
}

const styles = StyleSheet.create({
  panel:{borderTopWidth:1,borderColor:colors.line,backgroundColor:colors.surface,paddingHorizontal:16,paddingVertical:12},
  inner:{width:'100%',maxWidth:600,alignSelf:'center'},
  meta:{flexDirection:'row',alignItems:'center',gap:10,marginBottom:2},
  title:{flex:1,color:colors.text,fontSize:14,fontWeight:'700'},
  badge:{color:colors.accent,fontSize:10,fontWeight:'700',letterSpacing:1},
  timeline:{flexDirection:'row',alignItems:'center'},
  slider:{flex:1,height:40},
  time:{fontSize:12,color:'#c6d0e2',fontVariant:['tabular-nums']},
  buttons:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',maxWidth:390,width:'100%',alignSelf:'center'},
  control:{width:44,height:48,justifyContent:'center',alignItems:'center'},
  play:{width:52,height:52,borderRadius:26,backgroundColor:colors.accent},
  start:{padding:12},
})
