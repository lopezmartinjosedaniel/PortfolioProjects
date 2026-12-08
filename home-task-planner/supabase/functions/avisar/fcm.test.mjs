// Pruebas de fcm.ts sin red: node --experimental-strip-types supabase/functions/avisar/fcm.test.mjs
import assert from 'node:assert/strict';
import { createVerify, generateKeyPairSync } from 'node:crypto';

import { isDeadToken, sendAll, signedJwt, syncMessage } from './fcm.ts';

const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
// En el JSON de Firebase la clave lleva «\n» escritos: se aceptan los dos formatos.
for (const key of [pem, pem.replace(/\n/g, '\\n')]) {
  const sa = { project_id: 'p', client_email: 'x@p.iam.gserviceaccount.com', private_key: key };
  const [h, c, s] = (await signedJwt(sa, 1000)).split('.');
  const verify = createVerify('RSA-SHA256');
  verify.update(`${h}.${c}`);
  assert.ok(verify.verify(publicKey, Buffer.from(s, 'base64url')), 'firma RS256 válida');
  const claims = JSON.parse(Buffer.from(c, 'base64url').toString());
  assert.equal(claims.exp - claims.iat, 3600);
  assert.equal(claims.scope, 'https://www.googleapis.com/auth/firebase.messaging');
}
console.log('  ok · el JWT de Google se firma bien');

const msg = syncMessage('t', 'h1').message;
assert.deepEqual(msg.data, { hogarin: 'sync', household: 'h1' });
assert.equal(msg.android.priority, 'HIGH');
assert.equal('notification' in msg, false);
console.log('  ok · el aviso no lleva contenido, solo «sincroniza ya»');

assert.ok(isDeadToken(404, ''));
assert.ok(isDeadToken(400, '{"errorCode":"UNREGISTERED"}'));
assert.ok(!isDeadToken(500, 'INTERNAL'));
const sa = { project_id: 'p', client_email: 'x@p.iam.gserviceaccount.com', private_key: pem };
const calls = [];
const fake = async (url, init) => {
  calls.push(url);
  if (url.includes('oauth2')) return new Response(JSON.stringify({ access_token: 'A' }));
  const token = JSON.parse(init.body).message.token;
  return token === 'muerto'
    ? new Response('{"error":{"details":[{"errorCode":"UNREGISTERED"}]}}', { status: 404 })
    : new Response('{}');
};
assert.deepEqual(await sendAll(sa, ['vivo', 'muerto'], 'h1', fake), { sent: 1, dead: ['muerto'] });
assert.equal(calls.filter((u) => u.includes('oauth2')).length, 1);
assert.deepEqual(await sendAll(sa, [], 'h1', fake), { sent: 0, dead: [] });
console.log('  ok · envía a cada móvil y detecta los tokens caducados');
