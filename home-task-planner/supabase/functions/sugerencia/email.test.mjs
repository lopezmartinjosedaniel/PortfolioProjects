// Pruebas de email.ts sin red: node --experimental-strip-types supabase/functions/sugerencia/email.test.mjs
import assert from 'node:assert/strict';

import { feedbackEmail, replyTo, resendRequest } from './email.ts';

const f = {
  id: 'f1',
  kind: 'fallo',
  body: '  El widget no se actualiza\r\nal marcar una tarea desde la app  ',
  contact: 'ana@example.com',
  tech: { app: '0.32.0', android: 34, errores: ['sync: timeout'] },
  created_at: '2026-12-15T10:00:00Z',
};

const { subject, text } = feedbackEmail(f);
assert.ok(subject.startsWith('Hogarín · Algo no funciona: El widget no se actualiza'));
assert.ok(!/[\r\n]/.test(subject), 'el asunto va en una línea');
assert.ok(text.includes('Responder a: ana@example.com'));
assert.ok(text.includes('- app: 0.32.0') && text.includes('- errores: ["sync: timeout"]'));
console.log('  ok · el correo lleva el tipo, el texto, el contacto y los datos técnicos');

assert.equal(replyTo('ana@example.com'), 'ana@example.com');
assert.equal(replyTo('Ana, mi móvil 600 000 000'), null);
assert.equal(replyTo('a@b.c, otro@x.y'), null);
const noContact = feedbackEmail({ ...f, contact: null, tech: null }).text;
assert.ok(noContact.includes('(no ha dejado contacto)') && !noContact.includes('Datos técnicos'));
console.log('  ok · solo se responde a un correo válido');

const { url, init } = resendRequest(f, { apiKey: 'k', to: 'dev@example.com', from: 'H <h@x.y>' });
const body = JSON.parse(init.body);
assert.equal(url, 'https://api.resend.com/emails');
assert.equal(init.headers.Authorization, 'Bearer k');
assert.deepEqual(body.to, ['dev@example.com']);
assert.equal(body.reply_to, 'ana@example.com');
assert.equal('html' in body, false);
console.log('  ok · la petición a Resend va en texto plano y con «responder a»');
