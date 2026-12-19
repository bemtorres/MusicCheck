import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Icon from '@expo/vector-icons/MaterialCommunityIcons'
import type { BandModule } from '../../shared/band-protocol'
import { colors, styles as s } from './styles'

export type Profile = { name: string; instrument: string; modules: BandModule[] }
const key = 'musiccheck.band.profile.v1'
const roles: { label: string; icon: keyof typeof Icon.glyphMap; modules: BandModule[] }[] = [
  {label:'Cantante', icon:'microphone', modules:['lyrics','now','setlist']},
  {label:'Guitarrista', icon:'guitar-electric', modules:['now','setlist','lyrics']},
  {label:'Bajista', icon:'music-clef-bass', modules:['now','setlist']},
  {label:'Baterista', icon:'metronome', modules:['now','setlist']},
  {label:'Tecladista', icon:'piano', modules:['setlist','now','lyrics']},
  {label:'Director', icon:'account-group', modules:['setlist','now','lyrics']},
  {label:'Sonido', icon:'tune', modules:['now','setlist']},
  {label:'Invitado', icon:'headphones', modules:['now']},
  {label:'Otro', icon:'music-note-plus', modules:['now','lyrics','setlist']},
]

export const views: {key: BandModule; label: string; detail: string}[] = [
  {key:'now',label:'Ahora',detail:'Tema actual, tiempo y progreso'},
  {key:'lyrics',label:'Letra',detail:'Texto ajustable si el director lo comparte'},
  {key:'setlist',label:'Repertorio',detail:'Orden y próximos temas'},
  {key:'audio',label:'Audio',detail:'Escuchar la sesión desde este móvil'},
]

export function ProfilePicker({ save, initial }: {save: (profile: Profile) => void; initial?: Profile}) {
  const [name,setName] = useState(initial?.name ?? '')
  const [role,setRole] = useState('')
  const [other,setOther] = useState('')
  const [modules,setModules] = useState<BandModule[]>([])
  const [ready,setReady] = useState(false)
  useEffect(() => {
    let alive = true
    async function load() {
      try {
        const profile: Profile = initial ?? JSON.parse(await AsyncStorage.getItem(key) ?? 'null')
        if (!alive || !profile || typeof profile.name !== 'string' || typeof profile.instrument !== 'string' || !Array.isArray(profile.modules)) return
        const valid = [...new Set(profile.modules.filter(m => views.some(v => v.key === m)))]
        if (!valid.length) return
        setName(profile.name)
        const found = roles.find(r => r.label === profile.instrument)
        setRole(found?.label ?? 'Otro')
        setOther(found ? '' : profile.instrument)
        setModules(valid)
      } catch { /* El selector sigue disponible sin almacenamiento. */ }
      finally { if (alive) setReady(true) }
    }
    void load()
    return () => {alive = false}
  }, [initial])
  const instrument = role === 'Otro' ? other.trim() : role
  const canContinue = !!name.trim() && !!instrument && modules.length > 0
  if (!ready) return <Text style={s.subtitle}>Cargando perfil…</Text>
  return <View style={styles.container}>
    <Text style={s.eyebrow}>MODO BANDA</Text>
    <Text style={[s.title,{textAlign:'left',fontSize:28}]}>Elige tu perfil</Text>
    <Text style={[s.inputLabel,{marginTop:18}]}>TU NOMBRE</Text>
    <TextInput style={s.input} value={name} onChangeText={setName} maxLength={40}
      accessibilityLabel="Nombre" placeholder="Ej. Camila" placeholderTextColor={colors.muted}/>
    <Text style={[s.inputLabel,{marginTop:20}]}>TU FUNCIÓN EN LA BANDA</Text>
    <View style={styles.grid} accessibilityRole="radiogroup">
      {roles.map(r => {
        const selected = role === r.label
        return <Pressable key={r.label} accessibilityRole="radio" accessibilityState={{checked:selected}}
          onPress={() => { if (!selected) { setRole(r.label); setModules(r.modules) } }}
          style={[styles.role, selected && styles.selected]}>
          <Icon name={r.icon} size={25} color={selected ? colors.accent : colors.muted}/>
          <Text style={[styles.roleText, selected && s.brandAccent]}>{r.label}</Text>
        </Pressable>
      })}
    </View>
    {role === 'Otro' && <TextInput style={[s.input,{marginTop:12}]} placeholderTextColor={colors.muted}
      placeholder="Instrumento o función" value={other} maxLength={40} onChangeText={setOther}/>}
    {role === 'Director' && <Text style={s.cardBody}>El control de reproducción se mantiene en el computador.</Text>}
    {role ? <>
      <Text style={[s.inputLabel,{marginTop:22}]}>MIS MÓDULOS</Text>
      {views.map(v => {
        const active = modules.includes(v.key)
        return <View key={v.key} style={styles.row}>
          <View style={{flex:1}}>
            <Text style={s.songTitle}>{v.label}</Text>
            <Text style={s.nextArtist}>{v.detail}</Text>
          </View>
          <Switch accessibilityLabel={v.label} value={active} disabled={active && modules.length===1}
            trackColor={{true:colors.accent,false:colors.line}}
            onValueChange={enabled => setModules(enabled ? [...modules,v.key] : modules.filter(m => m!==v.key))}/>
        </View>
      })}
      <Text style={[s.cardBody,{fontSize:12}]}>Deja al menos uno activo. El director puede ajustar los módulos durante el ensayo.</Text>
    </> : <Text style={s.cardBody}>Elige una función para personalizar tus módulos.</Text>}
    <Pressable accessibilityRole="button" disabled={!canContinue} style={[s.button,{marginTop:20,opacity:canContinue?1:0.45}]}
      onPress={() => {
        const profile = {name:name.trim(), instrument, modules}
        void AsyncStorage.setItem(key, JSON.stringify(profile)).catch(() => {})
        save(profile)
      }}>
      <Text style={s.buttonText}>Continuar</Text>
    </Pressable>
  </View>
}

const styles = StyleSheet.create({
  container:{width:'100%',maxWidth:460,marginTop:26},
  grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:9},
  role:{width:'31.7%',minHeight:74,alignItems:'center',justifyContent:'center',gap:7,borderRadius:14,
    borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,paddingVertical:8},
  selected:{borderColor:colors.accent,backgroundColor:'#14302c'},
  roleText:{color:colors.text,fontWeight:'600',fontSize:12,textAlign:'center'},
  row:{flexDirection:'row',alignItems:'center',gap:8,borderBottomWidth:1,borderColor:colors.line,paddingVertical:10},
})
