// Crea las claves VAPID de los avisos web (0.114). Ejecútalo en tu ordenador:
//   node home-task-planner/scripts/vapid.mjs
// y guarda lo que escribe:
// - VAPID_PUBLIC_KEY: como variable del repositorio (Settings › Secrets and variables › Actions ›
//   Variables) y como secreto de la función «avisar» en Supabase. Es pública: va en la web.
// - VAPID_PRIVATE_KEY: SOLO como secreto de la función «avisar» en Supabase. No la pegues en
//   ningún otro sitio ni la subas al repositorio.
import { generateKeyPairSync } from "node:crypto";

const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const jwk = privateKey.export({ format: "jwk" });
const pub = Buffer.concat([
  Buffer.from([4]),
  Buffer.from(jwk.x, "base64url"),
  Buffer.from(jwk.y, "base64url"),
]).toString("base64url");
console.log(`VAPID_PUBLIC_KEY=${pub}`);
console.log(`VAPID_PRIVATE_KEY=${jwk.d}`);
