// Icono y arranque con el logo L3 (0.74): la casa y el ✓ en una sola línea blanca sobre verde
// (LG4), y el monocromo sin ojos y con trazo grueso para los avisos y los iconos temáticos (LG5).
// El dibujo sale del mismo SVG que usa la app (`app/src/domain/logo.ts`).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');

const GREEN = '#2E7D5B';
const DARK_BG = '#121614';
const LEAF = '#5CC492';

// Carga logo.ts quitando los tipos con Node (≥ 22.6).
function loadLogo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hogarin-icono-'));
  fs.copyFileSync(path.join(__dirname, '../../app/src/domain/logo.ts'), path.join(dir, 'logo.mts'));
  fs.copyFileSync(path.join(__dirname, '../../app/src/domain/wordmark.ts'), path.join(dir, 'wordmark.mts'));
  fs.writeFileSync(
    path.join(dir, 'run.mjs'),
    `import * as l from './logo.mts'; import * as w from './wordmark.mts';
     console.log(JSON.stringify({ center: l.LOGO_CENTER, half: l.LOGO_HALF,
       eyes: l.logoMarkup({ color: '__C__', stroke: 12 }), mono: l.logoMarkup({ color: '__C__', stroke: 16, eyes: false }),
       word: w.wordmarkSvg('__C__'), ratio: w.WORDMARK_RATIO }));`,
  );
  const out = execFileSync(process.execPath, ['--experimental-strip-types', '--no-warnings', 'run.mjs'], { cwd: dir });
  return JSON.parse(out.toString());
}

const logo = loadLogo();
const paint = (markup, color) => markup.replaceAll('__C__', color);

/** El logo en un lienzo cuadrado de `size` px; su medio lado ocupa `fill` del medio lado. */
function svg({ size, bg, fill, body }) {
  const half = logo.half / fill;
  const { x, y } = logo.center;
  const vb = `${x - half} ${y - half} ${half * 2} ${half * 2}`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${vb}">
    ${bg ? `<rect x="${x - half}" y="${y - half}" width="${half * 2}" height="${half * 2}" fill="${bg}"/>` : ''}
    ${body ?? ''}</svg>`;
}

/**
 * Arranque: el símbolo y debajo el nombre con el ✓ en la í (LG3), en un cuadrado transparente.
 * Desde Android 12 el sistema recorta el icono del arranque a un círculo de 2/3 del cuadrado
 * (0.116.1): todo va escalado por SPLASH_SCALE para quedar dentro, con margen.
 */
const SPLASH_SCALE = 0.6;
function splash(mark, text) {
  const k = SPLASH_SCALE;
  const h = Math.round(230 * k);
  return `<div style="width:1024px;height:1024px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${Math.round(24 * k)}px">
    ${svg({ size: Math.round(520 * k), bg: null, fill: 0.92, body: paint(logo.mono, mark) })}
    ${paint(logo.word, text).replace('<svg ', `<svg width="${Math.round(h * logo.ratio)}" height="${h}" `)}</div>`;
}

const OUT = {
  // Sin ojos, igual que el monocromo (02-01-2027; también el arranque): el icono es la casa y el ✓; los ojos quedan para la mascota.
  'icon.png': svg({ size: 1024, bg: GREEN, fill: 0.62, body: paint(logo.mono, '#FFFFFF') }),
  'android-icon-background.png': svg({ size: 1024, bg: GREEN, fill: 0.62 }),
  // Zona segura del icono adaptable: el círculo central de 66/108. El logo llega al 56/108.
  'android-icon-foreground.png': svg({ size: 1024, bg: null, fill: 40 / 108, body: paint(logo.mono, '#FFFFFF') }),
  'android-icon-monochrome.png': svg({ size: 1024, bg: null, fill: 40 / 108, body: paint(logo.mono, '#FFFFFF') }),
  'splash-icon.png': splash('#FFFFFF', '#FFFFFF'),
  'splash-icon-dark.png': splash(LEAF, '#E7ECEA'),
  'favicon.png': svg({ size: 48, bg: GREEN, fill: 0.72, body: paint(logo.mono, '#FFFFFF') }),
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  fs.mkdirSync('out', { recursive: true });
  for (const [name, markup] of Object.entries(OUT)) {
    const size = name === 'favicon.png' ? 48 : 1024;
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
    await page.locator('body > *').first().screenshot({ path: `out/${name}`, omitBackground: true });
  }
  // Vista previa: máscaras del launcher, monocromo, tamaño pequeño y arranque claro y oscuro.
  const b64 = (n) => fs.readFileSync(`out/${n}`).toString('base64');
  const fg = b64('android-icon-foreground.png');
  const tile = (radius, bg, img, px = 180) =>
    `<div style="width:${px}px;height:${px}px;border-radius:${radius};background:${bg};overflow:hidden;display:flex;align-items:center;justify-content:center">
       <img src="data:image/png;base64,${img}" style="width:${px * 1.5}px;height:${px * 1.5}px;flex:none"/></div>`;
  const shot = (bg, img) =>
    `<div style="width:180px;height:320px;border-radius:18px;background:${bg};display:flex;align-items:center;justify-content:center">
      <img src="data:image/png;base64,${b64(img)}" style="width:150px"/></div>`;
  await page.setViewportSize({ width: 1340, height: 400 });
  await page.setContent(`<html><body style="margin:0;padding:30px;background:#DCD6C8;font-family:sans-serif;display:flex;gap:28px;align-items:flex-start">
    <div>${tile('50%', GREEN, fg)}<p>Círculo</p></div>
    <div>${tile('38px', GREEN, fg)}<p>Squircle</p></div>
    <div>${tile('50%', '#3A4A42', b64('android-icon-monochrome.png'))}<p>Monocromo</p></div>
    <div style="display:flex;flex-direction:column;gap:10px">${tile('50%', GREEN, fg, 48)}${tile('12px', GREEN, fg, 48)}<p>48 px</p></div>
    <div>${shot(GREEN, 'splash-icon.png')}<p>Arranque</p></div>
    <div>${shot(DARK_BG, 'splash-icon-dark.png')}<p>Arranque oscuro</p></div>
  </body></html>`);
  await page.screenshot({ path: 'out/preview.png' });
  await browser.close();
})();
