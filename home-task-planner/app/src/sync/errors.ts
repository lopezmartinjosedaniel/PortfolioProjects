/**
 * Traduce los errores de sincronización, invitación, recuperación y copia a algo que se
 * entienda y diga qué hacer. El texto original se conserva como detalle técnico.
 */
import { parseAppUpdate, parseMissingMigrations } from './serverSchema';

export type ErrorAction = 'recover' | 'retry' | 'update' | 'none';

export type FriendlyError = {
  title: string;
  /** Qué hacer. */
  help: string;
  action: ErrorAction;
  /** Mensaje original, si aporta algo (no se repite cuando ya está en español). */
  detail: string | null;
};

type Rule = { test: RegExp; title: string; help: string; action?: ErrorAction; raw?: boolean };

const SERVER_UPDATE =
  'En Supabase, abre SQL Editor y ejecuta los archivos de supabase/migrations que aún no hayas ejecutado (los más nuevos), uno por consulta y en orden. Después, «Sincronizar ahora».';

const RULES: Rule[] = [
  {
    test: /network request failed|failed to fetch|fetch failed|networkerror|timed? ?out|aborted/i,
    title: 'Sin conexión con el servidor',
    help: 'Comprueba que tienes internet. Los cambios se guardan en el móvil y se subirán solos cuando vuelva la conexión.',
    action: 'retry',
  },
  {
    test: /anonymous sign-ins are disabled/i,
    title: 'El servidor no deja entrar sin cuenta',
    help: 'En Supabase, abre Authentication › Sign In / Providers, activa «Allow anonymous sign-ins» y guarda. Después, «Sincronizar ahora».',
    action: 'retry',
  },
  {
    test: /out of range for type|could not find the (function|table)|schema cache|does not exist|column .* of relation|PGRST20[0-9]/i,
    title: 'Al servidor le falta una actualización',
    help: SERVER_UPDATE,
    action: 'retry',
  },
  {
    test: /invalid api key|no api key|invalid path specified|invalid jwt|apikey/i,
    title: 'La app no está bien conectada al servidor',
    help: 'Revisa en GitHub las variables SUPABASE_URL y SUPABASE_ANON_KEY (Project Settings › API en Supabase) y genera el APK de nuevo.',
  },
  {
    test: /project is paused|paused|503|service unavailable|upstream connect error/i,
    title: 'El servidor está pausado o no responde',
    help: 'Entra en supabase.com y comprueba que el proyecto está activo (los gratuitos se pausan tras una semana sin uso). Después, «Sincronizar ahora».',
    action: 'retry',
  },
  {
    test: /no perteneces a este hogar|hace falta iniciar sesión/i,
    title: 'Este móvil ya no tiene acceso al hogar',
    help: 'Pasa si se reinstala la app o si te sacaron del hogar. Recupéralo con tu código de recuperación, o pide una invitación de «Nuevo móvil».',
    action: 'recover',
  },
  {
    // Seguridad 0.90.3: límite de sincronizaciones por minuto en el servidor.
    test: /demasiadas sincronizaciones/i,
    title: 'Demasiadas sincronizaciones seguidas',
    help: 'El servidor limita cuántas veces por minuto se sincroniza cada móvil. Los cambios están guardados en el móvil; se subirán solos en un momento.',
    action: 'retry',
  },
  {
    test: /demasiados intentos/i,
    title: 'Demasiados intentos',
    help: 'Por seguridad hay un máximo de 10 intentos por hora. Prueba más tarde y revisa bien el código.',
  },
  {
    test: /el código no es válido|código demasiado corto/i,
    title: 'El código no es válido',
    help: 'Revisa que sean los 20 caracteres del código de recuperación de esa persona. Si lo cambiaste, vale solo el último.',
  },
  {
    test: /la invitación (no es válida|ha caducado|ya se ha usado)/i,
    title: 'La invitación no sirve',
    help: 'Las invitaciones son de un solo uso y caducan en 48 horas. Pide una nueva en Hogar › Invitar a alguien.',
    raw: true,
  },
  {
    test: /sigue en el servidor, pero tu código ya no vale/i,
    title: 'Falta una invitación para volver al hogar',
    help: 'Pide a alguien del hogar una invitación de «Nuevo móvil» (Hogar › Personas). Al unirte, lo que solo tenga la copia se añadirá al hogar.',
  },
  {
    test: /demasiados hogares nuevos/i,
    title: 'Hoy ya se han creado muchos hogares desde este móvil',
    help: 'Por seguridad, cada móvil crea como mucho 5 hogares al día. Vuelve a intentarlo mañana o únete a uno con una invitación.',
  },
  {
    test: /este hogar ya existe/i,
    title: 'Este hogar ya está en el servidor con otra persona',
    help: 'Si es tu hogar, recupéralo con tu código de recuperación. Si no, pide una invitación.',
    action: 'recover',
  },
  {
    test: /el código de recuperación no es el de esta copia/i,
    title: 'El código no abre esta copia',
    help: 'Las copias se cifran con el código que tenía el móvil al hacerlas. Si cambiaste el código, usa el anterior.',
  },
  {
    test: /no es una copia de hogarín|formato esperado|ningún hogar/i,
    title: 'Ese archivo no es una copia de Hogarín',
    help: 'Elige el archivo hogarin-….json que guardaste.',
  },
  {
    test: /sincronización no está configurada/i,
    title: 'Esta versión no tiene servidor',
    help: 'El APK se compiló sin las variables de Supabase: funciona solo en este móvil.',
  },
];

const rawText = (error: unknown) =>
  (error instanceof Error ? error.message : typeof error === 'string' ? error : String(error))
    .replace(/^error:\s*/i, '')
    .trim();

export function explainError(error: unknown): FriendlyError {
  const raw = rawText(error);
  const min = parseAppUpdate(raw);
  if (min) {
    return {
      title: 'Hay que actualizar la app',
      help: `El otro móvil ya usa una versión más nueva y esta no entiende todo lo que hay en el hogar. Instala la ${min} o posterior desde la página de descarga (se instala encima, sin perder nada). Mientras, los cambios se guardan en este móvil.`,
      action: 'update',
      detail: raw,
    };
  }
  const files = parseMissingMigrations(raw);
  if (files) {
    return {
      title: 'Al servidor le falta una actualización',
      help: `En Supabase, abre SQL Editor y ejecuta ${
        files.length === 1 ? 'este archivo' : 'estos archivos, uno por consulta y en este orden'
      } de supabase/migrations: ${files.join(', ')}. Después, «Sincronizar ahora». Mientras tanto, los cambios se guardan en el móvil.`,
      action: 'retry',
      detail: null,
    };
  }
  const rule = RULES.find((r) => r.test.test(raw));
  if (!rule) {
    return {
      title: 'No se ha podido completar',
      help: 'Vuelve a intentarlo en un rato. Si sigue pasando, guarda una captura del detalle.',
      action: 'retry',
      detail: raw || null,
    };
  }
  // Los mensajes del servidor en español ya son el título; no hace falta repetirlos.
  const spanish = /[áéíóúñ¿]|perteneces|hogar|código|invitación|intentos|copia/i.test(raw);
  return {
    title: rule.title,
    help: rule.help,
    action: rule.action ?? 'none',
    detail: spanish && !rule.raw ? null : raw,
  };
}
