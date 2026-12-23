// Icono L2 (0.55): Hogarín, la mascota, sobre crema. El dibujo sale del mismo SVG que usa la
// app (`app/src/domain/mascot.ts`), centrado en su centro visual para que en cualquier máscara
// del launcher (círculo, squircle…) quede en medio y sin tocar los bordes.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const CREAM = '#F4F1EA';
const DARK_BG = '#121614';

// Carga mascot.ts quitando los tipos con Node (≥ 22.6).
function loadMascot() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hogarin-icono-'));
  const src = fs
    .readFileSync(path.join(__dirname, '../../app/src/domain/mascot.ts'), 'utf8')
    .replace(/^import type .*$/m, '');
  fs.writeFileSync(path.join(dir, 'mascot.mts'), src);
  fs.writeFileSync(
    path.join(dir, 'run.mjs'),
    `import * as m from './mascot.mts';
     console.log(JSON.stringify({ happy: m.mascotSvg('happy'), center: m.HOUSE_CENTER, radius: m.HOUSE_RADIUS }));`,
  );
  const out = execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', 'run.mjs'], { cwd: dir });
  return JSON.parse(out.toString());
}

const { happy, center, radius } = loadMascot();
const inner = happy.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');

/**
 * Hogarín en un lienzo cuadrado de `size` px; su radio visual ocupa `fill` del medio lado (con
 * 1 tocaría el borde de un círculo inscrito).
 */
function svg({ size, bg, fill, body = inner }) {
  const half = radius / fill;
  const vb = `${center.x - half} ${center.y - half} ${half * 2} ${half * 2}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${vb}">
    ${bg ? `<rect x="${center.x - half}" y="${center.y - half}" width="${half * 2}" height="${half * 2}" fill="${bg}"/>` : ''}
    ${body}</svg>`;
}

// Monocromo (iconos temáticos de Android 13 y notificaciones): la silueta blanca con los ojos,
// las cejas y el ✓ recortados.
const mono = (() => {
  const house = inner.match(/<path d="([^"]+)" fill="url\(#hgBody\)"/)[1];
  const feet = inner.match(/<rect [^>]*>/g).slice(0, 2).map((r) => r.replace(/fill="[^"]+"/, 'fill="white"')).join('');
  const face = inner.slice(inner.indexOf('fill="url(#hgShine)"/>') + 'fill="url(#hgShine)"/>'.length);
  const black = face
    .replace(/<ellipse [^>]*opacity="[^"]+"\/>/g, '') // sin mofletes: en monocromo serían manchas grises
    .replace(/(fill|stroke)="#(?!FFFFFF)[0-9A-Fa-f]{6}"/g, '$1="black"').replace(/#FFFFFF/g, 'black');
  return `<mask id="mm"><rect x="-100" y="-100" width="300" height="300" fill="white"/>${black}</mask>
    <g mask="url(#mm)">${feet}<path d="${house}" fill="white" stroke="white" stroke-width="7" stroke-linejoin="round"/></g>`;
})();

const OUT = {
  'icon.png': svg({ size: 1024, bg: CREAM, fill: 0.78 }),
  'android-icon-background.png': svg({ size: 1024, bg: CREAM, fill: 0.78, body: '' }),
  // Zona segura del icono adaptable: el círculo central de 66/108. Hogarín llega al 58/108.
  'android-icon-foreground.png': svg({ size: 1024, bg: null, fill: 58 / 108 }),
  'android-icon-monochrome.png': svg({ size: 1024, bg: null, fill: 58 / 108, body: mono }),
  'splash-icon.png': svg({ size: 1024, bg: null, fill: 0.9 }),
  'splash-icon-dark.png': svg({ size: 1024, bg: null, fill: 0.9 }),
  'favicon.png': svg({ size: 48, bg: CREAM, fill: 0.86 }),
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  fs.mkdirSync('out', { recursive: true });
  for (const [name, markup] of Object.entries(OUT)) {
    const size = Number(markup.match(/width="(\d+)"/)[1]);
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
    await page.locator('svg').screenshot({ path: `out/${name}`, omitBackground: true });
  }
  // Vista previa: máscaras del launcher, monocromo, tamaño pequeño y arranque claro y oscuro.
  const b64 = (n) => fs.readFileSync(`out/${n}`).toString('base64');
  const fg = b64('android-icon-foreground.png');
  const tile = (radius, bg, img, px = 180) =>
    `<div style="width:${px}px;height:${px}px;border-radius:${radius};background:${bg};overflow:hidden;display:flex;align-items:center;justify-content:center">
       <img src="data:image/png;base64,${img}" style="width:${px * 1.5}px;height:${px * 1.5}px;flex:none"/></div>`;
  const splash = (bg) =>
    `<div style="width:180px;height:260px;border-radius:18px;background:${bg};display:flex;align-items:center;justify-content:center">
      <img src="data:image/png;base64,${b64('splash-icon.png')}" style="width:110px"/></div>`;
  await page.setViewportSize({ width: 1340, height: 340 });
  await page.setContent(`<html><body style="margin:0;padding:30px;background:#DCD6C8;font-family:sans-serif;display:flex;gap:28px;align-items:flex-start">
    <div>${tile('50%', CREAM, fg)}<p>Círculo</p></div>
    <div>${tile('38px', CREAM, fg)}<p>Squircle</p></div>
    <div>${tile('50%', '#3A4A42', b64('android-icon-monochrome.png'))}<p>Monocromo</p></div>
    <div style="display:flex;flex-direction:column;gap:10px">${tile('50%', CREAM, fg, 48)}${tile('12px', CREAM, fg, 48)}<p>48 px</p></div>
    <div>${splash(CREAM)}<p>Arranque</p></div>
    <div>${splash(DARK_BG)}<p>Arranque oscuro</p></div>
  </body></html>`);
  await page.screenshot({ path: 'out/preview.png' });
  await browser.close();
})();
