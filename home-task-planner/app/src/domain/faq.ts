/**
 * «Pregúntale a Hogarín» (espec. HU14.11): preguntas frecuentes con respuestas cortas y, si
 * hace falta, un botón a la pantalla. Se buscan por palabras clave, sin conexión.
 */
import { fold } from './quickAdd';

export type Faq = {
  id: string;
  q: string;
  a: string;
  /** Palabras que la encuentran (sin tildes). */
  keys: string[];
  action?: { label: string; route: string };
};

export const FAQ: Faq[] = [
  {
    id: 'tanda',
    q: '¿Qué hago si solo tengo un rato?',
    a: 'Toca el reloj de arena de Hoy (o «15′» en el widget) y elige 10, 15, 30 o 45 minutos: armo una tanda con lo más urgente que cabe, la ajustas tocando las tareas y «Empezar» la recorre con el temporizador.',
    keys: ['rato', 'minutos', 'tiempo', 'tanda', 'tengo', 'rapido', 'poco'],
    action: { label: 'Tengo 15 minutos', route: '/tanda' },
  },
  {
    id: 'visitas',
    q: '¿Cómo preparo la casa para unas visitas?',
    a: 'En Casa, toca «Visitas» en «Herramientas de la casa»: elige el día y si solo las zonas comunes o toda la casa. Reparto lo que toca en los días anteriores (lo largo antes, lo rápido el mismo día) y «Fijar en el calendario» lo deja en su día. Se puede deshacer.',
    keys: ['visita', 'visitas', 'invitados', 'cena', 'preparar', 'fiesta', 'suegros'],
    action: { label: 'Visitas en casa', route: '/visitas' },
  },
  {
    id: 'guias',
    q: '¿Cómo se hace una tarea que nunca he hecho?',
    a: 'En la ficha de la tarea, «¿Cómo se hace?» abre una guía corta: qué necesitas, los pasos, un truco y avisos de seguridad. Todas las guías están también en Casa › «Cómo se hace», aunque la tarea no esté en tu hogar, y desde cada una puedes buscar un vídeo.',
    keys: ['como', 'guia', 'guias', 'nunca', 'aprender', 'tutorial', 'video', 'pasos', 'hacer'],
    action: { label: 'Cómo se hace', route: '/guias' },
  },
  {
    id: 'nota',
    q: '¿Puedo apuntar cómo se hace una tarea?',
    a: 'Sí: en la ficha de la tarea, «Nota». Escribe el producto, dónde está o cualquier truco (hasta 300 caracteres). Sale en la ficha y en el temporizador, y la ve todo el hogar.',
    keys: ['nota', 'apuntar', 'producto', 'como', 'instrucciones', 'truco', 'donde'],
  },
  {
    id: 'anadir',
    q: '¿Cómo añado una tarea rápido?',
    a: 'Escribe en «Añadir tarea…» (en Hoy o en una habitación) el nombre y, si quieres, cada cuánto y dónde: «Regar las plantas cada 3 días en la terraza», «Basura los martes y viernes», «Llamar al fontanero mañana». Debajo ves lo que he entendido; «Más opciones» abre el formulario completo.',
    keys: ['anadir', 'crear', 'nueva', 'rapido', 'escribir', 'tarea'],
  },
  {
    id: 'barra',
    q: '¿Qué significa la barra de color de cada tarea?',
    a: 'Es cuánto le falta para tocar: se llena según pasan los días desde la última vez, sobre cada cuánto toca. Verde: va sobrada (menos de la mitad). Ámbar: ha pasado la mitad. Naranja: toca pronto o hoy. Rojo: vencida. Al hacerla vuelve a vaciarse.',
    keys: [
      'barra',
      'raya',
      'linea',
      'color',
      'colores',
      'rojo',
      'naranja',
      'verde',
      'amarillo',
      'ambar',
      'urgencia',
    ],
  },
  {
    id: 'eliminar',
    q: '¿Cómo quito una tarea de hoy sin hacerla?',
    a: 'En Hoy, «⋯» de la tarea › «Eliminar tarea» y elige por qué: no tienes tiempo, no hace falta u otra cosa. Vuelve en su siguiente vez y no cuenta como hecha. En Estadísticas ves qué motivo se repite más y qué cambiar.',
    keys: ['eliminar', 'quitar', 'borrar', 'saltar', 'omitir', 'tiempo', 'necesario', 'motivo'],
    action: { label: 'Ver estadísticas', route: '/estadisticas' },
  },
  {
    id: 'dias',
    q: '¿Cómo hago que una tarea toque los martes?',
    a: 'Escríbelo al añadirla («… los martes y viernes») o, en una tarea que ya existe, Editar › Frecuencia › Días concretos. También vale «el primer sábado de cada mes» o «el día 1».',
    keys: [
      'martes',
      'dias',
      'concretos',
      'semana',
      'lunes',
      'viernes',
      'sabado',
      'domingo',
      'mes',
      'fijo',
    ],
  },
  {
    id: 'hecha',
    q: '¿Cómo marco una tarea como hecha?',
    a: 'Toca el círculo de la derecha o desliza la fila a la derecha. Si te equivocas, «Deshacer» en el aviso de abajo, o desliza otra vez en «Hechas hoy».',
    keys: ['hecha', 'marcar', 'completar', 'terminar', 'deshacer', 'deslizar'],
  },
  {
    id: 'aplazar',
    q: '¿Y si hoy no puedo hacerla?',
    a: 'Desliza la fila a la izquierda (o «⋯» › Aplazar) y elige mañana, en 3 días u otra fecha. Si vive alguien más contigo, en la ficha de la tarea puedes pedírsela.',
    keys: ['aplazar', 'posponer', 'mañana', 'manana', 'no puedo', 'pedir', 'otro dia'],
  },
  {
    id: 'reparto',
    q: '¿Por qué me toca a mí?',
    a: 'Las tareas que rotan van a quien menos carga lleva en los últimos 14 días (minutos × intensidad). Las conjuntas cuentan enteras para cada persona. En Reparto de la semana ves quién hará qué y puedes cambiarlo.',
    keys: ['toca', 'reparto', 'turno', 'quien', 'carga', 'justo', 'rotar', 'asignar'],
    action: { label: 'Ver el reparto', route: '/reparto' },
  },
  {
    id: 'pasos',
    q: '¿Puedo dividir una tarea en pasos?',
    a: 'Sí: en la tarea, Editar › «+ Añadir pasos» («Espejo», «Lavabo», «Váter»…). Los vas marcando en su ficha o con el cronómetro, y la fila de Hoy dice cuántos llevas.',
    keys: ['pasos', 'subtareas', 'lista', 'dividir', 'checklist'],
  },
  {
    id: 'encadenada',
    q: '¿Puede una tarea ir después de otra?',
    a: 'Sí: al editarla, en Frecuencia › «Después de otra tarea». Por ejemplo, «Recoger el tendedero» 2 días después de «Poner la lavadora»: espera hasta que alguien haga la primera.',
    keys: ['despues', 'encadenada', 'otra tarea', 'lavadora', 'cadena'],
  },
  {
    id: 'rutinas',
    q: '¿Qué es una rutina?',
    a: 'Un grupo de tareas que haces seguidas («Antes de dormir»), con un solo aviso a su hora. Con «Empezar» las recorres una tras otra con el cronómetro.',
    keys: ['rutina', 'rutinas', 'grupo', 'seguidas', 'noche', 'manana'],
    action: { label: 'Ver Rutinas', route: '/rutinas' },
  },
  {
    id: 'buscar',
    q: '¿Cómo encuentro una tarea?',
    a: 'Toca la lupa arriba en Hoy o en Casa (Habitaciones) y escribe parte del nombre, la habitación o un paso: «nevera», «baño», «espejo». No importan las tildes. Toca un resultado para abrirla.',
    keys: ['buscar', 'encontrar', 'donde esta', 'lupa', 'busqueda', 'tarea'],
    action: { label: 'Buscar', route: '/buscar' },
  },
  {
    id: 'confeti',
    q: '¿Cómo quito el confeti?',
    a: 'En Ajustes, apaga «Confeti al terminar». Si tienes «Quitar animaciones» en la accesibilidad del móvil, no sale confeti y nada se mueve en la app; con el ahorro de batería, Hogarín deja de moverse solo (zetas, humo o respirar). Al marcar una tarea seguirá vibrando y saliendo el ✓.',
    keys: ['confeti', 'animacion', 'animaciones', 'quitar', 'celebracion', 'fiesta'],
    action: { label: 'Abrir Ajustes', route: '/ajustes' },
  },
  {
    id: 'atajos',
    q: '¿Para qué sirve tocarme abajo a la derecha?',
    a: 'En Hoy estoy donde antes estaba el +. Al tocarme salen mis atajos: «Nueva tarea», «Ya lo hice», «Hacer lo urgente» y «Empezar una rutina» (si hay algo que hacer), «Cronometrar», esta ayuda y «Reportar un error». Si me ocultas en Ajustes, vuelve el + con el mismo menú.',
    keys: ['mas', 'boton', 'atajos', 'menu', 'nueva tarea', 'crear', 'hogarin', 'mascota'],
  },
  {
    id: 'tutorial',
    q: '¿Cómo vuelvo a ver el tutorial o los consejos?',
    a: 'En Hogar › «Ayuda», abajo: «Ver el tutorial», «Ver “Primeros pasos” en Hoy» y «Volver a ver los consejos». Ahí también puedes reportar un error o enviar una sugerencia.',
    keys: ['tutorial', 'consejos', 'ayuda', 'primeros', 'pasos', 'otra', 'vez', 'explicar'],
  },
  {
    id: 'iconos',
    q: '¿Qué es este botón?',
    a: 'Mantén pulsado cualquier botón que solo tenga un dibujo (la lupa, el trofeo, la campana, ⋯…) y te digo su nombre. Con TalkBack lo lee al tocarlo.',
    keys: ['boton', 'icono', 'dibujo', 'significa', 'sirve', 'trofeo', 'campana'],
  },
  {
    id: 'herramientas',
    q: '¿Dónde están Mantenimiento, Limpieza a fondo o Bajar el ritmo?',
    a: 'En Casa, bajo «Toda la casa», en la fila «Herramientas de la casa»: Visitas, A fondo, Mantenimiento, Gastos y Bajar el ritmo. Se desliza a los lados. Si alguna tiene algo pendiente (una garantía que acaba, compras sin coste…), lleva un aviso y pasa delante. «Importar tareas» y «Eliminadas hace poco» siguen en «⋯».',
    keys: ['herramientas', 'mantenimiento', 'fondo', 'ritmo', 'donde', 'menu', 'esta', 'encuentro'],
  },
  {
    id: 'mantenimiento',
    q: '¿Cómo me acuerdo de revisar la caldera o cambiar filtros?',
    a: 'En Casa › «Mantenimiento» añade el aparato (caldera, aire, lavadora…): pongo sus revisiones habituales como tareas y, si apuntas la garantía, te aviso un mes antes de que acabe.',
    keys: [
      'mantenimiento',
      'caldera',
      'filtro',
      'aparato',
      'garantia',
      'revision',
      'electrodomestico',
    ],
    action: { label: 'Mantenimiento', route: '/mantenimiento' },
  },
  {
    id: 'a-fondo',
    q: '¿Cómo organizo una limpieza a fondo?',
    a: 'En Casa › «A fondo» elige qué habitaciones y en cuántas semanas: reparto lo que no está en el día a día (horno, juntas, cristales…) en los días con menos carga. En marzo y octubre te la propongo en Hoy.',
    keys: ['fondo', 'limpieza', 'primavera', 'otono', 'general', 'temporada'],
    action: { label: 'Limpieza a fondo', route: '/a-fondo' },
  },
  {
    id: 'ritmo',
    q: 'Son demasiadas tareas, ¿puedo hacer menos?',
    a: 'En Casa › «Bajar el ritmo» espacio las tareas un 25 % o un 50 % (en toda la casa o en una habitación) y te digo cuánto tiempo ahorras a la semana. Al aplicarlo sale «Deshacer».',
    keys: ['ritmo', 'menos', 'demasiadas', 'agobio', 'espaciar', 'frecuencia', 'muchas'],
    action: { label: 'Bajar el ritmo', route: '/ritmo' },
  },
  {
    id: 'recuperar-tarea',
    q: 'He borrado una tarea sin querer',
    a: 'En Casa › «⋯» › «Eliminadas hace poco» la recuperas con su historial durante 30 días.',
    keys: ['borrado', 'borrada', 'recuperar', 'eliminada', 'papelera', 'querer'],
    action: { label: 'Eliminadas hace poco', route: '/eliminadas' },
  },
  {
    id: 'importar',
    q: '¿Puedo traer las tareas de otra app?',
    a: 'Sí: en Casa › «⋯» › «Importar tareas» pega una lista (una tarea por línea) o elige un archivo CSV; revisas lo que he entendido y se crean de una vez, con «Deshacer».',
    keys: ['importar', 'otra', 'app', 'lista', 'traer', 'pasar'],
    action: { label: 'Importar tareas', route: '/importar' },
  },
  {
    id: 'mensajes',
    q: '¿Podemos hablar en Hogarín sin darnos el teléfono?',
    a: 'Sí, con los mensajes del hogar, si quien administra los enciende en Ajustes › Mensajes del hogar. Se abren con el bocadillo de la cabecera de Hoy, en la pantalla «Chat»: texto y tareas, sin fotos. Solo los ve el hogar, con vuestros nombres de Hogarín, y se borran solos (30, 90 o 365 días). Si preferís vuestro grupo de WhatsApp, Telegram o Signal, sigue en Hogar.',
    keys: [
      'mensaje',
      'mensajes',
      'chat',
      'hablar',
      'telefono',
      'whatsapp',
      'escribir',
      'conversacion',
    ],
    action: { label: 'Ajustes', route: '/ajustes' },
  },
  {
    id: 'mensajes-avisos',
    q: '¿Cómo dejo de recibir avisos de los mensajes?',
    a: 'En Ajustes › Mensajes del hogar, «Avisarme de los mensajes»: «Todos», «Solo lo mío» (si te nombran o hablan de una tarea tuya) o «No». También puedes ocultar el chat en este móvil. Los avisos nunca llegan en tus horas de sueño (Tu rutina).',
    keys: ['mensaje', 'mensajes', 'silenciar', 'avisos', 'notificaciones', 'molestar', 'chat'],
    action: { label: 'Ajustes', route: '/ajustes' },
  },
  {
    id: 'mensajes-borrar',
    q: '¿Puedo borrar un mensaje del hogar?',
    a: 'Mantén pulsado tu mensaje y elige «Borrar para todo el hogar». Quien administra el hogar puede ocultar cualquiera. Los mensajes no se editan.',
    keys: ['borrar', 'mensaje', 'ocultar', 'eliminar', 'chat'],
  },
  {
    id: 'cuenta-conjunta',
    q: '¿Qué es una cuenta conjunta?',
    a: 'La cuenta que compartís dos personas o más. Créala en Gastos › Cuentas conjuntas con sus titulares y cómo os la repartís (a partes iguales o por porcentaje). Al apuntar quién pagó, elígela de un toque. Pueden crearla o cambiarla sus titulares o quien administra el hogar.',
    keys: ['cuenta', 'conjunta', 'comun', 'compartida', 'titulares', 'banco'],
    action: { label: 'Cuentas conjuntas', route: '/cuentas-conjuntas' },
  },
  {
    id: 'varios-pagan',
    q: '¿Cómo apunto una compra que pagamos entre varias personas?',
    a: 'En «¿Quién pagó?» marca a todas las personas que pagaron: se reparte a partes iguales y «Ajustar importes» deja poner lo de cada persona. Si pagáis con una cuenta común, créala en Gastos › Cuentas conjuntas (o con «+ Cuenta conjunta») y elígela de un toque: marca a sus titulares con su reparto.',
    keys: [
      'pagamos',
      'pagaron',
      'varios',
      'varias',
      'cuenta conjunta',
      'cuenta común',
      'bote',
      'compartida',
      'quién pagó',
      'a medias',
    ],
  },
  {
    id: 'priorizar',
    q: '¿Cómo marco una tarea como prioritaria?',
    a: 'En Hoy, toca ⋯ en la tarea (o mantenla pulsada) y elige «Priorizar»: lleva una ★ que ve todo el hogar y se quita sola cuando alguien la hace. En «Ver» puedes quedarte con «Solo las priorizadas» u ordenar por «Prioridad» para tenerlas arriba.',
    keys: ['prioridad', 'priorizar', 'priorizada', 'importante', 'estrella', 'destacar', 'primero'],
  },
  {
    id: 'urgente',
    q: '¿Cómo pongo al día una habitación?',
    a: 'En la pestaña Casa, pulsa ▶ en la fila de la habitación (o «Lo urgente» arriba, para toda la casa). Te llevo por lo vencido y lo de hoy, de lo más urgente a lo menos, con el cronómetro: «Hecha · siguiente» pasa a la próxima y «Saltar» la deja para luego.',
    keys: ['urgente', 'al dia', 'habitacion', 'vencidas', 'atrasadas', 'poner al dia', 'recorrer'],
    action: { label: 'Ver las habitaciones', route: '/habitaciones' },
  },
  {
    id: 'no-se-ve',
    q: '¿Cuenta lo que hago aunque no sea una tarea?',
    a: 'Sí. En Hoy, toca «Añadir › Ya lo hice» y apunta qué fue (pedir una cita, pensar el menú, llamar al seguro) y cuánto te llevó. No crea una tarea, pero cuenta en el reparto y sale en el resumen semanal como «Lo que no se ve».',
    keys: [
      'no se ve',
      'invisible',
      'carga mental',
      'organizar',
      'gestiones',
      'cita',
      'ya lo hice',
      'apuntar',
    ],
    action: { label: 'Apuntar algo', route: '/ya-lo-hice' },
  },
  {
    id: 'porcentaje',
    q: '¿Podemos repartir de forma desigual?',
    a: 'Sí. En Reparto de la semana, «Cómo repartimos»: a partes iguales o con un porcentaje para cada persona, de 10 en 10 (por ejemplo, 40/60 si una trabaja a tiempo parcial). El reparto busca esa proporción. Lo puede cambiar cualquiera y se avisa al resto.',
    keys: [
      'porcentaje',
      'desigual',
      'tiempo parcial',
      'jornada',
      'proporcion',
      'como repartimos',
      'mas tareas',
    ],
    action: { label: 'Cómo repartimos', route: '/como-repartimos' },
  },
  {
    id: 'calma',
    q: '¿Puedo quitar el rojo de lo atrasado?',
    a: 'Sí: Ajustes › Apariencia › «Modo calma». Lo atrasado sale en ámbar, sin contar cuántas vencidas llevas y con «toca desde el jueves» en lugar de «vencida hace 4 días». Solo cambia cómo se ve.',
    keys: ['rojo', 'calma', 'agobio', 'culpa', 'ansiedad', 'vencidas', 'atrasadas', 'tdah'],
    action: { label: 'Abrir Ajustes', route: '/ajustes' },
  },
  {
    id: 'recalcular',
    q: '¿Y si esta semana uno ha hecho mucho más que otro?',
    a: 'En Hogar › Reparto de la semana, pulsa «Recalcular reparto». Cuento lo que cada persona ha hecho desde el lunes y vuelvo a repartir lo pendiente para que la semana quede pareja. Antes de cambiar nada te enseño cómo quedaría; las fijas, las conjuntas, lo elegido a mano y lo pedido no se mueven.',
    keys: [
      'recalcular',
      'reparto',
      'repartir',
      'semana',
      'injusto',
      'desigual',
      'equilibrar',
      'mucho mas',
    ],
    action: { label: 'Ver el reparto', route: '/reparto' },
  },
  {
    id: 'quien',
    q: 'La hizo otra persona, ¿cómo lo digo?',
    a: 'Al marcarla, pulsa «Cambiar» en el aviso de abajo y elige quién la hizo (o «En común»). Si ya pasó, abre la tarea y «Cambiar quién la hizo»; para otros días, Calendario › el día › «Corregir». La carga y los logros se van a quien la hizo.',
    keys: ['quien', 'otra persona', 'hizo', 'cambiar', 'ambos', 'juntos', 'en comun', 'carga'],
  },
  {
    id: 'repetida',
    q: 'Tengo una tarea repetida',
    a: 'Si dos tareas se parecen en la misma habitación, Hoy lo avisa con «Revisar»: eliges con cuál quedarte y el historial de la otra pasa a esa. También te aviso al escribir una que ya existe.',
    keys: ['repetida', 'duplicada', 'dos veces', 'fusionar', 'doble', 'igual'],
    action: { label: 'Revisar', route: '/duplicados' },
  },
  {
    id: 'avisos',
    q: 'No me llegan los avisos',
    a: 'Mira Ajustes › Avisos: que haya permiso de notificaciones y prueba «Probar un aviso». Si con la app cerrada no llegan, quita Hogarín de la optimización de batería (en Xiaomi, activa también «Inicio automático»).',
    keys: ['avisos', 'notificaciones', 'no llegan', 'recordatorio', 'bateria', 'alarma', 'hora'],
    action: { label: 'Abrir Ajustes', route: '/ajustes' },
  },
  {
    id: 'invitar',
    q: '¿Cómo añado a alguien al hogar?',
    a: 'Hogar › Invitar a alguien: le enseñas el QR o le mandas el enlace. Si no tiene móvil, «Añadir persona sin móvil» (solo admins).',
    keys: ['invitar', 'anadir persona', 'pareja', 'compartir', 'familia', 'unirse', 'qr'],
    action: { label: 'Invitar', route: '/invitar' },
  },
  {
    id: 'vacaciones',
    q: 'Me voy de viaje',
    a: 'En Hogar, toca tu nombre › Ausencias y vacaciones: si te vas tú, no te toca nada nuevo; si se va todo el hogar, no hay avisos y las tareas no se acumulan.',
    keys: ['vacaciones', 'viaje', 'ausencia', 'fuera', 'ausente'],
    action: { label: 'Ausencias y vacaciones', route: '/ausencias' },
  },
  {
    id: 'pasado',
    q: 'Se me olvidó marcar algo ayer',
    a: 'En Calendario, toca ese día y apúntala como hecha (o corrige quién la hizo y cuánto tardó).',
    keys: ['ayer', 'olvido', 'pasado', 'corregir', 'apuntar', 'calendario'],
    action: { label: 'Abrir el Calendario', route: '/calendario' },
  },
  {
    id: 'tiempo',
    q: '¿Para qué sirve el cronómetro?',
    a: 'Mide lo que tardas de verdad: la estimación de la tarea se ajusta con lo que midas. Está en «⋯» de cada fila y en la ficha de la tarea; sigue contando aunque salgas de la app.',
    keys: ['cronometro', 'temporizador', 'tiempo', 'minutos', 'estimacion', 'tardo'],
  },
  {
    id: 'gastos',
    q: '¿Cómo llevamos los gastos?',
    a: 'Al marcar una compra se apunta lo que costó y quién pagó. En Casa › «Gastos» (en «Herramientas de la casa») añades luz, agua… y ves el saldo: quién debe a quién. Si falta el coste de alguna compra, el botón lo avisa.',
    keys: ['gastos', 'dinero', 'compra', 'pagar', 'saldo', 'cuentas', 'euros'],
    action: { label: 'Ver los gastos', route: '/gastos' },
  },
  {
    id: 'movil',
    q: 'Voy a cambiar de móvil',
    a: 'Guarda tu código de recuperación (Ajustes › Seguridad). En el móvil nuevo, «Recuperar mi hogar» y escríbelo. Con él también se abren las copias de seguridad.',
    keys: ['cambiar de movil', 'movil nuevo', 'recuperar', 'codigo', 'copia', 'perder'],
    action: { label: 'Abrir Ajustes', route: '/ajustes' },
  },
  {
    id: 'widget',
    q: '¿Cómo pongo el widget?',
    a: 'Hay tres: «Hoy» (lo vencido y lo pendiente, para marcarlo sin abrir la app), «Racha» (Hogarín con los días seguidos al día) y «Tiempo de hoy» (lo que te queda, en minutos). Ponlos desde Ajustes › Widgets o manteniendo pulsado un hueco de la pantalla de inicio › Widgets › Hogarín.',
    keys: ['widget', 'widgets', 'pantalla de inicio', 'escritorio', 'racha', 'tiempo'],
    action: { label: 'Abrir Ajustes', route: '/ajustes' },
  },
  {
    id: 'ficha',
    q: '¿Puedo apuntar algo sin abrir la app?',
    a: 'Sí, con la ficha «Hogarín» de los Ajustes rápidos (desliza dos veces desde arriba). Dice cuántas te quedan hoy y, al tocarla, eliges «Ya lo hice» o «Añadir tarea». Se pone desde Ajustes › Aspecto › «Añadir la ficha» o tocando el lápiz del panel.',
    keys: ['ficha', 'ajustes rapidos', 'panel', 'sin abrir', 'apuntar', 'tile', 'deslizar'],
    action: { label: 'Abrir Ajustes', route: '/ajustes' },
  },
  {
    id: 'aviso-dia',
    q: '¿Puede avisarme una sola vez al día?',
    a: 'Sí: Ajustes › Avisos › «Cómo te aviso». «Resumen por la mañana» manda un solo aviso con lo de hoy; «Una a una» avisa de cada tarea a su hora y junta las que coinciden. Las tareas con hora propia y las rutinas avisan siempre a su hora.',
    keys: ['un aviso', 'resumen', 'muchos avisos', 'demasiados', 'agrupar', 'mañana', 'una vez'],
    action: { label: 'Abrir Ajustes', route: '/ajustes' },
  },
  {
    id: 'oscuro',
    q: '¿Hay tema oscuro?',
    a: 'Sí: Ajustes › Aspecto › Automático, Claro, Oscuro o Negro puro (fondo negro, para pantallas OLED). Los widgets siguen el mismo tema. En Android 12 o posterior, «Colores del móvil» toma los colores de tu fondo de pantalla. Ahí también puedes elegir mi color u ocultarme si prefieres no verme. Con la letra grande del móvil, los textos crecen y bajan de línea; los títulos, hasta 1,5 veces.',
    keys: [
      'oscuro',
      'tema',
      'noche',
      'aspecto',
      'colores',
      'mascota',
      'ocultar',
      'negro',
      'letra',
      'grande',
      'accesibilidad',
    ],
    action: { label: 'Abrir Ajustes', route: '/ajustes' },
  },
  {
    id: 'error',
    q: '¿Algo no funciona?',
    a: 'Cuéntamelo en «Reportar un error» (en Hogar › Ayuda o en mi menú de Hoy): solo hace falta decir qué falla. Si puedes, añade dónde estabas, qué hacías, qué esperabas y qué ha hecho la app. Yo pongo la versión y el móvil.',
    keys: [
      'error',
      'fallo',
      'falla',
      'no funciona',
      'bug',
      'se cierra',
      'se cuelga',
      'problema',
      'reportar',
      'roto',
    ],
    action: { label: 'Reportar un error', route: '/reportar' },
  },
  {
    id: 'sugerencia',
    q: 'Echo algo en falta',
    a: '¡Cuéntamelo en Hogar › Ayuda › «Enviar una sugerencia»! Le llega a quien hace la app.',
    keys: ['falta', 'sugerencia', 'idea', 'contacto'],
    action: { label: 'Enviar una sugerencia', route: '/sugerencia' },
  },
];

/** Las preguntas que mejor encajan con lo escrito (todas si no hay nada). */
export function searchFaq(query: string, list: Faq[] = FAQ): Faq[] {
  const words = fold(query)
    .split(/[^a-zñ0-9]+/)
    .filter((w) => w.length >= 3 && !STOP.has(w));
  if (words.length === 0) return list;
  const scored = list
    .map((f) => {
      const hay = fold(`${f.q} ${f.keys.join(' ')}`);
      const keys = f.keys.map(fold);
      const score = words.reduce(
        (s, w) => s + (keys.some((k) => k === w || k.startsWith(w)) ? 3 : hay.includes(w) ? 1 : 0),
        0,
      );
      return { f, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  return scored.map((x) => x.f);
}

const STOP = new Set([
  'como',
  'que',
  'por',
  'para',
  'una',
  'uno',
  'los',
  'las',
  'del',
  'con',
  'puedo',
  'hago',
  'hacer',
  'quiero',
  'esta',
  'este',
  'mis',
  'tus',
]);
