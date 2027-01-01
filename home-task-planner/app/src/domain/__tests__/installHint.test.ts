import { isAppleMobile, needsInstallHint } from '../installHint';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_AS_MAC =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
const ANDROID =
  'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';

describe('añadir a la pantalla de inicio en el iPhone (0.113, PL5 B)', () => {
  it('reconoce iPhone y iPad (también el iPad que dice ser un Mac)', () => {
    expect(isAppleMobile(IPHONE)).toBe(true);
    expect(isAppleMobile(IPAD_AS_MAC, 5)).toBe(true);
    expect(isAppleMobile(IPAD_AS_MAC, 0)).toBe(false);
    expect(isAppleMobile(ANDROID, 5)).toBe(false);
  });

  it('solo lo pide si aún no está en la pantalla de inicio', () => {
    expect(needsInstallHint({ ua: IPHONE, maxTouchPoints: 5, standalone: false })).toBe(true);
    expect(needsInstallHint({ ua: IPHONE, maxTouchPoints: 5, standalone: true })).toBe(false);
    expect(needsInstallHint({ ua: ANDROID, maxTouchPoints: 5, standalone: false })).toBe(false);
  });
});
