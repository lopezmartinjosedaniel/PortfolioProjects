const { chromium } = require('playwright');
const fs = require('fs');

const GREEN = '#2E7D5B';
// Casa con tejado de esquinas redondeadas y un ✓ dentro (viewBox 100×100).
const HOUSE =
  'M45.6 15.6 Q50 12 54.4 15.6 L86.2 41.8 Q89 44.2 89 48 L89 80 Q89 87 82 87 L18 87 Q11 87 11 80 L11 48 Q11 44.2 13.8 41.8 Z';
const CHECK = 'M33 59 L45.5 71 L68 47';

function svg({ size, bg, house, check, scale, cutCheck = false, chimney = true }) {
  const s = scale; // fracción del lienzo que ocupa la casa
  const off = (1 - s) / 2;
  const t = `translate(${off * 100} ${off * 100}) scale(${s})`;
  const chim = chimney ? `<rect x="66" y="17" width="10" height="18" rx="2.5" fill="${house}"/>` : '';
  const body = cutCheck
    ? `<mask id="m"><rect width="100" height="100" fill="white"/><path d="${CHECK}" stroke="black" stroke-width="8.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></mask>
       <g mask="url(#m)">${chim}<path d="${HOUSE}" fill="${house}"/></g>`
    : `${chim}<path d="${HOUSE}" fill="${house}"/>
       <path d="${CHECK}" stroke="${check}" stroke-width="8.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
    ${bg ? `<rect width="100" height="100" fill="${bg}"/>` : ''}
    <g transform="${t}">${body}</g></svg>`;
}

const OUT = {
  'icon.png': svg({ size: 1024, bg: GREEN, house: '#FFFFFF', check: GREEN, scale: 0.7 }),
  'android-icon-background.png': svg({ size: 1024, bg: GREEN, house: GREEN, check: GREEN, scale: 0 }),
  // Zona segura del icono adaptable: el círculo central del 66 %; la casa ocupa el 52 %.
  'android-icon-foreground.png': svg({ size: 1024, bg: null, house: '#FFFFFF', check: GREEN, scale: 0.52 }),
  'android-icon-monochrome.png': svg({ size: 1024, bg: null, house: '#FFFFFF', check: null, scale: 0.52, cutCheck: true }),
  'splash-icon.png': svg({ size: 1024, bg: null, house: GREEN, check: '#FFFFFF', scale: 0.8 }),
  // Arranque en modo oscuro: el verde claro de la paleta oscura y el ✓ del fondo.
  'splash-icon-dark.png': svg({ size: 1024, bg: null, house: '#5BBE8F', check: '#121614', scale: 0.8 }),
  'favicon.png': svg({ size: 48, bg: GREEN, house: '#FFFFFF', check: GREEN, scale: 0.76 }),
  'preview.png': null,
};

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  fs.mkdirSync('out', { recursive: true });
  for (const [name, markup] of Object.entries(OUT)) {
    if (!markup) continue;
    const size = Number(markup.match(/width="(\d+)"/)[1]);
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
    await page.locator('svg').screenshot({ path: `out/${name}`, omitBackground: true });
  }
  // Vista previa: como se vería con máscaras de launcher (círculo y squircle) y en el arranque.
  const fg = fs.readFileSync('out/android-icon-foreground.png').toString('base64');
  const mono = fs.readFileSync('out/android-icon-monochrome.png').toString('base64');
  const splash = fs.readFileSync('out/splash-icon.png').toString('base64');
  const tile = (radius, bg, img) =>
    `<div style="width:180px;height:180px;border-radius:${radius};background:${bg};overflow:hidden;display:flex;align-items:center;justify-content:center">
       <img src="data:image/png;base64,${img}" style="width:270px;height:270px"/></div>`;
  await page.setViewportSize({ width: 1000, height: 330 });
  await page.setContent(`<html><body style="margin:0;padding:30px;background:#ECEFEA;font-family:sans-serif;display:flex;gap:28px;align-items:flex-start">
    <div>${tile('50%', GREEN, fg)}<p>Círculo</p></div>
    <div>${tile('38px', GREEN, fg)}<p>Squircle</p></div>
    <div>${tile('50%', '#3A4A42', mono)}<p>Monocromo (Android 13)</p></div>
    <div style="width:180px;height:260px;border-radius:18px;background:#F5F6F2;display:flex;align-items:center;justify-content:center">
      <img src="data:image/png;base64,${splash}" style="width:110px"/></div><p style="align-self:end">Arranque</p>
  </body></html>`);
  await page.screenshot({ path: 'out/preview.png' });
  await browser.close();
})();
