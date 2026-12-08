// Genera la página de descarga de Hogarín (GitHub Pages).
// Uso: node generar.mjs <carpeta de salida> <url del APK> [tamaño en bytes] [commit]
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const [out, apkUrl, size, sha = ''] = process.argv.slice(2);
if (!out || !apkUrl) {
  console.error('Uso: node generar.mjs <salida> <url del APK> [bytes] [commit]');
  process.exit(1);
}

const version = JSON.parse(readFileSync(join(here, '../app/app.json'), 'utf8')).expo.version;
const novedades = JSON.parse(readFileSync(join(here, '../app/novedades.json'), 'utf8'));
if (novedades[0]?.version !== version) {
  console.error(`novedades.json no empieza por la versión ${version} de app.json`);
  process.exit(1);
}

const esc = (s) =>
  String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const mb = size ? ` · ${(Number(size) / 1024 / 1024).toFixed(0)} MB` : '';
const fecha = new Date().toLocaleDateString('es-ES', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'Europe/Madrid',
});

const lista = novedades
  .slice(0, 6)
  .map(
    (n, i) => `
      <details${i === 0 ? ' open' : ''}>
        <summary>${esc(n.version)}${i === 0 ? ' <span class="tag">actual</span>' : ''}</summary>
        <ul>${n.cambios.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>
      </details>`,
  )
  .join('');

const html = readFileSync(join(here, 'plantilla.html'), 'utf8')
  .replaceAll('{{VERSION}}', esc(version))
  .replaceAll('{{APK_URL}}', esc(apkUrl))
  .replaceAll('{{TAMANO}}', esc(mb))
  .replaceAll('{{FECHA}}', esc(fecha))
  .replaceAll('{{COMMIT}}', esc(sha.slice(0, 7)))
  .replaceAll('{{NOVEDADES}}', lista);

mkdirSync(join(out, 'hogarin'), { recursive: true });
writeFileSync(join(out, 'hogarin', 'index.html'), html);
// Lo que consulta la app para avisar de que hay una versión nueva (lib/appUpdate.ts).
writeFileSync(
  join(out, 'hogarin', 'version.json'),
  JSON.stringify({ version, apk: apkUrl, novedades: novedades.slice(0, 10) }, null, 2) + '\n',
);
copyFileSync(join(here, '../app/assets/icon.png'), join(out, 'hogarin', 'icono.png'));
// La raíz lleva a la página de Hogarín (el resto del portfolio no tiene página).
writeFileSync(
  join(out, 'index.html'),
  '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=hogarin/"><a href="hogarin/">Hogarín</a>\n',
);
writeFileSync(join(out, '.nojekyll'), '');
console.log(`Página de Hogarín ${version} en ${out}/hogarin/`);
