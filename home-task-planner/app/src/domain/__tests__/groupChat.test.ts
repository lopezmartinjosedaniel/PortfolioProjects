import { parseGroupLink, shareTemplates } from '../groupChat';

describe('grupo del hogar (0.79)', () => {
  it('reconoce los enlaces de WhatsApp, Telegram y Signal dentro de una frase', () => {
    expect(
      parseGroupLink(
        'Sigue este enlace para unirte a mi grupo de WhatsApp: https://chat.whatsapp.com/AbCdEf1234567890XyZ',
      ),
    ).toEqual({ app: 'whatsapp', url: 'https://chat.whatsapp.com/AbCdEf1234567890XyZ' });
    expect(parseGroupLink('https://t.me/+AbCdEf123456_x')?.app).toBe('telegram');
    expect(parseGroupLink('https://t.me/joinchat/AbCdEf123456')?.app).toBe('telegram');
    expect(parseGroupLink('https://signal.group/#CjQKIAbCdEfGhIjKlMnOpQrSt')?.app).toBe('signal');
  });

  it('pasa http a https', () => {
    expect(parseGroupLink('http://chat.whatsapp.com/AbCdEf1234567890')?.url).toBe(
      'https://chat.whatsapp.com/AbCdEf1234567890',
    );
  });

  it('rechaza otros enlaces y dominios parecidos', () => {
    expect(parseGroupLink(null)).toBeNull();
    expect(parseGroupLink('hola')).toBeNull();
    expect(parseGroupLink('https://example.com/chat.whatsapp.com/AbCdEf1234567890')).toBeNull();
    expect(parseGroupLink('https://chat.whatsapp.com.evil.io/AbCdEf1234567890')).toBeNull();
  });

  it('tres textos con el nombre de la tarea', () => {
    const t = shareTemplates('Bajar la basura');
    expect(t.map((x) => x.label)).toEqual(['¿Alguien puede?', 'Ya está', 'Voy ahora']);
    t.forEach((x) => expect(x.text).toContain('«Bajar la basura»'));
  });
});
