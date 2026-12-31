/**
 * Guías de tareas (0.105, lienzo de UX 45: TG1 A, TG2 A + C, TG3 A, TG4 A, TG5 A + C).
 * Una guía corta para quien hace una tarea por primera vez: qué hace falta, unos pocos pasos, un
 * truco y, si hay productos, un aviso de seguridad. Cubre las tareas de las plantillas y las
 * propias con un título parecido. El vídeo es una búsqueda de YouTube que se abre fuera de la app,
 * así no hay enlaces rotos ni rastreadores dentro de Hogarín. Textos propios, sin marcas.
 */

export type TaskGuide = {
  id: string;
  /** «Cómo fregar el suelo». */
  title: string;
  /** Lo que se busca en YouTube, sin «cómo». */
  video: string;
  needs: string;
  steps: string[];
  tip?: string;
  safety?: string;
};

const BLEACH =
  'No mezcles lejía con amoniaco, vinagre ni otros limpiadores: desprende gases tóxicos.';

/** Ordenadas de lo más concreto a lo más general (la primera que encaja gana). */
const GUIDES: (TaskGuide & { match: RegExp })[] = [
  {
    id: 'dishes',
    match: /\b(fregar|lavar)\b.*\b(platos|vajilla|cacharros)\b|\blavavajillas\b/,
    title: 'Cómo fregar los platos',
    video: 'fregar los platos a mano',
    needs: 'Agua caliente, lavavajillas líquido, estropajo y un escurreplatos o un paño limpio.',
    steps: [
      'Quita los restos de comida a la basura antes de mojar nada.',
      'De menos a más sucio: vasos, cubiertos, platos y, al final, sartenes y ollas.',
      'Frota con el estropajo y unas gotas de jabón; no hace falta mucha espuma.',
      'Aclara con agua limpia hasta que no quede jabón.',
      'Deja escurrir o seca con un paño limpio y guarda.',
    ],
    tip: 'Si algo está muy pegado, déjalo en remojo con agua caliente mientras fregas lo demás.',
  },
  {
    id: 'trash',
    match: /\bbasura\b|\breciclaje\b|\bcontenedor/,
    title: 'Cómo sacar la basura',
    video: 'separar la basura para reciclar',
    needs: 'Bolsas de basura del tamaño del cubo.',
    steps: [
      'Cierra la bolsa con un nudo cuando esté llena, sin aplastarla de más.',
      'Separa: envases (amarillo), papel (azul), vidrio (verde), orgánico y resto.',
      'Bájala al contenedor que toca; mira el horario si tu municipio lo tiene.',
      'Pon una bolsa nueva en el cubo y, si huele, pásale un paño húmedo.',
    ],
    tip: 'Pliega las cajas de cartón para que quepan; no dejes bolsas fuera del contenedor.',
  },
  {
    id: 'fridge',
    match: /\bnevera\b|\bfrigorifico\b|\bcongelador\b/,
    title: 'Cómo limpiar la nevera',
    video: 'limpiar la nevera por dentro',
    needs: 'Agua tibia, un poco de jabón o bicarbonato, bayeta y una bolsa de basura.',
    steps: [
      'Saca la comida; tira lo caducado y lo que no se va a comer.',
      'Saca las bandejas y cajones que se puedan quitar y lávalos en el fregadero.',
      'Limpia el interior de arriba abajo con agua tibia y jabón o bicarbonato.',
      'Seca bien con un paño limpio para que no salga moho.',
      'Vuelve a colocar todo: lo que caduca antes, delante.',
    ],
    tip: 'Hazlo el día antes de ir a comprar, cuando la nevera está más vacía.',
  },
  {
    id: 'counter',
    match: /\bencimera\b|\bvitro|\bfogon|\bcocina\b.*\blimpiar\b|\blimpiar\b.*\bcocina\b/,
    title: 'Cómo limpiar la encimera',
    video: 'limpiar la encimera de la cocina',
    needs: 'Bayeta, agua con un poco de jabón y un paño seco.',
    steps: [
      'Retira lo que haya encima y guarda lo que no tenga que estar ahí.',
      'Barre las migas con la mano y la bayeta hacia el fregadero o la basura.',
      'Pasa la bayeta húmeda con jabón, insistiendo en las manchas.',
      'Aclara la bayeta y repasa; seca con el paño para que no queden marcas.',
    ],
    tip: 'Usa una bayeta solo para la cocina y lávala a menudo.',
    safety: 'Si la vitrocerámica está caliente, espera a que se enfríe antes de limpiarla.',
  },
  {
    id: 'mop',
    match: /\bfregar\b.*\bsuelo\b|\bfregona\b|\bsuelo\b.*\bfregar\b/,
    title: 'Cómo fregar el suelo',
    video: 'fregar el suelo con fregona',
    needs: 'Cubo, fregona, agua tibia y un chorrito de friegasuelos.',
    steps: [
      'Barre o aspira antes: si no, arrastras la suciedad.',
      'Llena medio cubo y añade el producto que diga la etiqueta.',
      'Empieza por el fondo y ve hacia la puerta, para no pisar lo fregado.',
      'Escurre bien la fregona: el suelo debe quedar húmedo, no encharcado.',
      'Cambia el agua si se ve muy sucia. Deja secar antes de pisar.',
    ],
    safety: BLEACH,
  },
  {
    id: 'bathroom',
    match: /\bbano\b|\baseo\b|\binodoro\b|\bvater\b|\bducha\b|\bbanera\b/,
    title: 'Cómo limpiar el baño',
    video: 'limpiar el baño paso a paso',
    needs:
      'Guantes, limpiador de baño, limpiador de inodoro, escobilla, bayetas (una solo para el inodoro).',
    steps: [
      'Ventila y ponte guantes.',
      'Echa el limpiador en el inodoro y déjalo actuar mientras haces lo demás.',
      'Lavabo, grifos y espejo, de arriba abajo, con su bayeta.',
      'Ducha o bañera: rocía, espera un par de minutos, frota y aclara.',
      'Frota el inodoro con la escobilla, tira de la cadena y limpia tapa y exterior.',
      'Termina con el suelo, desde el fondo hacia la puerta.',
    ],
    tip: 'Una bayeta de un color para el inodoro y otra para lo demás, y nunca se mezclan.',
    safety: BLEACH,
  },
  {
    id: 'towels',
    match: /\btoallas?\b/,
    title: 'Cómo cambiar las toallas',
    video: 'lavar toallas para que queden suaves',
    needs: 'Toallas limpias.',
    steps: [
      'Quita las usadas y llévalas al cesto de la ropa sucia.',
      'Cuelga las limpias extendidas, para que se sequen bien después de usarlas.',
      'Lávalas juntas, sin otras prendas, a 40–60 °C.',
    ],
    tip: 'Sin suavizante absorben mejor; un poco de vinagre en el cajetín las deja suaves.',
  },
  {
    id: 'mirror',
    match: /\bespejos?\b|\bcristal(es)?\b|\bventanas?\b/,
    title: 'Cómo limpiar un espejo o un cristal',
    video: 'limpiar espejos sin dejar marcas',
    needs: 'Limpiacristales (o agua con un chorrito de vinagre) y un paño de microfibra seco.',
    steps: [
      'Quita primero las salpicaduras con un paño húmedo.',
      'Rocía poco producto, mejor sobre el paño que sobre el cristal.',
      'Pasa el paño en forma de «S», de arriba abajo.',
      'Repasa con la parte seca del paño hasta que no queden marcas.',
    ],
    tip: 'Evita hacerlo al sol directo: se seca antes de tiempo y quedan marcas.',
  },
  {
    id: 'vacuum',
    match: /\baspirar\b|\baspiradora\b/,
    title: 'Cómo aspirar',
    video: 'aspirar la casa correctamente',
    needs: 'Aspiradora con la bolsa o el depósito vacío.',
    steps: [
      'Recoge del suelo lo que pueda atascarse: cables, calcetines, monedas.',
      'Empieza por los rincones y bajo los muebles con el accesorio estrecho.',
      'Pasa por el centro en líneas rectas, despacio, solapando un poco cada pasada.',
      'Vacía el depósito o cambia la bolsa cuando esté a tres cuartos.',
    ],
    tip: 'Quita el polvo antes de aspirar: lo que cae de los muebles se recoge después.',
  },
  {
    id: 'dust',
    match: /\bpolvo\b/,
    title: 'Cómo quitar el polvo',
    video: 'quitar el polvo de los muebles',
    needs: 'Un paño de microfibra (seco o apenas húmedo).',
    steps: [
      'Empieza por lo más alto (estanterías, marcos) y baja: el polvo cae.',
      'Levanta los objetos, limpia debajo y vuelve a colocarlos.',
      'Pasa el paño en una sola dirección, sin sacudirlo en el aire.',
      'Pantallas y aparatos, apagados y con el paño seco.',
    ],
    tip: 'Hazlo antes de aspirar o barrer.',
  },
  {
    id: 'tidy',
    match: /\brecoger\b(?!.*\bropa\b)|\bordenar\b(?!.*\bzapat)/,
    title: 'Cómo recoger una habitación',
    video: 'ordenar una habitación rápido',
    needs: 'Una cesta o una bolsa para llevar cosas a su sitio.',
    steps: [
      'Tira primero lo que sea basura.',
      'Lo que no es de aquí, a la cesta: luego se reparte por la casa.',
      'Platos y vasos, a la cocina.',
      'Coloca lo demás en su sitio; los cojines y mantas, doblados.',
    ],
    tip: 'Pon un temporizador de 10 minutos: suele bastar y cuesta menos empezar.',
  },
  {
    id: 'bed',
    match: /\bhacer\b.*\bcama\b/,
    title: 'Cómo hacer la cama',
    video: 'hacer la cama paso a paso',
    needs: 'Nada más que la ropa de cama.',
    steps: [
      'Abre la ventana y deja la cama destapada unos minutos para que se airee.',
      'Estira la sábana bajera, sin arrugas.',
      'Extiende la sábana de arriba y la manta o el edredón, centrados.',
      'Dobla el borde de arriba y coloca la almohada.',
    ],
  },
  {
    id: 'sheets',
    match: /\bsabanas?\b|\bropa de cama\b|\bfunda\b/,
    title: 'Cómo cambiar las sábanas',
    video: 'cambiar las sábanas y poner la funda nórdica',
    needs: 'Un juego limpio: bajera, encimera o funda nórdica, y fundas de almohada.',
    steps: [
      'Quita todo y llévalo a lavar.',
      'Pon la bajera empezando por una esquina y luego la opuesta en diagonal.',
      'Funda nórdica: del revés, coge desde dentro las esquinas del edredón y sacude.',
      'Pon las fundas de almohada y estira todo.',
    ],
    tip: 'Lávalas a 60 °C si se puede: elimina los ácaros.',
  },
  {
    id: 'laundry',
    match: /\blavadora\b|\bcolada\b|\blavar\b.*\bropa\b/,
    title: 'Cómo poner una lavadora',
    video: 'poner una lavadora por primera vez',
    needs: 'Detergente y, si quieres, suavizante.',
    steps: [
      'Separa la ropa: blanca, de color y oscura; las delicadas, aparte.',
      'Mira las etiquetas: la temperatura máxima es el número del barreño.',
      'Vacía los bolsillos y cierra cremalleras; da la vuelta a vaqueros y estampados.',
      'Llena el tambor sin apretar (que quepa una mano por encima).',
      'Detergente en el cajetín del envase y programa de 30–40 °C para el día a día.',
      'Tiende en cuanto termine para que no coja olor.',
    ],
    tip: 'Más detergente no lava mejor: usa la dosis del envase.',
  },
  {
    id: 'hang',
    match: /\btender\b|\bsecadora\b|\brecoger\b.*\bropa\b/,
    title: 'Cómo tender y recoger la ropa',
    video: 'tender la ropa para que no se arrugue',
    needs: 'Tendedero y pinzas.',
    steps: [
      'Sacude cada prenda antes de tenderla: se arruga menos.',
      'Cuelga camisetas del bajo y pantalones de la cintura; lo oscuro, a la sombra.',
      'Deja espacio entre prendas para que corra el aire.',
      'Recoge cuando esté seca del todo y dobla en el momento.',
    ],
  },
  {
    id: 'iron',
    match: /\bplanch/,
    title: 'Cómo planchar',
    video: 'planchar una camisa fácil',
    needs: 'Plancha, tabla de planchar y agua (si es de vapor).',
    steps: [
      'Etiqueta: los puntos de la plancha son la temperatura (uno, poco; tres, mucho).',
      'Empieza por lo que necesita menos calor y sube.',
      'Plancha sobre la prenda un poco húmeda; el vapor ayuda.',
      'Camisa: cuello, puños, mangas, espalda y delanteros, en ese orden.',
      'Cuelga o dobla enseguida.',
    ],
    safety:
      'Desenchufa la plancha al terminar y déjala enfriar de pie, fuera del alcance de peques.',
  },
  {
    id: 'plants',
    match: /\bregar\b|\bplantas?\b/,
    title: 'Cómo regar las plantas',
    video: 'regar plantas de interior',
    needs: 'Regadera o una jarra.',
    steps: [
      'Mete un dedo en la tierra: si está húmeda a 2 cm, aún no toca.',
      'Riega despacio en la tierra, no en las hojas, hasta que salga un poco por abajo.',
      'Vacía el plato al rato: el agua estancada pudre las raíces.',
    ],
    tip: 'En invierno necesitan menos agua; las suculentas y cactus, muy poca.',
  },
  {
    id: 'sweep',
    match: /\bbarrer\b/,
    title: 'Cómo barrer',
    video: 'barrer bien el suelo',
    needs: 'Escoba y recogedor.',
    steps: [
      'Empieza por los rincones y bordes.',
      'Barre hacia el centro con pasadas cortas, sin levantar mucho la escoba.',
      'Junta un montón y recógelo con el recogedor.',
      'En exterior, barre a favor del viento.',
    ],
  },
  {
    id: 'shoes',
    match: /\bzapat/,
    title: 'Cómo ordenar el zapatero',
    video: 'ordenar el zapatero',
    needs: 'Un paño húmedo.',
    steps: [
      'Saca todos los zapatos y limpia las baldas.',
      'Guarda aparte los de otra temporada o los que no se usan.',
      'Coloca por pares, los de diario a mano.',
      'Deja que los mojados se sequen antes de guardarlos.',
    ],
  },
];

