import {
  appInviteLink,
  deviceInviteLink,
  formatInviteCode,
  inviteLink,
  isDeviceInvite,
  parseInvite,
} from '../invite';

const TOKEN = '0123456789abcdef0123456789abcdef';

describe('invitaciones', () => {
  it('crea y lee el enlace', () => {
    expect(inviteLink(TOKEN)).toBe(
      `https://lopezmartinjosedaniel.github.io/PortfolioProjects/hogarin/#t=${TOKEN}`,
    );
    expect(parseInvite(inviteLink(TOKEN))).toBe(TOKEN);
    // Los enlaces de antes de la 0.88 (con «?t=») siguen valiendo.
    expect(
      parseInvite(`https://lopezmartinjosedaniel.github.io/PortfolioProjects/hogarin/?t=${TOKEN}`),
    ).toBe(TOKEN);
    // Las invitaciones antiguas (hogarin://) siguen valiendo.
    expect(parseInvite(appInviteLink(TOKEN))).toBe(TOKEN);
  });

  it('acepta el código pegado, con espacios o en mayúsculas', () => {
    expect(parseInvite(formatInviteCode(TOKEN))).toBe(TOKEN);
    expect(parseInvite(TOKEN.toUpperCase())).toBe(TOKEN);
    expect(parseInvite(`Únete: hogarin://unirse?t=${TOKEN} gracias`)).toBe(TOKEN);
  });

  it('rechaza lo que no es una invitación', () => {
    expect(parseInvite('hola')).toBeNull();
    expect(parseInvite('0123')).toBeNull();
  });

  it('agrupa el código de 4 en 4', () => {
    expect(formatInviteCode(TOKEN)).toBe('0123 4567 89ab cdef 0123 4567 89ab cdef');
  });

  it('el enlace de otro dispositivo lleva «d=1» y se lee igual (0.111, MD1)', () => {
    const link = deviceInviteLink(TOKEN);
    expect(parseInvite(link)).toBe(TOKEN);
    expect(isDeviceInvite(link)).toBe(true);
    expect(isDeviceInvite(`hogarin://unirse?t=${TOKEN}&d=1`)).toBe(true);
    expect(isDeviceInvite(inviteLink(TOKEN))).toBe(false);
    expect(isDeviceInvite(TOKEN)).toBe(false);
  });
});
