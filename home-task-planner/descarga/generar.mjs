// Genera la página de descarga de Hogarín (GitHub Pages).
// Uso: node generar.mjs <carpeta de salida> <url del APK> [tamaño en bytes] [commit] [sha256 del APK]
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const [out, apkUrl, size, sha = "", apkSha = ""] = process.argv.slice(2);
if (!out || !apkUrl) {
  console.error(
    "Uso: node generar.mjs <salida> <url del APK> [bytes] [commit]",
  );
  process.exit(1);
}

const version = JSON.parse(readFileSync(join(here, "../app/app.json"), "utf8"))
  .expo.version;
const novedades = JSON.parse(
  readFileSync(join(here, "../app/novedades.json"), "utf8"),
);
if (novedades[0]?.version !== version) {
  console.error(
    `novedades.json no empieza por la versión ${version} de app.json`,
  );
  process.exit(1);
}

const esc = (s) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
const mb = size ? ` · ${(Number(size) / 1024 / 1024).toFixed(0)} MB` : "";
const fecha = new Date().toLocaleDateString("es-ES", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "Europe/Madrid",
});

const privacidad = JSON.parse(
  readFileSync(join(here, "../app/privacidad.json"), "utf8"),
);
// Privacidad (0.66): los mismos textos que la pantalla de la app.
const privacidadHtml =
  `<p>${esc(privacidad.intro)}</p><dl class="privacidad">` +
  privacidad.items
    .map((i) => `<dt>${esc(i.label)}</dt><dd>${esc(i.detail)}</dd>`)
    .join("") +
  '</dl><p class="note">Desde la app: Ajustes › Privacidad y tus datos, para exportar o borrar tus datos.</p>';
const lista = novedades
  .slice(0, 6)
  .map(
    (n, i) => `
      <details${i === 0 ? " open" : ""}>
        <summary>${esc(n.version)}${i === 0 ? ' <span class="tag">actual</span>' : ""}</summary>
        <ul>${n.cambios.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
      </details>`,
  )
  .join("");

// Política de contenido (0.64): solo el estilo y el script de la propia página, por su huella;
// nada de fuera ni formularios.
const plantilla = readFileSync(join(here, "plantilla.html"), "utf8");
const inline = (tag) =>
  [...plantilla.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, "g"))].map(
    (m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`,
  );
const csp = [
  "default-src 'none'",
  "img-src 'self'",
  `style-src ${inline("style").join(" ")}`,
  `script-src ${inline("script").join(" ")}`,
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");
if (apkSha && !/^[0-9a-f]{64}$/.test(apkSha)) {
  console.error("El sha256 del APK no es válido");
  process.exit(1);
}
const huella = apkSha
  ? `<p class="note">SHA-256 del APK: <code class="huella">${apkSha}</code></p>`
  : "";

const html = plantilla
  .replaceAll("{{VERSION}}", esc(version))
  .replaceAll("{{APK_URL}}", esc(apkUrl))
  .replaceAll("{{TAMANO}}", esc(mb))
  .replaceAll("{{FECHA}}", esc(fecha))
  .replaceAll("{{COMMIT}}", esc(sha.slice(0, 7)))
  .replaceAll("{{NOVEDADES}}", lista)
  .replaceAll("{{CSP}}", esc(csp))
  .replaceAll("{{HUELLA}}", huella)
  .replaceAll("{{PRIVACIDAD}}", privacidadHtml);

mkdirSync(join(out, "hogarin"), { recursive: true });
writeFileSync(join(out, "hogarin", "index.html"), html);
// Lo que consulta la app para avisar de que hay una versión nueva (lib/appUpdate.ts).
writeFileSync(
  join(out, "hogarin", "version.json"),
  JSON.stringify(
    {
      version,
      apk: apkUrl,
      ...(apkSha ? { sha256: apkSha } : {}),
      novedades: novedades.slice(0, 10),
    },
    null,
    2,
  ) + "\n",
);
copyFileSync(
  join(here, "../app/assets/icon.png"),
  join(out, "hogarin", "icono.png"),
);
// La raíz lleva a la página de Hogarín (el resto del portfolio no tiene página).
writeFileSync(
  join(out, "index.html"),
  '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=hogarin/"><a href="hogarin/">Hogarín</a>\n',
);
writeFileSync(join(out, ".nojekyll"), "");
console.log(`Página de Hogarín ${version} en ${out}/hogarin/`);