function normalize(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** La guía de una tarea por su título (TG3 A), o null si no hay. */
export function guideFor(title: string): TaskGuide | null {
  const t = normalize(title);
  const found = GUIDES.find((g) => g.match.test(t));
  if (!found) return null;
  const { match: _match, ...guide } = found;
  return guide;
}

/** Grupos de la lista de guías (TG8 A), en este orden. */
export const GUIDE_GROUPS = [
  'Cocina',
  'Baño',
  'Ropa y cama',
  'Toda la casa',
  'Fuera y plantas',
] as const;
export type GuideGroup = (typeof GUIDE_GROUPS)[number];

const GROUP_OF: Record<string, GuideGroup> = {
  dishes: 'Cocina',
  trash: 'Cocina',
  fridge: 'Cocina',
  counter: 'Cocina',
  bathroom: 'Baño',
  towels: 'Baño',
  mirror: 'Baño',
  bed: 'Ropa y cama',
  sheets: 'Ropa y cama',
  laundry: 'Ropa y cama',
  hang: 'Ropa y cama',
  iron: 'Ropa y cama',
  mop: 'Toda la casa',
  vacuum: 'Toda la casa',
  dust: 'Toda la casa',
  tidy: 'Toda la casa',
  shoes: 'Toda la casa',
  plants: 'Fuera y plantas',
  sweep: 'Fuera y plantas',
};

/** Todas las guías (para el apartado «Cómo se hace», TG6), con su grupo. */
export function allGuides(): (TaskGuide & { group: GuideGroup })[] {
  return GUIDES.map(({ match: _match, ...g }) => ({
    ...g,
    group: GROUP_OF[g.id] ?? 'Toda la casa',
  }));
}

function fold(s: string): string {
  return normalize(s).trim();
}

/** Guías cuyo título o pasos contienen el texto (sin tildes ni mayúsculas): TG7 A y TG8 A. */
export function searchGuides(query: string): (TaskGuide & { group: GuideGroup })[] {
  const q = fold(query);
  if (!q) return allGuides();
  return allGuides().filter(
    (g) =>
      fold(g.title).includes(q) ||
      fold(g.video).includes(q) ||
      g.steps.some((s) => fold(s).includes(q)),
  );
}

export const GUIDE_IDS: string[] = GUIDES.map((g) => g.id);

/** Búsqueda de vídeos en YouTube (TG4 A): se abre fuera de Hogarín. */
export function guideVideoUrl(guide: TaskGuide): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(`cómo ${guide.video}`)}`;
}

/** Pasos para copiar a la tarea (TG2 C), dentro del límite de longitud de un paso. */
export function guideAsSteps(guide: TaskGuide, maxLength: number): string[] {
  return guide.steps.map((s) =>
    s.length <= maxLength ? s : `${s.slice(0, maxLength - 1).trimEnd()}…`,
  );
}

/** Ajuste del móvil: ids de guías ya vistas (separadas por comas). */
export const GUIDES_SEEN_KEY = 'ui.guidesSeen';
/** Ajuste del móvil: «1» = no volver a mostrar el aviso de primera vez (TG5 C). */
export const GUIDE_HINTS_OFF_KEY = 'ui.guideHintsOff';

export function parseSeen(raw: string | null | undefined): Set<string> {
  return new Set((raw ?? '').split(',').filter(Boolean));
}

export function markSeen(raw: string | null | undefined, id: string): string {
  const s = parseSeen(raw);
  s.add(id);
  return [...s].join(',');
}

/**
 * El aviso «¿Primera vez con esta tarea?» (TG5 C): solo si la tarea tiene guía, te toca a ti, no
 * está hecha, aún no has visto esa guía y no has pedido que no vuelva a salir.
 */
export function showGuideHint(args: {
  guide: TaskGuide | null;
  mine: boolean;
  done: boolean;
  seenRaw: string | null | undefined;
  hintsOff: boolean;
}): boolean {
  const { guide, mine, done, seenRaw, hintsOff } = args;
  return !!guide && mine && !done && !hintsOff && !parseSeen(seenRaw).has(guide.id);
}
