// Iconos de fiesta de la app (0.101, lienzo de UX 36, IC1 A; 0.105, lienzo 44, DF4 B): el logo
// con el objeto de cada disfraz de Hogarín encima (sin el ambiente) y un fondo con el color de la
// fiesta. Genera en assets/festive-icons/, para que el plugin withFestiveIcons los copie a Android:
// - <disfraz>.png: primer plano del icono adaptable (432 × 432, transparente);
// - bg-<disfraz>.png: su fondo (432 × 432, degradado de COSTUME_ICON_BACKGROUND), con los
//   adornos de la fiesta repartidos alrededor del logo (IC5, domain/festiveDecor);
// - legacy-<disfraz>.png: icono clásico (192 × 192).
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
for (const f of ['mascot', 'festive', 'festiveDecor', 'intlDays', 'dates', 'dateNames']) {
  const code = fs.readFileSync(path.join(root, 'src/domain', `${f}.ts`), 'utf8');
  const out = ts.transpileModule(code, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  fs.writeFileSync(path.join(tmp, `${f}.js`), out);
}
const { costumeLayers, COSTUME_ICON_BACKGROUND } = require(path.join(tmp, 'mascot.js'));
const { ALL_COSTUMES } = require(path.join(tmp, 'festive.js'));
const { iconDecor } = require(path.join(tmp, 'festiveDecor.js'));

// El dibujo de la mascota (lienzo de 200) puesto sobre la casa del logo (lienzo de 1024).
const SCALE = 2.26;
const DX = 288;
const DY = 316;
const SIZE = 432;
/** Hasta dónde puede llegar el dibujo desde el centro (zona visible 313, menos margen). */
const SAFE_RADIUS = 300;
/** Punto hacia el que se encoge el objeto (como ANCHOR_AT de domain/mascot). */
const ANCHOR = { roof: [100, 20], chimney: [143, 22], eaves: [100, 40] };
const logo = fs
  .readFileSync(path.join(root, 'assets/android-icon-foreground.png'))
  .toString('base64');

const outDir = path.join(root, 'assets/festive-icons');
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } });
for (const costume of ALL_COSTUMES) {
  const layers = costumeLayers(costume);
  const { under = '', over = '' } = { ...layers, ...layers.icon };

  // El objeto tiene que caber en la zona visible del icono adaptable (círculo de 66 dp de 108,
  // radio 313 en el lienzo de 1024, con margen): si se sale, se encoge hacia su anclaje.
  const [ax, ay] = ANCHOR[layers.anchor];
  let fit = 1;
  let svg = '';
  for (;;) {
    const shrink = `translate(${ax} ${ay}) scale(${fit}) translate(${-ax} ${-ay})`;
    svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 1024 1024">` +
      // Lo de debajo (antifaz, manchas) queda bajo las líneas del logo, como en la mascota.
      `<g transform="translate(${DX} ${DY}) scale(${SCALE})">${under}</g>` +
      `<image href="data:image/png;base64,${logo}" width="1024" height="1024"/>` +
      `<g transform="translate(${DX} ${DY}) scale(${SCALE})"><g transform="${shrink}">${over}</g></g></svg>`;
    await page.setContent(
      `<html><body style="margin:0;background:transparent">${svg}</body></html>`,
    );
    await page
      .locator('svg')
      .screenshot({ path: path.join(outDir, `${costume}.png`), omitBackground: true });
    const reach = await page.evaluate(
      async (src) => {
        const img = new Image();
        img.src = src;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, 256, 256);
        const d = ctx.getImageData(0, 0, 256, 256).data;
        let far = 0;
        for (let i = 0; i < 256 * 256; i++)
          if (d[i * 4 + 3] > 40)
            far = Math.max(
              far,
              Math.hypot((i % 256) * 4 + 2 - 512, Math.floor(i / 256) * 4 + 2 - 512),
            );
        return far;
      },
      `data:image/png;base64,${fs.readFileSync(path.join(outDir, `${costume}.png`)).toString('base64')}`,
    );
    if (reach <= SAFE_RADIUS || fit <= 0.5) break;
    fit = Math.round((fit - 0.04) * 100) / 100;
  }
  // Lo que ocupan el logo y el objeto (rejilla de 8 en el lienzo de 1024): ahí no van adornos.
  const fgData = fs.readFileSync(path.join(outDir, `${costume}.png`)).toString('base64');
  const taken = await page.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, 128, 128);
    const d = ctx.getImageData(0, 0, 128, 128).data;
    const out = [];
    for (let i = 0; i < 128 * 128; i++) out.push(d[i * 4 + 3] > 8 ? 1 : 0);
    return out;
  }, `data:image/png;base64,${fgData}`);
  const free = (x, y, r) => {
    const m = r + 18;
    for (let gy = Math.floor((y - m) / 8); gy <= Math.floor((y + m) / 8); gy++)
      for (let gx = Math.floor((x - m) / 8); gx <= Math.floor((x + m) / 8); gx++) {
        if (gx < 0 || gy < 0 || gx > 127 || gy > 127) continue;
        if (Math.hypot(gx * 8 + 4 - x, gy * 8 + 4 - y) > m) continue;
        if (taken[gy * 128 + gx]) return false;
      }
    return true;
  };
  const decor = iconDecor(costume, free);
  const stops = COSTUME_ICON_BACKGROUND[costume];
  const gradient =
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    stops
      .map((c, i) => `<stop offset="${i / Math.max(1, stops.length - 1)}" stop-color="${c}"/>`)
      .join('') +
    `</linearGradient></defs>`;
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 1024 1024">${gradient}<rect width="1024" height="1024" fill="url(#g)"/>${decor}</svg>`;
  await page.setContent(`<html><body style="margin:0">${bg}</body></html>`);
  await page.locator('svg').screenshot({ path: path.join(outDir, `bg-${costume}.png`) });
  // Icono clásico (Android 7, sin iconos adaptables): fondo y logo, zona visible, esquinas redondas.
  const inner = svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
  const legacy =
    `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="171 171 682 682">` +
    `${gradient.replace('</defs>', '')}<clipPath id="c"><rect x="171" y="171" width="682" height="682" rx="120"/></clipPath></defs>` +
    `<g clip-path="url(#c)"><rect width="1024" height="1024" fill="url(#g)"/>${decor}` +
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
