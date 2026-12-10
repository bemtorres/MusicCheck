/**
 * Traducciones de la interfaz. La clave es el texto en español: si una clave
 * falta en un idioma, se muestra el español en lugar de un identificador
 * técnico. Los marcadores `{nombre}` se sustituyen en tiempo de ejecución.
 */
export const EN: Record<string, string> = {
  /* ------------------------------- Comunes -------------------------------- */
  Cerrar: 'Close',
  Cancelar: 'Cancel',
  Guardar: 'Save',
  Crear: 'Create',
  Eliminar: 'Delete',
  Añadir: 'Add',
  Buscar: 'Search',
  Limpiar: 'Clear',
  'Re-escanear': 'Rescan',
  'Seleccionar carpeta': 'Select folder',
  'Volver al catálogo': 'Back to catalog',
  'Volver al catálogo completo': 'Back to full catalog',
  'Nueva lista': 'New playlist',
  'Guardar cambios': 'Save changes',
  'Mostrar en el explorador': 'Show in folder',
  'Mostrar archivo en el explorador': 'Show file in folder',
  'Copiar ruta': 'Copy path',
  'No se pudo copiar al portapapeles': 'Could not copy to the clipboard',
  'No se pudo copiar la ruta': 'Could not copy the path',
  Ausente: 'Missing',
  'Archivo ausente': 'File missing',
  Nunca: 'Never',
  Tema: 'Track',
  Artista: 'Artist',
  Formato: 'Format',
  Puntaje: 'Rating',
  Estado: 'Status',
  Orden: 'Order',
  Letra: 'Lyrics',
  Canciones: 'Songs',
  Archivo: 'File',
  Duración: 'Duration',
  Actualizado: 'Updated',
  Idioma: 'Language',

  /* -------------------------------- TopBar -------------------------------- */
  'Escaneando…': 'Scanning…',
  'Buscando archivos de audio…': 'Looking for audio files…',
  'Cerrando escaneo…': 'Finishing scan…',
  'Analizando {processed}/{total}': 'Analyzing {processed}/{total}',
  'Sin carpeta seleccionada': 'No folder selected',
  '{count} pendientes': '{count} pending',
  Ajustes: 'Settings',
  'Ajustes del proyecto': 'Project settings',
  'Apariencia e idioma': 'Appearance and language',

  /* -------------------------------- Sidebar ------------------------------- */
  'Carpeta activa': 'Active folder',
  '{count} fuentes': '{count} sources',
  'Aún no hay biblioteca': 'No library yet',
  'Elige la carpeta raíz donde viven tus temas.':
    'Choose the root folder where your tracks live.',
  '{name} · {count} temas': '{name} · {count} tracks',
  'Buscando audio…': 'Looking for audio…',
  'Consolidando…': 'Consolidating…',
  'Escaneo finalizado': 'Scan finished',
  'Analizando metadatos…': 'Analyzing metadata…',
  'Preparando biblioteca': 'Preparing library',
  Listas: 'Playlists',
  'Catálogo completo': 'Full catalog',
  'Renombrar {name}': 'Rename {name}',
  'Renombrar lista': 'Rename playlist',
  'Eliminar {name}': 'Delete {name}',
  'Eliminar lista': 'Delete playlist',
  'Crea listas para ordenar tus temas. Añade canciones desde el inspector.':
    'Create playlists to sort your tracks. Add songs from the inspector.',
  'Lista activa': 'Active playlist',
  '{count} tema. Arrastra las filas o usa las flechas para definir qué va primero.':
    '{count} track. Drag rows or use the arrows to decide what plays first.',
  '{count} temas. Arrastra las filas o usa las flechas para definir qué va primero.':
    '{count} tracks. Drag rows or use the arrows to decide what plays first.',
  'Para añadir más temas, vuelve al catálogo, selecciona una canción y usa la sección «Listas» de la pestaña Evaluación.':
    'To add more tracks, go back to the catalog, select a song and use the “Playlists” section in the Review tab.',
  Filtros: 'Filters',
  Todas: 'All',
  Pendientes: 'Pending',
  Aprobadas: 'Approved',
  'Por mejorar': 'Needs work',
  Descartadas: 'Rejected',
  Artistas: 'Artists',
  'Todos los artistas': 'All artists',
  'Los artistas se detectan automáticamente desde los tags ID3 o desde la estructura de carpetas.':
    'Artists are detected automatically from ID3 tags or from the folder structure.',
  'Editar ficha de {name}': 'Edit {name}’s profile',
  'Editar ficha': 'Edit profile',
  '{count} archivo ausente': '{count} missing file',
  '{count} archivos ausentes': '{count} missing files',

  /* ------------------------------ SongBrowser ----------------------------- */
  'Buscar por título, letra o notas…': 'Search by title, lyrics or notes…',
  'Buscar canciones': 'Search songs',
  'Limpiar búsqueda': 'Clear search',
  'Quitar filtro de artista': 'Remove artist filter',
  '{count} tema': '{count} track',
  '{count} temas': '{count} tracks',
  'Arrastra para ordenar': 'Drag to reorder',
  'Archivos que ya no están en disco; sus notas se conservan':
    'Files no longer on disk; their notes are kept',
  'Abriendo catálogo local…': 'Opening local catalog…',
  'Tu estudio empieza aquí': 'Your studio starts here',
  'Selecciona la carpeta raíz del catálogo. MusicCheck detectará artistas, leerá duración, formato y bitrate, y conservará tus evaluaciones entre escaneos.':
    'Choose the catalog root folder. MusicCheck will detect artists, read duration, format and bitrate, and keep your reviews between scans.',
  Reordenar: 'Reorder',
  Reproducir: 'Play',
  'Arrastra para reordenar': 'Drag to reorder',
  'Reproducir {title}': 'Play {title}',
  'Subir {title}': 'Move {title} up',
  'Bajar {title}': 'Move {title} down',
  'Quitar {title} de la lista': 'Remove {title} from the playlist',
  Subir: 'Move up',
  Bajar: 'Move down',
  'Quitar de la lista': 'Remove from playlist',
  'Letra cargada': 'Lyrics available',
  'Sin letra': 'No lyrics',
  'Sin coincidencias en esta lista': 'No matches in this playlist',
  'Esta lista está vacía': 'This playlist is empty',
  'Sin coincidencias': 'No matches',
  'Esta carpeta no tiene audio todavía': 'This folder has no audio yet',
  'Prueba con otro término o limpia la búsqueda.': 'Try another term or clear the search.',
  'Selecciona un tema y añádelo a la lista desde el inspector.':
    'Select a track and add it to the playlist from the inspector.',
  'Prueba con otro término o limpia los filtros.':
    'Try another term or clear the filters.',
  'Añade archivos MP3, WAV, FLAC, M4A u OGG y vuelve a escanear.':
    'Add MP3, WAV, FLAC, M4A or OGG files and scan again.',
  'Limpiar filtros': 'Clear filters',

  /* -------------------------------- Player -------------------------------- */
  'No se pudo reproducir el archivo. Revisa que siga en disco.':
    'Could not play the file. Check that it is still on disk.',
  'Portada de {title}': 'Cover of {title}',
  'Sin pista seleccionada': 'No track selected',
  'Selecciona un tema y pulsa reproducir': 'Select a track and press play',
  'Tema anterior': 'Previous track',
  'Tema siguiente': 'Next track',
  'Anterior (Ctrl+←)': 'Previous (Ctrl+←)',
  'Siguiente (Ctrl+→)': 'Next (Ctrl+→)',
  Pausar: 'Pause',
  'Pausar (Espacio)': 'Pause (Space)',
  'Reproducir (Espacio)': 'Play (Space)',
  Silenciar: 'Mute',
  'Activar sonido': 'Unmute',
  Volumen: 'Volume',
  'Progreso de la pista': 'Track progress',
  Ecualizador: 'Equalizer',
  'Ecualizador de 10 bandas': '10-band Equalizer',
  Activar: 'Enable',
  Preset: 'Preset',
  Plano: 'Flat',
  'Refuerzo de graves': 'Bass Boost',
  'Refuerzo de agudos': 'Treble Boost',
  Rock: 'Rock',
  Electrónica: 'Electronic',
  Clásica: 'Classical',
  Pop: 'Pop',
  Personalizado: 'Custom',
  'Ajusta la respuesta en frecuencia. Los cambios se aplican en tiempo real y se guardan automáticamente.':
    'Adjust frequency response. Changes apply in real-time and are saved automatically.',
  'Visualizador de ritmo': 'Rhythm visualizer',
  'Activar visualizador de ritmo': 'Enable rhythm visualizer',
  'Desactivar visualizador de ritmo': 'Disable rhythm visualizer',
  'Muestra l?neas del ritmo de la canci?n mientras se reproduce.': 'Shows rhythm lines from the song while it plays.',

  /* ---------------------------- Menú contextual --------------------------- */
  'Acciones para {title}': 'Actions for {title}',
  'Copiar título': 'Copy title',
  'Copiar artista': 'Copy artist',
  'Copiar ruta del archivo': 'Copy file path',
  'Título copiado': 'Title copied',
  'Artista copiado': 'Artist copied',
  'Ruta copiada': 'Path copied',
  'Añadir a lista': 'Add to playlist',
  'No hay listas todavía. Crea una desde el inspector.':
    'No playlists yet. Create one from the inspector.',
  'Cargando listas…': 'Loading playlists…',
  'En la lista': 'In playlist',
  'Quitado de “{name}”': 'Removed from “{name}”',
  'Añadido a “{name}”': 'Added to “{name}”',
  'la lista': 'the playlist',

  /* ------------------------------- Inspector ------------------------------ */
  Evaluación: 'Review',
  Inspector: 'Inspector',
  'Nada seleccionado': 'Nothing selected',
  'Elige un tema de la lista para evaluar su estado, escribir la letra o editar la ficha del artista.':
    'Choose a track from the list to review its status, write the lyrics or edit the artist profile.',
  'Espacio · reproducir': 'Space · play',

  /* ----------------------------- EvaluationTab ---------------------------- */
  Validación: 'Validation',
  'Estado del tema': 'Track status',
  '{score} de 5 estrellas': '{score} of 5 stars',
  'Sin puntuar': 'Not rated',
  'Checklist rápido': 'Quick checklist',
  'Notas del productor': 'Producer notes',
  'Líneas: {lines} · Palabras: {words}': 'Lines: {lines} · Words: {words}',
  '{count} car.': '{count} chars.',
  'Observaciones técnicas: afinación, comping, ruido, dinámica, referencias de mezcla…':
    'Technical notes: tuning, comping, noise, dynamics, mix references…',

  /* ------------------------------ PlaylistPicker -------------------------- */
  'En {count}': 'In {count}',
  'Sin asignar': 'Unassigned',
  'Crea una lista para ordenar los temas del EP o de la sesión.':
    'Create a playlist to organize the tracks of the EP or session.',
  'Añadir a la lista': 'Add to playlist',
  'Nombre de la lista': 'Playlist name',
  'Cancelar nueva lista': 'Cancel new playlist',

  /* -------------------------------- LyricsTab ----------------------------- */
  'Pega o corrige la letra. Se guarda automáticamente y se conserva aunque el archivo se mueva o desaparezca del disco.':
    'Paste or correct the lyrics. They are saved automatically and kept even if the file moves or disappears from disk.',
  '[Verso 1]\nEscribe aquí la letra…\n\n[Estribillo]\n…':
    '[Verse 1]\nWrite the lyrics here…\n\n[Chorus]\n…',
  'Letra de la canción': 'Song lyrics',
  'autoguardado activo': 'autosave on',

  /* -------------------------------- ArtistTab ----------------------------- */
  'Ficha del artista': 'Artist profile',
  Catálogo: 'Catalog',
  'En el estudio desde': 'In the studio since',
  'La ficha aún no está cargada en esta vista. Los cambios se aplicarán al artista asociado al tema; vuelve a escanear si el problema continúa.':
    'The profile is not loaded in this view yet. Changes will be applied to the artist linked to the track; scan again if the problem persists.',
  'Estos datos son compartidos por todas las canciones del artista dentro de la carpeta activa.':
    'These details are shared by all the artist’s songs inside the active folder.',

  /* ------------------------------ ArtistFields ---------------------------- */
  'Nombre artístico': 'Stage name',
  'Ej. Luna Valle': 'e.g. Luna Valle',
  'Rango vocal': 'Vocal range',
  'Ej. Mezzo-soprano': 'e.g. Mezzo-soprano',
  'R&B, pop, trap…': 'R&B, pop, trap…',
  'WhatsApp, email, Instagram…': 'WhatsApp, email, Instagram…',
  Género: 'Genre',
  Contacto: 'Contact',
  'Notas de sesión': 'Session notes',
  'Preferencias de grabación, tonalidad, referencias, disponibilidad…':
    'Recording preferences, key, references, availability…',

  /* ------------------------------ ArtistDialog ---------------------------- */
  'El nombre del artista no puede estar vacío': 'The artist name cannot be empty',
  'Ficha de {name} actualizada': '{name}’s profile updated',
  '{count} tema asociado en esta carpeta.': '{count} track linked in this folder.',
  '{count} temas asociados en esta carpeta.': '{count} tracks linked in this folder.',

  /* ----------------------------- PlaylistDialog --------------------------- */
  'Lista “{name}” creada': 'Playlist “{name}” created',
  'Lista renombrada': 'Playlist renamed',
  'Lista “{name}” eliminada': 'Playlist “{name}” deleted',
  'Listas propias': 'Playlists',
  '¿Eliminar {name}?': 'Delete {name}?',
  'Los temas seguirán en el catálogo; solo se borra esta lista y su orden.':
    'The tracks will stay in the catalog; only this playlist and its order are deleted.',
  'Ej. Singles 2026, Orden del EP, Sesión del viernes…':
    'e.g. Singles 2026, EP order, Friday session…',
  'Crear lista': 'Create playlist',

  /* ------------------------------ SaveIndicator --------------------------- */
  'No se pudo guardar': 'Could not save',
  Reintentar: 'Retry',
  'Guardando…': 'Saving…',
  'Cambios sin guardar': 'Unsaved changes',
  Guardado: 'Saved',
  'Autoguardado activo': 'Autosave on',

  /* ------------------------------ Notificaciones -------------------------- */
  'Cerrar notificación': 'Dismiss notification',
  'No se pudo abrir la biblioteca: {error}': 'Could not open the library: {error}',
  'No se pudo cargar el catálogo: {error}': 'Could not load the catalog: {error}',
  'No se pudieron cargar las estadísticas: {error}': 'Could not load statistics: {error}',
  'No se pudieron cargar las listas: {error}': 'Could not load playlists: {error}',
  'No se pudo abrir la lista: {error}': 'Could not open the playlist: {error}',
  'No se pudo guardar el orden: {error}': 'Could not save the order: {error}',
  'No se pudo escanear la carpeta: {error}': 'Could not scan the folder: {error}',
  'No se pudo abrir la carpeta: {error}': 'Could not open the folder: {error}',
  'No se pudo cambiar de carpeta: {error}': 'Could not switch folders: {error}',
  'Escaneo cancelado. No se marcaron archivos como ausentes.':
    'Scan cancelled. No files were marked as missing.',
  'Escaneo completo · {summary}': 'Scan complete · {summary}',
  'Nuevos: {count}': 'New: {count}',
  'Actualizados: {count}': 'Updated: {count}',
  'Ausentes: {count}': 'Missing: {count}',
  'Con errores: {count}': 'With errors: {count}',

  /* -------------------------------- Estados ------------------------------- */
  Pendiente: 'Pending',
  Aprobada: 'Approved',
  Descartada: 'Rejected',
  'Sin revisar todavía': 'Not reviewed yet',
  'Lista para el máster': 'Ready for mastering',
  'Requiere otra pasada': 'Needs another pass',
  'Fuera del catálogo': 'Out of the catalog',
  Revisar: 'Review',
  Voz: 'Vocals',
  'Letra completa y revisada': 'Complete, reviewed lyrics',
  'Interpretación y afinación': 'Performance and pitch',
  Instrumental: 'Instrumental',
  'Beat / arreglo aprobado': 'Beat / arrangement approved',
  Mezcla: 'Mix',
  'Balance y edición final': 'Balance and final editing',
  Máster: 'Master',
  'Loudness y export listo': 'Loudness and export ready',
  Barítono: 'Baritone',
  Bajo: 'Bass',
  Contratenor: 'Countertenor',
  'Rango amplio': 'Wide range',

  /* -------------------------------- Estrellas ----------------------------- */
  '{value} de 5 estrellas': '{value} of 5 stars',
  'Puntuar {rating} de 5': 'Rate {rating} of 5',
  'Quitar puntaje': 'Clear rating',
  'Puntuar {rating}/5': 'Rate {rating}/5',

  /* -------------------------------- Apariencia ---------------------------- */
  Estudio: 'Studio',
  'Oscuro clásico, cian y grafito': 'Classic dark, cyan and graphite',
  Claro: 'Light',
  'Luz de día para salas iluminadas': 'Daylight for bright rooms',
  Neón: 'Neon',
  'Cian y magenta sobre negro': 'Cyan and magenta on black',
  Aurora: 'Aurora',
  'Verde jade y violeta frío': 'Jade green and cool violet',
  Atardecer: 'Sunset',
  'Ámbar cálido y rosa intenso': 'Warm amber and vivid pink',
  'Efectos neón': 'Neon effects',
  Suave: 'Soft',
  'Sin animación': 'No animation',
  Respiración: 'Breathing',
  'Glow que late': 'Pulsing glow',
  Arcoíris: 'Rainbow',
  'Borde neón animado': 'Animated neon border',
  'La apariencia se guarda en este equipo. Con «Arcoíris» los paneles y diálogos obtienen un borde de neón animado y un resplandor que respira.':
    'Appearance is saved on this device. With “Rainbow”, panels and dialogs get an animated neon border and a breathing glow.',
  'La interfaz cambia al instante y se recuerda en este equipo.':
    'The interface changes instantly and is remembered on this device.',
  'Acerca de': 'About',
  Versión: 'Version',
  Sistema: 'System',
  'Los datos y las carátulas se guardan en este equipo; el audio nunca sale del disco.':
    'Data and covers are stored on this device; audio never leaves the disk.',
  /* ------------------------------ LAN session ------------------------------ */
  'Sesión en red': 'LAN session',
  'Escanea para unirte': 'Scan to join',
  'Clientes conectados': 'Connected clients',
  'Canciones en cola': 'Tracks in queue',
  'Código de acceso': 'Access code',
  'URL de la sesión': 'Session URL',
  'Iniciar sesión': 'Start session',
  'Detener sesión': 'Stop session',
  'Modo de la sesión': 'Session mode',
  'En vivo': 'Live',
  Solicitudes: 'Requests',
  'Los invitados controlan play, pausa y saltos': 'Guests control play, pause and skips',
  'Los invitados piden y votan; vos aprobás': 'Guests request and vote; you approve',
  'Pedidos de la sala': 'Room requests',
  'Todavía no hay pedidos. Los invitados pueden pedir temas desde su celular.':
    'No requests yet. Guests can request tracks from their phone.',
  'Todavía no hay pedidos. Tocá un tema de la lista para pedirlo.':
    'No requests yet. Tap a track in the list to request it.',
  'pedido por {name}': 'requested by {name}',
  'voto(s)': 'vote(s)',
  'Reproducir ahora': 'Play now',
  Rechazar: 'Reject',
  'Modo solicitudes activado: los invitados pueden pedir temas':
    'Requests mode on: guests can request tracks',
  'Modo en vivo activado: los invitados pueden controlar la reproducción':
    'Live mode on: guests can control playback',
  'No se pudo cambiar el modo: {error}': 'Could not change mode: {error}',
  'No se pudo resolver el pedido: {error}': 'Could not resolve the request: {error}',
  'Tocá para reproducir': 'Tap to play',
}

