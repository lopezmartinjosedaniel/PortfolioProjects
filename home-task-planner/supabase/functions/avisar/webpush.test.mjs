// Pruebas de webpush.ts sin red: node --experimental-strip-types supabase/functions/avisar/webpush.test.mjs
import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";

import {
  endpointOk,
  isWebToken,
  sendWeb,
  vapidFromEnv,
  vapidJwt,
} from "./webpush.ts";

const { privateKey, publicKey } = generateKeyPairSync("ec", {
  namedCurve: "P-256",
});
const jwk = privateKey.export({ format: "jwk" });
const raw = Buffer.concat([
  Buffer.from([4]),
  Buffer.from(jwk.x, "base64url"),
  Buffer.from(jwk.y, "base64url"),
]).toString("base64url");
const v = vapidFromEnv(raw, jwk.d);
assert.ok(v, "lee las claves VAPID");
assert.equal(vapidFromEnv(raw, undefined), null);
assert.equal(vapidFromEnv("corta", jwk.d), null);
console.log("  ok · las claves VAPID se leen y se rechazan las que no valen");

const [h, c, s] = (await vapidJwt(v, "https://fcm.googleapis.com", 1000)).split(
  ".",
);
assert.ok(
  verify(
    "sha256",
    Buffer.from(`${h}.${c}`),
    { key: publicKey, dsaEncoding: "ieee-p1363" },
    Buffer.from(s, "base64url"),
  ),
  "firma ES256 válida",
);
const claims = JSON.parse(Buffer.from(c, "base64url").toString());
assert.equal(claims.aud, "https://fcm.googleapis.com");
assert.equal(claims.exp, 1000 + 12 * 3600);
assert.ok(claims.sub.startsWith("https://"), "sin correo en el «sub»");
console.log("  ok · el JWT de VAPID se firma bien");

assert.ok(endpointOk("https://fcm.googleapis.com/fcm/send/abc:APA91"));
assert.ok(endpointOk("https://web.push.apple.com/QGuQyavXutnMH"));
assert.ok(!endpointOk("https://evil.example/fcm/send/abc"));
assert.ok(!endpointOk("https://fcm.googleapis.com.evil.example/x"));
assert.ok(!endpointOk("http://fcm.googleapis.com/fcm/send/abc"));
assert.ok(isWebToken("webpush:https://x") && !isWebToken("fcm-token"));
console.log("  ok · solo servicios de avisos conocidos, por https");

const calls = [];
const fetcher = async (url, init) => {
  calls.push({ url, init });
  return new Response("", { status: url.endsWith("muerta") ? 410 : 201 });
};
const res = await sendWeb(
  v,
  [
    "webpush:https://fcm.googleapis.com/fcm/send/viva",
    "webpush:https://fcm.googleapis.com/fcm/send/muerta",
    "webpush:https://evil.example/x/otra",
  ],
  fetcher,
  1000,
);
assert.equal(res.sent, 1);
assert.deepEqual(res.dead.sort(), [
  "webpush:https://evil.example/x/otra",
  "webpush:https://fcm.googleapis.com/fcm/send/muerta",
]);
assert.equal(calls.length, 2, "nunca se llama a un sitio desconocido");
const init = calls[0].init;
assert.equal(init.body, undefined, "sin contenido");
assert.match(init.headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=/);
assert.equal(init.headers.TTL, "3600");
console.log(
  "  ok · el aviso va sin contenido y las suscripciones caducadas se borran",
);
