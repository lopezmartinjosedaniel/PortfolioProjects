import { greeting } from '../greeting';

describe('saludo de Hoy (0.57)', () => {
  it('cambia con la hora', () => {
    expect(greeting(6)).toBe('¡Buenos días!');
    expect(greeting(13)).toBe('¡Buenos días!');
    expect(greeting(14)).toBe('¡Buenas tardes!');
    expect(greeting(20)).toBe('¡Buenas tardes!');
    expect(greeting(21)).toBe('¡Buenas noches!');
    expect(greeting(2)).toBe('¡Buenas noches!');
  });

  it('usa solo el primer nombre', () => {
    expect(greeting(9, 'Ana María')).toBe('¡Buenos días, Ana!');
    expect(greeting(9, '  ')).toBe('¡Buenos días!');
    expect(greeting(9, null)).toBe('¡Buenos días!');
  });
});