export const PT: Record<string, string> = {
  /* ------------------------------- Comunes -------------------------------- */
  Cerrar: 'Fechar',
  Cancelar: 'Cancelar',
  Guardar: 'Salvar',
  Crear: 'Criar',
  Eliminar: 'Excluir',
  Añadir: 'Adicionar',
  Buscar: 'Buscar',
  Limpiar: 'Limpar',
  'Re-escanear': 'Reexaminar',
  'Seleccionar carpeta': 'Selecionar pasta',
  'Volver al catálogo': 'Voltar ao catálogo',
  'Volver al catálogo completo': 'Voltar ao catálogo completo',
  'Nueva lista': 'Nova lista',
  'Guardar cambios': 'Salvar alterações',
  'Mostrar en el explorador': 'Mostrar na pasta',
  'Mostrar archivo en el explorador': 'Mostrar arquivo na pasta',
  'Copiar ruta': 'Copiar caminho',
  'No se pudo copiar al portapapeles': 'Não foi possível copiar para a área de transferência',
  'No se pudo copiar la ruta': 'Não foi possível copiar o caminho',
  Ausente: 'Ausente',
  'Archivo ausente': 'Arquivo ausente',
  Nunca: 'Nunca',
  Tema: 'Faixa',
  Artista: 'Artista',
  Formato: 'Formato',
  Puntaje: 'Nota',
  Estado: 'Status',
  Orden: 'Ordem',
  Letra: 'Letra',
  Canciones: 'Músicas',
  Archivo: 'Arquivo',
  Duración: 'Duração',
  Actualizado: 'Atualizado',
  Idioma: 'Idioma',

  /* -------------------------------- TopBar -------------------------------- */
  'Escaneando…': 'Verificando…',
  'Buscando archivos de audio…': 'Procurando arquivos de áudio…',
  'Cerrando escaneo…': 'Finalizando varredura…',
  'Analizando {processed}/{total}': 'Analisando {processed}/{total}',
  'Sin carpeta seleccionada': 'Nenhuma pasta selecionada',
  '{count} pendientes': '{count} pendentes',
  Ajustes: 'Configurações',
  'Ajustes del proyecto': 'Configurações do projeto',
  'Apariencia e idioma': 'Aparência e idioma',

  /* -------------------------------- Sidebar ------------------------------- */
  'Carpeta activa': 'Pasta ativa',
  '{count} fuentes': '{count} fontes',
  'Aún no hay biblioteca': 'Ainda não há biblioteca',
  'Elige la carpeta raíz donde viven tus temas.':
    'Escolha a pasta raiz onde ficam suas faixas.',
  '{name} · {count} temas': '{name} · {count} faixas',
  'Buscando audio…': 'Procurando áudio…',
  'Consolidando…': 'Consolidando…',
  'Escaneo finalizado': 'Varredura concluída',
  'Analizando metadatos…': 'Analisando metadados…',
  'Preparando biblioteca': 'Preparando biblioteca',
  Listas: 'Listas',
  'Catálogo completo': 'Catálogo completo',
  'Renombrar {name}': 'Renomear {name}',
  'Renombrar lista': 'Renomear lista',
  'Eliminar {name}': 'Excluir {name}',
  'Eliminar lista': 'Excluir lista',
  'Crea listas para ordenar tus temas. Añade canciones desde el inspector.':
    'Crie listas para organizar suas faixas. Adicione músicas pelo inspetor.',
  'Lista activa': 'Lista ativa',
  '{count} tema. Arrastra las filas o usa las flechas para definir qué va primero.':
    '{count} faixa. Arraste as linhas ou use as setas para definir o que vem primeiro.',
  '{count} temas. Arrastra las filas o usa las flechas para definir qué va primero.':
    '{count} faixas. Arraste as linhas ou use as setas para definir o que vem primeiro.',
  'Para añadir más temas, vuelve al catálogo, selecciona una canción y usa la sección «Listas» de la pestaña Evaluación.':
    'Para adicionar mais faixas, volte ao catálogo, selecione uma música e use a seção «Listas» na aba Avaliação.',
  Filtros: 'Filtros',
  Todas: 'Todas',
  Pendientes: 'Pendentes',
  Aprobadas: 'Aprovadas',
  'Por mejorar': 'A melhorar',
  Descartadas: 'Descartadas',
  Artistas: 'Artistas',
  'Todos los artistas': 'Todos os artistas',
  'Los artistas se detectan automáticamente desde los tags ID3 o desde la estructura de carpetas.':
    'Os artistas são detectados automaticamente pelas tags ID3 ou pela estrutura de pastas.',
  'Editar ficha de {name}': 'Editar ficha de {name}',
  'Editar ficha': 'Editar ficha',
  '{count} archivo ausente': '{count} arquivo ausente',
  '{count} archivos ausentes': '{count} arquivos ausentes',

  /* ------------------------------ SongBrowser ----------------------------- */
  'Buscar por título, letra o notas…': 'Buscar por título, letra ou notas…',
  'Buscar canciones': 'Buscar músicas',
  'Limpiar búsqueda': 'Limpar busca',
  'Quitar filtro de artista': 'Remover filtro de artista',
  '{count} tema': '{count} faixa',
  '{count} temas': '{count} faixas',
  'Arrastra para ordenar': 'Arraste para ordenar',
  'Archivos que ya no están en disco; sus notas se conservan':
    'Arquivos que não estão mais no disco; suas notas são mantidas',
  'Abriendo catálogo local…': 'Abrindo catálogo local…',
  'Tu estudio empieza aquí': 'Seu estúdio começa aqui',
  'Selecciona la carpeta raíz del catálogo. MusicCheck detectará artistas, leerá duración, formato y bitrate, y conservará tus evaluaciones entre escaneos.':
    'Selecione a pasta raiz do catálogo. O MusicCheck detectará artistas, lerá duração, formato e bitrate, e manterá suas avaliações entre varreduras.',
  Reordenar: 'Reordenar',
  Reproducir: 'Reproduzir',
  'Arrastra para reordenar': 'Arraste para reordenar',
  'Reproducir {title}': 'Reproduzir {title}',
  'Subir {title}': 'Mover {title} para cima',
  'Bajar {title}': 'Mover {title} para baixo',
  'Quitar {title} de la lista': 'Remover {title} da lista',
  Subir: 'Mover para cima',
  Bajar: 'Mover para baixo',
  'Quitar de la lista': 'Remover da lista',
  'Letra cargada': 'Letra carregada',
  'Sin letra': 'Sem letra',
  'Sin coincidencias en esta lista': 'Nenhuma correspondência nesta lista',
  'Esta lista está vacía': 'Esta lista está vazia',
  'Sin coincidencias': 'Nenhuma correspondência',
  'Esta carpeta no tiene audio todavía': 'Esta pasta ainda não tem áudio',
  'Prueba con otro término o limpia la búsqueda.': 'Tente outro termo ou limpe a busca.',
  'Selecciona un tema y añádelo a la lista desde el inspector.':
    'Selecione uma faixa e adicione-a à lista pelo inspetor.',
  'Prueba con otro término o limpia los filtros.': 'Tente outro termo ou limpe os filtros.',
  'Añade archivos MP3, WAV, FLAC, M4A u OGG y vuelve a escanear.':
    'Adicione arquivos MP3, WAV, FLAC, M4A ou OGG e verifique novamente.',
  'Limpiar filtros': 'Limpar filtros',

  /* -------------------------------- Player -------------------------------- */
  'No se pudo reproducir el archivo. Revisa que siga en disco.':
    'Não foi possível reproduzir o arquivo. Verifique se ele ainda está no disco.',
  'Portada de {title}': 'Capa de {title}',
  'Sin pista seleccionada': 'Nenhuma faixa selecionada',
  'Selecciona un tema y pulsa reproducir': 'Selecione uma faixa e pressione reproduzir',
  'Tema anterior': 'Faixa anterior',
  'Tema siguiente': 'Próxima faixa',
  'Anterior (Ctrl+←)': 'Anterior (Ctrl+←)',
  'Siguiente (Ctrl+→)': 'Próxima (Ctrl+→)',
  Pausar: 'Pausar',
  'Pausar (Espacio)': 'Pausar (Espaço)',
  'Reproducir (Espacio)': 'Reproduzir (Espaço)',
  Silenciar: 'Silenciar',
  'Activar sonido': 'Ativar som',
  Volumen: 'Volume',
  'Progreso de la pista': 'Progresso da faixa',
  Ecualizador: 'Equalizador',
  'Ecualizador de 10 bandas': 'Equalizador de 10 bandas',
  Activar: 'Ativar',
  Preset: 'Preset',
  Plano: 'Plano',
  'Refuerzo de graves': 'Reforço de graves',
  'Refuerzo de agudos': 'Reforço de agudos',
  Voz: 'Voz',
  Rock: 'Rock',
  Electrónica: 'Eletrônica',
  Clásica: 'Clássica',
  Pop: 'Pop',
  Personalizado: 'Personalizado',
  'Ajusta la respuesta en frecuencia. Los cambios se aplican en tiempo real y se guardan automáticamente.':
    'Ajuste a resposta de frequência. As alterações são aplicadas em tempo real e salvas automaticamente.',
  'Visualizador de ritmo': 'Visualizador de ritmo',
  'Activar visualizador de ritmo': 'Ativar visualizador de ritmo',
  'Desactivar visualizador de ritmo': 'Desativar visualizador de ritmo',
  'Muestra l?neas del ritmo de la canci?n mientras se reproduce.': 'Mostra linhas do ritmo da m?sica enquanto ela toca.',

  /* ---------------------------- Menú contextual --------------------------- */
  'Acciones para {title}': 'Ações para {title}',
  'Copiar título': 'Copiar título',
  'Copiar artista': 'Copiar artista',
  'Copiar ruta del archivo': 'Copiar caminho do arquivo',
  'Título copiado': 'Título copiado',
  'Artista copiado': 'Artista copiado',
  'Ruta copiada': 'Caminho copiado',
  'Añadir a lista': 'Adicionar à lista',
  'No hay listas todavía. Crea una desde el inspector.':
    'Ainda não há listas. Crie uma pelo inspetor.',
  'Cargando listas…': 'Carregando listas…',
  'En la lista': 'Na lista',
  'Quitado de “{name}”': 'Removido de “{name}”',
  'Añadido a “{name}”': 'Adicionado a “{name}”',
  'la lista': 'a lista',

  /* ------------------------------- Inspector ------------------------------ */
  Evaluación: 'Avaliação',
  Inspector: 'Inspetor',
  'Nada seleccionado': 'Nada selecionado',
  'Elige un tema de la lista para evaluar su estado, escribir la letra o editar la ficha del artista.':
    'Escolha uma faixa da lista para avaliar seu status, escrever a letra ou editar a ficha do artista.',
  'Espacio · reproducir': 'Espaço · reproduzir',

  /* ----------------------------- EvaluationTab ---------------------------- */
  Validación: 'Validação',
  'Estado del tema': 'Status da faixa',
  '{score} de 5 estrellas': '{score} de 5 estrelas',
  'Sin puntuar': 'Sem nota',
  'Checklist rápido': 'Checklist rápido',
  'Notas del productor': 'Notas do produtor',
  'Líneas: {lines} · Palabras: {words}': 'Linhas: {lines} · Palavras: {words}',
  '{count} car.': '{count} car.',
  'Observaciones técnicas: afinación, comping, ruido, dinámica, referencias de mezcla…':
    'Observações técnicas: afinação, comping, ruído, dinâmica, referências de mixagem…',

  /* ------------------------------ PlaylistPicker -------------------------- */
  'En {count}': 'Em {count}',
  'Sin asignar': 'Sem lista',
  'Crea una lista para ordenar los temas del EP o de la sesión.':
    'Crie uma lista para organizar as faixas do EP ou da sessão.',
  'Añadir a la lista': 'Adicionar à lista',
  'Nombre de la lista': 'Nome da lista',
  'Cancelar nueva lista': 'Cancelar nova lista',

  /* -------------------------------- LyricsTab ----------------------------- */
  'Pega o corrige la letra. Se guarda automáticamente y se conserva aunque el archivo se mueva o desaparezca del disco.':
    'Cole ou corrija a letra. Ela é salva automaticamente e mantida mesmo que o arquivo se mova ou desapareça do disco.',
  '[Verso 1]\nEscribe aquí la letra…\n\n[Estribillo]\n…':
    '[Verso 1]\nEscreva a letra aqui…\n\n[Refrão]\n…',
  'Letra de la canción': 'Letra da música',
  'autoguardado activo': 'salvamento automático ativo',

  /* -------------------------------- ArtistTab ----------------------------- */
  'Ficha del artista': 'Ficha do artista',
  Catálogo: 'Catálogo',
  'En el estudio desde': 'No estúdio desde',
  'La ficha aún no está cargada en esta vista. Los cambios se aplicarán al artista asociado al tema; vuelve a escanear si el problema continúa.':
    'A ficha ainda não está carregada nesta visualização. As alterações serão aplicadas ao artista associado à faixa; verifique novamente se o problema continuar.',
  'Estos datos son compartidos por todas las canciones del artista dentro de la carpeta activa.':
    'Estes dados são compartilhados por todas as músicas do artista dentro da pasta ativa.',

  /* ------------------------------ ArtistFields ---------------------------- */
  'Nombre artístico': 'Nome artístico',
  'Ej. Luna Valle': 'Ex. Luna Valle',
  'Rango vocal': 'Extensão vocal',
  'Ej. Mezzo-soprano': 'Ex. Mezzo-soprano',
  'R&B, pop, trap…': 'R&B, pop, trap…',
  'WhatsApp, email, Instagram…': 'WhatsApp, email, Instagram…',
  Género: 'Gênero',
  Contacto: 'Contato',
  'Notas de sesión': 'Notas da sessão',
  'Preferencias de grabación, tonalidad, referencias, disponibilidad…':
    'Preferências de gravação, tonalidade, referências, disponibilidade…',

  /* ------------------------------ ArtistDialog ---------------------------- */
  'El nombre del artista no puede estar vacío': 'O nome do artista não pode estar vazio',
  'Ficha de {name} actualizada': 'Ficha de {name} atualizada',
  '{count} tema asociado en esta carpeta.': '{count} faixa associada nesta pasta.',
  '{count} temas asociados en esta carpeta.': '{count} faixas associadas nesta pasta.',

  /* ----------------------------- PlaylistDialog --------------------------- */
  'Lista “{name}” creada': 'Lista “{name}” criada',
  'Lista renombrada': 'Lista renomeada',
  'Lista “{name}” eliminada': 'Lista “{name}” excluída',
  'Listas propias': 'Listas próprias',
  '¿Eliminar {name}?': 'Excluir {name}?',
  'Los temas seguirán en el catálogo; solo se borra esta lista y su orden.':
    'As faixas continuarão no catálogo; apenas esta lista e sua ordem serão apagadas.',
  'Ej. Singles 2026, Orden del EP, Sesión del viernes…':
    'Ex. Singles 2026, Ordem do EP, Sessão de sexta…',
  'Crear lista': 'Criar lista',

  /* ------------------------------ SaveIndicator --------------------------- */
  'No se pudo guardar': 'Não foi possível salvar',
  Reintentar: 'Tentar novamente',
  'Guardando…': 'Salvando…',
  'Cambios sin guardar': 'Alterações não salvas',
  Guardado: 'Salvo',
  'Autoguardado activo': 'Salvamento automático ativo',

  /* ------------------------------ Notificaciones -------------------------- */
  'Cerrar notificación': 'Fechar notificação',
  'No se pudo abrir la biblioteca: {error}': 'Não foi possível abrir a biblioteca: {error}',
  'No se pudo cargar el catálogo: {error}': 'Não foi possível carregar o catálogo: {error}',
  'No se pudieron cargar las estadísticas: {error}':
    'Não foi possível carregar as estatísticas: {error}',
  'No se pudieron cargar las listas: {error}': 'Não foi possível carregar as listas: {error}',
  'No se pudo abrir la lista: {error}': 'Não foi possível abrir a lista: {error}',
  'No se pudo guardar el orden: {error}': 'Não foi possível salvar a ordem: {error}',
  'No se pudo escanear la carpeta: {error}': 'Não foi possível verificar a pasta: {error}',
  'No se pudo abrir la carpeta: {error}': 'Não foi possível abrir a pasta: {error}',
  'No se pudo cambiar de carpeta: {error}': 'Não foi possível trocar de pasta: {error}',
  'Escaneo cancelado. No se marcaron archivos como ausentes.':
    'Varredura cancelada. Nenhum arquivo foi marcado como ausente.',
  'Escaneo completo · {summary}': 'Varredura concluída · {summary}',
  'Nuevos: {count}': 'Novos: {count}',
  'Actualizados: {count}': 'Atualizados: {count}',
  'Ausentes: {count}': 'Ausentes: {count}',
  'Con errores: {count}': 'Com erros: {count}',

  /* -------------------------------- Estados ------------------------------- */
  Pendiente: 'Pendente',
  Aprobada: 'Aprovada',
  Descartada: 'Descartada',
  'Sin revisar todavía': 'Ainda não revisado',
  'Lista para el máster': 'Pronta para masterização',
  'Requiere otra pasada': 'Precisa de outra passagem',
  'Fuera del catálogo': 'Fora do catálogo',
  Revisar: 'Revisar',
  'Letra completa y revisada': 'Letra completa e revisada',
  'Interpretación y afinación': 'Interpretação e afinação',
  Instrumental: 'Instrumental',
  'Beat / arreglo aprobado': 'Beat / arranjo aprovado',
  Mezcla: 'Mixagem',
  'Balance y edición final': 'Balanço e edição final',
  Máster: 'Master',
  'Loudness y export listo': 'Loudness e exportação prontos',
  Barítono: 'Barítono',
  Bajo: 'Baixo',
  Contratenor: 'Contratenor',
  'Rango amplio': 'Extensão ampla',

  /* -------------------------------- Estrellas ----------------------------- */
  '{value} de 5 estrellas': '{value} de 5 estrelas',
  'Puntuar {rating} de 5': 'Avaliar {rating} de 5',
  'Quitar puntaje': 'Remover nota',
  'Puntuar {rating}/5': 'Avaliar {rating}/5',

  /* -------------------------------- Apariencia ---------------------------- */
  Estudio: 'Estúdio',
  'Oscuro clásico, cian y grafito': 'Escuro clássico, ciano e grafite',
  Claro: 'Claro',
  'Luz de día para salas iluminadas': 'Luz do dia para salas iluminadas',
  Neón: 'Neon',
  'Cian y magenta sobre negro': 'Ciano e magenta sobre preto',
  Aurora: 'Aurora',
  'Verde jade y violeta frío': 'Verde jade e violeta frio',
  Atardecer: 'Pôr do sol',
  'Ámbar cálido y rosa intenso': 'Âmbar quente e rosa intenso',
  'Efectos neón': 'Efeitos neon',
  Suave: 'Suave',
  'Sin animación': 'Sem animação',
  Respiración: 'Respiração',
  'Glow que late': 'Brilho pulsante',
  Arcoíris: 'Arco-íris',
  'Borde neón animado': 'Borda neon animada',
  'La apariencia se guarda en este equipo. Con «Arcoíris» los paneles y diálogos obtienen un borde de neón animado y un resplandor que respira.':
    'A aparência é salva neste dispositivo. Com «Arco-íris», painéis e diálogos ganham uma borda neon animada e um brilho pulsante.',
  'La interfaz cambia al instante y se recuerda en este equipo.':
    'A interface muda na hora e é lembrada neste dispositivo.',
  'Acerca de': 'Sobre',
  Versión: 'Versão',
  Sistema: 'Sistema',
  'Los datos y las carátulas se guardan en este equipo; el audio nunca sale del disco.':
    'Os dados e as capas são salvos neste dispositivo; o áudio nunca sai do disco.',
  /* ------------------------------ LAN session ------------------------------ */
  'Sesión en red': 'Sessão na rede',
  'Escanea para unirte': 'Escaneie para entrar',
  'Clientes conectados': 'Clientes conectados',
  'Canciones en cola': 'Faixas na fila',
  'Código de acceso': 'Código de acesso',
  'URL de la sesión': 'URL da sessão',
  'Iniciar sesión': 'Iniciar sessão',
  'Detener sesión': 'Encerrar sessão',
  'Modo de la sesión': 'Modo da sessão',
  'En vivo': 'Ao vivo',
  Solicitudes: 'Solicitações',
  'Los invitados controlan play, pausa y saltos': 'Os convidados controlam play, pausa e saltos',
  'Los invitados piden y votan; vos aprobás': 'Os convidados pedem e votam; você aprova',
  'Pedidos de la sala': 'Pedidos da sala',
  'Todavía no hay pedidos. Los invitados pueden pedir temas desde su celular.':
    'Ainda não há pedidos. Os convidados podem pedir faixas pelo celular.',
  'Todavía no hay pedidos. Tocá un tema de la lista para pedirlo.':
    'Ainda não há pedidos. Toque uma faixa da lista para pedir.',
  'pedido por {name}': 'pedido por {name}',
  'voto(s)': 'voto(s)',
  'Reproducir ahora': 'Reproduzir agora',
  Rechazar: 'Rejeitar',
  'Modo solicitudes activado: los invitados pueden pedir temas':
    'Modo solicitações ativado: os convidados podem pedir faixas',
  'Modo en vivo activado: los invitados pueden controlar la reproducción':
    'Modo ao vivo ativado: os convidados podem controlar a reprodução',
  'No se pudo cambiar el modo: {error}': 'Não foi possível mudar o modo: {error}',
  'No se pudo resolver el pedido: {error}': 'Não foi possível resolver o pedido: {error}',
  'Tocá para reproducir': 'Toque para reproduzir',
}
