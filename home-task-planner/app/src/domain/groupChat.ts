/**
 * Grupo del hogar (0.79, lienzo de UX 17): Hogarín no tiene chat propio; abre el grupo de
 * WhatsApp, Telegram o Signal que ya tenga el hogar y comparte tareas con un texto ya escrito.
 * No lee ni guarda mensajes: solo el enlace de invitación del grupo, que ve el hogar.
 */
export type GroupApp = 'whatsapp' | 'telegram' | 'signal';

export type GroupLink = { app: GroupApp; url: string };

export const GROUP_LINK_MAX = 300;

export const GROUP_APP_NAME: Record<GroupApp, string> = {
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
  signal: 'Signal',
};

/**
 * Enlaces de invitación que se reconocen (el servidor exige lo mismo, ver la migración
 * 20270108000000_grupo.sql). Solo https y solo estos dominios: el enlace lo abre todo el hogar.
 */
const PATTERNS: { app: GroupApp; re: RegExp }[] = [
  { app: 'whatsapp', re: /https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{10,40}/ },
  { app: 'telegram', re: /https:\/\/t\.me\/(?:\+|joinchat\/)[A-Za-z0-9_-]{10,64}/ },
  { app: 'signal', re: /https:\/\/signal\.group\/#[A-Za-z0-9_-]{20,200}/ },
];

/**
 * Busca el enlace del grupo en lo que se pega (las apps copian una frase con el enlace dentro:
 * «Sigue este enlace para unirte a mi grupo de WhatsApp: https://chat.whatsapp.com/…»).
 */
export function parseGroupLink(text: string | null | undefined): GroupLink | null {
  if (!text) return null;
  const clean = text.trim().replace(/^http:\/\//i, 'https://');
  for (const { app, re } of PATTERNS) {
    const m = clean.match(re);
    if (m && m[0].length <= GROUP_LINK_MAX) return { app, url: m[0] };
  }
  return null;
}

/** Cómo sacar el enlace en cada app, para la hoja «Conectar el grupo». */
export const HOW_TO_COPY: Record<GroupApp, string> = {
  whatsapp: 'WhatsApp: abre el grupo › toca su nombre › Invitar mediante enlace › Copiar enlace.',
  telegram: 'Telegram: abre el grupo › toca su nombre › Invitar mediante enlace › Copiar.',
  signal: 'Signal: abre el grupo › toca su nombre › Enlace del grupo › Compartir › Copiar.',
};

export type ShareTemplate = { key: 'ask' | 'done' | 'going'; label: string; text: string };

/** Los tres textos listos de «Enviar al grupo…» (CH4). Se pueden cambiar antes de enviar. */
export function shareTemplates(title: string): ShareTemplate[] {
  return [
    {
      key: 'ask',
      label: '¿Alguien puede?',
      text: `¿Alguien puede hacer «${title}» hoy? Yo no llego. — desde Hogarín`,
    },
    { key: 'done', label: 'Ya está', text: `✅ «${title}» hecha. — desde Hogarín` },
    { key: 'going', label: 'Voy ahora', text: `Voy ahora con «${title}». — desde Hogarín` },
  ];
}

export const GROUP_CARD_DISMISSED_KEY = 'grupo.tarjetaCerrada';
