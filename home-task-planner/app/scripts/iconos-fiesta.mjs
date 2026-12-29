// Iconos de fiesta de la app (0.101, lienzo de UX 36, IC1 A): el logo con el objeto de cada
// disfraz de Hogarín encima. Genera assets/festive-icons/<disfraz>.png (primer plano del icono
// adaptable, 432 × 432, transparente) y legacy-<disfraz>.png (icono clásico, 192 × 192), que el plugin withFestiveIcons copia a Android.
//
// Solo hace falta al cambiar un disfraz o el logo: `node scripts/iconos-fiesta.mjs` desde app/.
// Necesita Playwright con Chromium (no es dependencia de la app).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import os from 'node:os';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'iconos-'));
for (const f of ['mascot', 'festive', 'dates', 'dateNames']) {
  const code = fs.readFileSync(path.join(root, 'src/domain', `${f}.ts`), 'utf8');
  const out = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  fs.writeFileSync(path.join(tmp, `${f}.js`), out);
}
const { costumeLayers } = require(path.join(tmp, 'mascot.js'));
const { ALL_COSTUMES } = require(path.join(tmp, 'festive.js'));

// El dibujo de la mascota (lienzo de 200) puesto sobre la casa del logo (lienzo de 1024).
const SCALE = 2.26;
const DX = 288;
const DY = 316;
const SIZE = 432;
const back = fs
  .readFileSync(path.join(root, 'assets/android-icon-background.png'))
  .toString('base64');
const logo = fs
  .readFileSync(path.join(root, 'assets/android-icon-foreground.png'))
  .toString('base64');

const outDir = path.join(root, 'assets/festive-icons');
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
for (const costume of ALL_COSTUMES) {
  const { under = '', over = '' } = costumeLayers(costume);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 1024 1024">` +
    // Lo de debajo (antifaz, manchas) queda bajo las líneas del logo, como en la mascota.
    `<g transform="translate(${DX} ${DY}) scale(${SCALE})">${under}</g>` +
    `<image href="data:image/png;base64,${logo}" width="1024" height="1024"/>` +
    `<g transform="translate(${DX} ${DY}) scale(${SCALE})">${over}</g></svg>`;
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page
    .locator('svg')
    .screenshot({ path: path.join(outDir, `${costume}.png`), omitBackground: true });
  // Icono clásico (Android 7, sin iconos adaptables): fondo y logo, zona visible, esquinas redondas.
  const inner = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
  const legacy =
    `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="171 171 682 682">` +
    `<defs><clipPath id="c"><rect x="171" y="171" width="682" height="682" rx="120"/></clipPath></defs>` +
    `<g clip-path="url(#c)"><image href="data:image/png;base64,${back}" width="1024" height="1024"/>` +
    `${inner}</g></svg>`;
  await page.setViewportSize({ width: 192, height: 192 });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${legacy}</body></html>`,
  );
  await page
    .locator('svg')
    .screenshot({ path: path.join(outDir, `legacy-${costume}.png`), omitBackground: true });
  await page.setViewportSize({ width: SIZE, height: SIZE });
}
await browser.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${ALL_COSTUMES.length} iconos en assets/festive-icons/`);
