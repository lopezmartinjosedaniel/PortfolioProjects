import { canRemove, deviceLine } from '../devices';

describe('tus dispositivos (0.111, MD1 A)', () => {
  const today = '2027-05-06';
  it('describe este dispositivo, el principal y cuándo se conectó cada uno', () => {
    expect(deviceLine({ label: 'Pixel 8', seen_on: today, main: true, this: true }, today)).toEqual(
      {
        title: 'Pixel 8',
        sub: 'Este · principal, con el código de recuperación · conectado ahora',
      },
    );
    expect(
      deviceLine({ label: null, seen_on: '2027-05-05', main: false, this: false }, today),
    ).toEqual({ title: 'Otro dispositivo', sub: 'Se conectó ayer' });
    expect(deviceLine({ label: ' ', seen_on: null, main: true, this: false }, today).title).toBe(
      'Dispositivo principal',
    );
  });

  it('este no se quita; el principal, solo desde otro', () => {
    const base = { label: null, seen_on: null };
    expect(canRemove({ ...base, main: false, this: true }, false)).toBe(false);
    expect(canRemove({ ...base, main: true, this: false }, false)).toBe(true);
    expect(canRemove({ ...base, main: false, this: false }, true)).toBe(true);
    expect(canRemove({ ...base, main: true, this: false }, true)).toBe(false);
  });
});
