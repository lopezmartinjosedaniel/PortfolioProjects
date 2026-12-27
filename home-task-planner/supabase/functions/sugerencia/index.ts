// Supabase Edge Function «sugerencia»: la app guarda la sugerencia con send_feedback() y luego
// llama aquí con su id; esta la manda por correo con Resend y la marca como enviada.
// Secretos: RESEND_API_KEY (clave de Resend) y SUGERENCIAS_PARA (correo que las recibe).
// Opcional: SUGERENCIAS_DE (remitente; por defecto el de pruebas de Resend).
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY los pone Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { resendRequest, type Feedback } from './email.ts';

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
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const to = Deno.env.get('SUGERENCIAS_PARA');
  if (!apiKey || !to) return json({ error: 'Faltan los secretos del correo' }, 501);

  const url = Deno.env.get('SUPABASE_URL')!;
  const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
  const { data: who } = await asCaller.auth.getUser();
  if (!who.user) return json({ error: 'Hace falta iniciar sesión' }, 401);

  const { id } = (await readBody(req)) as { id?: string };
  if (typeof id !== 'string' || !ID.test(id)) return json({ error: 'Falta id' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  // Solo las propias: nadie puede hacer que se reenvíe la de otro.
  const { data: row, error } = await admin
    .from('feedback')
    .select('id, kind, body, contact, tech, created_at, emailed_at')
    .eq('id', id)
    .eq('user_id', who.user.id)
    .maybeSingle();
  if (error) {
    // Sin detalle para la app (0.88.1): el mensaje de la base de datos, solo al registro.
    console.error('feedback', error);
    return json({ error: 'No se pudo leer la sugerencia' }, 500);
  }
  if (!row) return json({ error: 'No existe' }, 404);
  if (row.emailed_at) return json({ emailed: true });

  const from = Deno.env.get('SUGERENCIAS_DE') ?? 'Hogarín <onboarding@resend.dev>';
  const { url: api, init } = resendRequest(row as Feedback, { apiKey, to, from });
  const sent = await fetch(api, init);
  if (!sent.ok) return json({ error: `Resend respondió ${sent.status}` }, 502);
  await admin.from('feedback').update({ emailed_at: new Date().toISOString() }).eq('id', id);
  return json({ emailed: true });
});
