// Supabase Edge Function «avisar»: la app la llama tras subir cambios y esta manda un aviso
// push sin contenido («sincroniza ya») a los móviles de las demás personas del hogar.
// Secreto necesario: FIREBASE_SERVICE_ACCOUNT (el JSON de la cuenta de servicio de Firebase).
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY los pone Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { sendAll, type ServiceAccount } from './fcm.ts';

/** Ids de la app: letras, números, guion y guion bajo (0.64). */
const ID = /^[A-Za-z0-9_-]{1,64}$/;
/** Tamaño máximo de la petición: solo lleva un id (0.64). */
const MAX_BODY = 1024;

/** Lee el cuerpo JSON como mucho hasta MAX_BODY (aunque no venga Content-Length). */
async function readBody(req: Request): Promise<Record<string, unknown>> {
  const text = await req.text().catch(() => '');
  if (text.length > MAX_BODY) return {};
  try {
    const value: unknown = JSON.parse(text);
    return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Solo POST' }, 405);
  if (Number(req.headers.get('Content-Length') ?? 0) > MAX_BODY) {
    return json({ error: 'Petición demasiado grande' }, 413);
  }
  const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) return json({ error: 'Falta el secreto FIREBASE_SERVICE_ACCOUNT' }, 501);

  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = req.headers.get('Authorization') ?? '';
  const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: who } = await asCaller.auth.getUser();
  if (!who.user) return json({ error: 'Hace falta iniciar sesión' }, 401);

  const { household_id: household } = (await readBody(req)) as {
    household_id?: string;
  };
  if (typeof household !== 'string' || !ID.test(household)) {
    return json({ error: 'Falta household_id' }, 400);
  }

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: tokens, error } = await admin.rpc('push_targets', {
    p_household: household,
    p_user: who.user.id,
  });
  // 54000: demasiados avisos seguidos (límite del servidor, 0.62). Otros errores, sin detalle
  // para la app (0.88.1): el mensaje de la base de datos solo va al registro de la función.
  if (error) {
    if (error.code === '54000') return json({ error: 'Demasiados avisos seguidos' }, 429);
    if (error.code === '42501') return json({ error: 'No perteneces a este hogar' }, 403);
    console.error('push_targets', error);
    return json({ error: 'No se pudo avisar' }, 500);
  }

  const result = await sendAll(JSON.parse(raw) as ServiceAccount, (tokens ?? []) as string[], household);
  if (result.dead.length > 0) await admin.rpc('drop_push_tokens', { p_tokens: result.dead });
  return json(result);
});
