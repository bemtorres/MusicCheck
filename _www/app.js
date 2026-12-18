const $ = id => document.getElementById(id)
const icon = name => icons[name]
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon))
const statuses = ['En revisión','Aprobado','Pendiente','Rechazado']
const lists = {studio:'Sesión de estudio',final:'Mezclas finales'}
const views = {all:'Catálogo',artists:'Artistas',lists:'Playlists',lan:'Sesión LAN',...lists}
const tracks = [
 ['Órbita','Luna Vega',222,0,4],
 ['A contraluz','Nico Sur',198,1,5],
 ['Marea alta','Azul Norte',245,2,0],
 ['Sin señal','Luna Vega',186,0,3],
 ['Costa dorada','Nico Sur',212,1,5],
 ['Glaciar','Azul Norte',234,2,0]
].map(([title,artist,duration,status,rating],id)=>({
 id,title,artist,duration,status,rating,checks:[true,true,true,status===1,status===1],
 notes:id===0?'Subir un poco la voz en el estribillo.':'',studio:id<3,final:status===1
}))
let song=tracks[0], view='all', elapsed=68, playing=false, session=false, request=null, step=-1
const time = n => Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
const cover = t => '<div class="cover art'+t.id+'"></div>'
const label = t => '<div class="min-w-0"><strong>'+t.title+'</strong><div class="muted">'+t.artist+'</div></div>'
const options = statuses.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('')
$('states').innerHTML='<option value="">Todos los estados</option>'+options
function filtered(){
 return tracks.filter(t=>(!lists[view] || t[view]) &&
  (t.title+' '+t.artist).toLowerCase().includes($('search').value.trim().toLowerCase()) &&
  (!$('states').value || t.status===Number($('states').value)))
}
function catalog(){
 document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view))
 $('title').textContent=views[view]
 const special=['lists','artists','lan'].includes(view)
 $('search').parentElement.hidden=$('filter').hidden=special
 if(special) toggleFilter(false)
 let content=''
 if(view==='lan'){
  content='<div class="session">'+icon('Radio')+'<h3>Escucha con invitados</h3><p>Esta simulación no abre conexiones de red.</p><button class="btn primary" id="connect">'+(session?'Cerrar sesión':'Iniciar sesión LAN')+'</button>'
  if(session) content+='<div class="phone">'+icon('Smartphone')+' Invitado conectado · Simulación<p>'+song.title+' · '+song.artist+'</p><button class="btn glass" id="ask">Pedir este tema</button></div><p role="status">'+(request?'Solicitud recibida · '+request.title:'Sin solicitudes')+'</p>'
  content+='</div>'
 }else if(view==='lists'||view==='artists'){
  const items=view==='lists'?Object.entries(lists):[...new Set(tracks.map(t=>t.artist))].map(a=>['all',a])
  content=items.map(([key,name])=>'<button class="entry" data-open="'+key+'">'+icon(key==='all'?'User':'ListMusic')+name+icon('ChevronRight')+'</button>').join('')
 }else{
  content='<div class="row headings"><span>#</span><span>Título</span><span>Estado</span><span class="score">Puntuación</span>'+icon('Clock3')+'</div>'
  const rows=filtered()
  content+=rows.map((t,i)=>`<button class="row ${t===song?'selected':''}" data-song="${t.id}" aria-pressed="${t===song}">
   <span>${t===song?icon('AudioLines'):i+1}</span><div class="flex items-center gap-3">${cover(t)}${label(t)}</div>
   <span class="badge s${t.status}">${statuses[t.status]}</span>
   <span class="score">${'★'.repeat(t.rating)}<span>${'★'.repeat(5-t.rating)}</span></span><span>${time(t.duration)}</span></button>`).join('')
  if(!rows.length)content+='<p class="p-4">No hay coincidencias. Cambia los filtros o añade un tema desde su ficha.</p>'
 }
 $('songs').innerHTML=content
}
function changeView(key,query=''){
 view=key
 $('search').value=query
 $('states').value=''
 toggleFilter(false)
 catalog()
}
function toggleFilter(open){
 $('states').hidden=!open
 $('filter').setAttribute('aria-expanded',open)
}
$('search').oninput=catalog
$('states').onchange=catalog
$('filter').onclick=()=>{if(!$('states').hidden)$('states').value='';toggleFilter($('states').hidden);catalog()}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>changeView(b.dataset.view))
$('songs').onclick=e=>{
 const b=e.target.closest('button')
 if(!b)return
 if(b.dataset.song)select(tracks[b.dataset.song])
 if(b.dataset.open)changeView(b.dataset.open,b.dataset.open==='all'?b.textContent.trim():'')
 if(b.id==='connect'){session=!session;request=null;catalog()}
 if(b.id==='ask'){request=song;catalog()}
}
function review(){
 $('review').innerHTML=`
 <div class="flex items-center gap-3">${cover(song)}${label(song)}</div>
 <div class="flex items-center justify-between mt-4"><span>Estado</span><select aria-label="Estado del tema" id="status" class="s${song.status}">${options}</select></div>
 <div class="flex items-center justify-between mt-2"><span>Puntuación</span><div id="rating">${[1,2,3,4,5].map(n=>'<button aria-label="'+n+' de 5" data-rate="'+n+'">★</button>').join('')}</div></div>
 <hr><strong>Checklist de producción</strong>
 ${['Letra','Voces','Beat','Mezcla','Máster'].map((s,i)=>'<label><input type="checkbox" data-check="'+i+'" '+(song.checks[i]?'checked':'')+'>'+s+'</label>').join('')}
 <label for="note"><strong>Notas del productor</strong></label><textarea id="note" placeholder="Añadir nota…"></textarea>
 <details><summary>Añadir a playlist</summary>${Object.entries(lists).map(([key,name])=>'<label><input type="checkbox" data-list="'+key+'" '+(song[key]?'checked':'')+'>'+name+'</label>').join('')}</details>`
 $('note').value=song.notes
 if(step===2){
  const panel=document.querySelector('#review details')
  panel.open=true
  panel.classList.add('focus-step')
 }
 $('note').oninput=e=>song.notes=e.target.value
 $('status').value=song.status
 $('status').onchange=e=>{song.status=Number(e.target.value);e.target.className='s'+song.status;catalog()}
 $('review').querySelectorAll('input').forEach(el=>el.onchange=()=>{
  if(el.dataset.list){song[el.dataset.list]=el.checked;catalog()}
  else song.checks[el.dataset.check]=el.checked
 })
 $('rating').onclick=e=>{if(e.target.dataset.rate){song.rating=Number(e.target.dataset.rate);stars();catalog()}}
 stars()
}
function stars(){
 $('rating').querySelectorAll('button').forEach((b,i)=>{b.classList.toggle('lit',i<song.rating);b.setAttribute('aria-pressed',i+1===song.rating)})
}
function select(t){
 if(t!==song)elapsed=0
 song=t
 catalog();review();player()
}
function player(){
 $('player').innerHTML=`<div class="flex items-center gap-3">${cover(song)}${label(song)}</div>
 <div class="flex items-center gap-4"><button id="prev" aria-label="Anterior tema">${icon('SkipBack')}</button>
 <button id="play" aria-label="Reproducir simulación">${icon('Play')}</button>
 <button id="skip" aria-label="Siguiente tema">${icon('SkipForward')}</button></div>
 <span id="time"></span><input class="min-w-0 flex-1" aria-label="Posición de reproducción simulada" type="range" id="seek" max="${song.duration}"><span>${time(song.duration)}</span>`
 $('play').onclick=()=>{playing=!playing;syncPlayer()}
 $('seek').oninput=e=>{elapsed=Number(e.target.value);syncPlayer()}
 $('prev').onclick=()=>advance(-1)
 $('skip').onclick=()=>advance(1)
 syncPlayer()
}
function advance(direction){
 let queue=filtered()
 if(!queue.length)queue=tracks
 const index=queue.indexOf(song)
 elapsed=0
 select(queue[index<0?0:(index+direction+queue.length)%queue.length])
}
function syncPlayer(){
 $('time').textContent=time(elapsed)
 $('seek').value=elapsed
 $('play').innerHTML=icon(playing?'Pause':'Play')
 $('play').ariaLabel=playing?'Pausar':'Reproducir simulación'
}
setInterval(()=>{if(playing){if(++elapsed>=song.duration)advance(1);else syncPlayer()}},1000)
const tour=[
 ['Explora el catálogo','Estas seis canciones simulan una carpeta importada. Elige un tema para ver su ficha o busca por artista.','all','.catalog'],
 ['Revisa la mezcla','Puntúa la canción con las estrellas, marca lo que ya revisaste y deja una nota para la próxima sesión.','all','#review'],
 ['Prepara una playlist','Marca o desmarca «Sesión de estudio» en la ficha del tema. Verás cómo cambia la playlist.','studio','#review details'],
 ['Invita a tu cliente','Inicia la sesión LAN y pulsa «Pedir este tema» para simular una solicitud desde el celular de tu cliente.','lan','.catalog']
]
function guide(n){
 document.querySelector('.focus-step')?.classList.remove('focus-step')
 step=n
 $('demo').classList.toggle('guided',n>=0)
 $('demo').classList.toggle('list-step',n===2)
 $('guide').hidden=n<0
 if(n<0){changeView('all');$('demo').scrollIntoView();return}
 const [heading,text,key,target]=tour[n]
 $('step').textContent=(n+1)+' / '+tour.length+' · '+heading
 $('instruction').textContent=text
 $('back').disabled=!n
 $('next').textContent=n===tour.length-1?'Finalizar':'Siguiente'
 changeView(key)
 document.querySelector('#review details').open=n===2
 document.querySelector(target).classList.add('focus-step')
 $('demo').scrollIntoView()
 $('next').focus({preventScroll:true})
}
document.querySelectorAll('[data-tour]').forEach(b=>b.onclick=()=>guide(0))
$('next').onclick=()=>guide(step===tour.length-1?-1:step+1)
$('back').onclick=()=>guide(step-1)
$('exit').onclick=()=>guide(-1)
document.addEventListener('keydown',e=>{if(step>=0&&e.key==='Escape')guide(-1)})
select(song)
