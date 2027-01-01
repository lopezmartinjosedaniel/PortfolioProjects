import { keyBytes, webPushState, webPushToken } from '../webPush';

describe('avisos web (0.114, PL7 A)', () => {
  it('guarda la dirección del servicio de avisos con su prefijo', () => {
    expect(webPushToken('https://fcm.googleapis.com/fcm/send/abc')).toBe(
      'webpush:https://fcm.googleapis.com/fcm/send/abc',
    );
  });

  it('convierte la clave pública base64url en bytes', () => {
    expect(Array.from(keyBytes('BAEC_w'))).toEqual([4, 1, 2, 255]);
  });

  it('en Android no se ofrecen avisos del navegador', () => {
    expect(webPushState()).toBe('unsupported');
  });
});
