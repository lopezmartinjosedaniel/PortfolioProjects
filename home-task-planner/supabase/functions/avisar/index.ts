// Supabase Edge Function «avisar»: la app la llama tras subir cambios y esta manda un aviso
// push sin contenido («sincroniza ya») a los móviles de las demás personas del hogar.
// Secreto necesario: FIREBASE_SERVICE_ACCOUNT (el JSON de la cuenta de servicio de Firebase).
// SUPABASE_URL, SUPABASE_ANON_KEY y SUPABASE_SERVICE_ROLE_KEY los pone Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2';

import { sendAll, type ServiceAccount } from './fcm.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Solo POST' }, 405);
  const raw = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) return json({ error: 'Falta el secreto FIREBASE_SERVICE_ACCOUNT' }, 501);

  const url = Deno.env.get('SUPABASE_URL')!;
  const auth = req.headers.get('Authorization') ?? '';
  const asCaller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  });
  const { data: who } = await asCaller.auth.getUser();
  if (!who.user) return json({ error: 'Hace falta iniciar sesión' }, 401);

  const { household_id: household } = (await req.json().catch(() => ({}))) as {
    household_id?: string;
  };
  if (!household) return json({ error: 'Falta household_id' }, 400);

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: tokens, error } = await admin.rpc('push_targets', {
    p_household: household,
    p_user: who.user.id,
  });
  // 54000: demasiados avisos seguidos (límite del servidor, 0.62).
  if (error) return json({ error: error.message }, error.code === '54000' ? 429 : 403);

  const result = await sendAll(JSON.parse(raw) as ServiceAccount, (tokens ?? []) as string[], household);
  if (result.dead.length > 0) await admin.rpc('drop_push_tokens', { p_tokens: result.dead });
  return json(result);
});
