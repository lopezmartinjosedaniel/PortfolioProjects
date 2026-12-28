#!/usr/bin/env node
// Licencias de las dependencias de producción (0.90.5; docs/uso-comercial.md).
//
//   node scripts/licencias.mjs              comprueba que todas tienen una licencia permitida
//   node scripts/licencias.mjs <salida.json> además escribe el inventario con sus textos
//
// Se mira el árbol de producción de app/package-lock.json (más de lo que acaba en el APK, que es
// lo prudente). Una licencia que no está en PERMITIDAS, o que falta, hace fallar la CI: copyleft
// fuerte (GPL, AGPL, SSPL…) obligaría a publicar el código de la app con su misma licencia.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const app = join(dirname(fileURLToPath(import.meta.url)), '..', 'app');
const PERMITIDAS = new Set([
  'MIT', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'Apache-2.0', 'Unlicense', 'CC0-1.0',
  'BlueOak-1.0.0', 'Python-2.0', 'CC-BY-4.0',
  // Copyleft por archivo: se puede usar sin cambiar esos archivos (si se cambian, se publican).
  'MPL-2.0',
]);

/** «(MIT OR Apache-2.0)» vale si alguna lo vale; «A AND B», si lo valen todas. */
export function permitida(expr) {
  if (!expr || typeof expr !== 'string') return false;
  const e = expr.trim().replace(/^\((.*)\)$/, '$1');
  if (/ OR /i.test(e)) return e.split(/ OR /i).some(permitida);
  if (/ AND /i.test(e)) return e.split(/ AND /i).every(permitida);
  return PERMITIDAS.has(e.replace(/[()]/g, '').trim());
}

const lock = JSON.parse(readFileSync(join(app, 'package-lock.json'), 'utf8'));
const paquetes = Object.entries(lock.packages)
  .filter(([path, p]) => path && !p.dev)
  .map(([path, p]) => ({ path, name: path.replace(/^.*node_modules\//, ''), version: p.version, license: p.license }));

const malas = paquetes.filter((p) => !permitida(p.license));
if (malas.length) {
  for (const p of malas) console.error(`  ✗ ${p.name}@${p.version}: ${p.license ?? 'sin licencia'}`);
  console.error(`FALLA: ${malas.length} dependencia(s) sin una licencia permitida.`);
  process.exit(1);
}
console.log(`Licencias: las ${paquetes.length} dependencias de producción tienen una licencia permitida.`);

const salida = process.argv[2];
if (salida) {
  const textos = {};
  const lista = [];
  const vistos = new Set();
  for (const p of paquetes) {
    const clave = `${p.name}@${p.version}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const dir = join(app, p.path);
    const archivo = existsSync(dir)
      ? readdirSync(dir).find((f) => /^(licen[cs]e|copying|notice)(\.|$)/i.test(f))
      : undefined;
    let hash = null;
    if (archivo) {
      const texto = readFileSync(join(dir, archivo), 'utf8').trim();
      hash = createHash('sha256').update(texto).digest('hex').slice(0, 16);
      textos[hash] = texto;
    }
    lista.push({ name: p.name, version: p.version, license: p.license, text: hash });
  }
  lista.sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(salida, JSON.stringify({ packages: lista, texts: textos }));
  const sin = lista.filter((p) => !p.text).length;
  console.log(`Inventario: ${lista.length} paquetes, ${Object.keys(textos).length} textos distintos, ${sin} sin archivo de licencia (se usa el nombre de la licencia).`);
}
