// Busca secretos en los archivos del repositorio (0.64): claves privadas, cuentas de servicio,
// claves de Google, Resend, GitHub y Supabase (la de servicio) y contraseñas en URLs de bases de
// datos. Falla si encuentra alguno. Se ejecuta en la CI; sin dependencias.
// Uso: node scripts/buscar-secretos.mjs [carpeta]   (por defecto, la raíz del repositorio)
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const root =
  process.argv[2] ??
  execFileSync("git", ["rev-parse", "--show-toplevel"]).toString().trim();
const files = execFileSync("git", ["ls-files", "-z"], { cwd: root })
  .toString()
  .split("\0")
  .filter(
    (f) =>
      f &&
      !/\.(png|jpe?g|gif|webp|ttf|otf|woff2?|ico|jar|keystore|lock)$/i.test(f),
  )
  .filter((f) => !f.endsWith("package-lock.json"));

/** Contenido del JWT (o null): para distinguir la clave pública de Supabase de la de servicio. */
function jwtRole(token) {
  try {
    return (
      JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString())
        .role ?? null
    );
  } catch {
    return null;
  }
}

const RULES = [
  ["clave privada", /-----BEGIN (?:RSA |EC |OPENSSH |DSA |)PRIVATE KEY-----/],
  ["cuenta de servicio de Google", /"private_key"\s*:\s*"-----BEGIN/],
  ["clave de Google", /AIza[0-9A-Za-z_-]{35}/],
  ["clave de Resend", /\bre_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}/],
  [
    "token de GitHub",
    /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{60,}/,
  ],
  ["clave secreta de Supabase", /\bsb_secret_[A-Za-z0-9_-]{16,}/],
  // Contraseña en una URL de base de datos, salvo la de pruebas locales («postgres») y los
  // ejemplos de la documentación ([YOUR-PASSWORD], <clave>).
  [
    "contraseña en una URL",
    /postgres(?:ql)?:\/\/[^:\s/@]+:(?!postgres@)[^@\s/[<…]{4,}@(?!localhost|127\.0\.0\.1)/,
  ],
];

const found = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(join(root, file), "utf8");
  } catch {
    continue;
  }
  text.split("\n").forEach((line, i) => {
    for (const [what, re] of RULES)
      if (re.test(line)) found.push(`${file}:${i + 1} · ${what}`);
    for (const m of line.matchAll(
      /eyJ[\w-]{10,}\.eyJ[\w-]{10,}\.[\w-]{10,}/g,
    )) {
      if (jwtRole(m[0]) === "service_role")
        found.push(`${file}:${i + 1} · clave de servicio de Supabase`);
    }
  });
}

if (found.length) {
  console.error(
    `Posibles secretos en el repositorio (${found.length}):\n${found.join("\n")}`,
  );
  process.exit(1);
}
console.log(`Sin secretos en ${files.length} archivos.`);
