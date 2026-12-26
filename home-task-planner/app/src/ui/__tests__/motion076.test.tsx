import { fireEvent, render, screen } from '@testing-library/react-native';

import { CHIMNEY_TOP, mascotPoint, mascotSvg } from '@/domain/mascot';

import { lifeOf } from '../AliveMascot';
import { ChimneyLoader } from '../ChimneyLoader';
import { justFinished, SQUASH } from '../check';
import { Button, splitButtonStyle } from '../components';
import { starAngles } from '../DropInMascot';
import { fanRange } from '../MascotFab';
import { loopsAllowed, SHAKE } from '../motion';
import { countAt, firstVisit, resetVisits } from '../reveal';
import { reachedEstimate, ringProgress } from '../TimerRing';
import { Toggle } from '../Toggle';

describe('animaciones de la 0.76', () => {
  it('Hogarín vivo: cada cara hace lo suyo', () => {
    expect(lifeOf('sleepy')).toBe('sleep');
    expect(lifeOf('thinking')).toBe('think');
    expect(lifeOf('worried')).toBe('shiver');
    expect(lifeOf('celebrate')).toBe('hop');
    expect(lifeOf('surprised')).toBe('hop');
    expect(lifeOf('happy')).toBe('breathe');
  });

  it('los bucles se quitan con «Quitar animaciones» o con el ahorro de batería', () => {
    expect(loopsAllowed(false, false)).toBe(true);
    expect(loopsAllowed(true, false)).toBe(false);
    expect(loopsAllowed(false, true)).toBe(false);
  });

  it('sin extras, las zetas no se dibujan (las anima la app) y el lienzo no cambia', () => {
    const withZ = mascotSvg('sleepy');
    const without = mascotSvg('sleepy', false, false, null, { extras: false });
    expect(withZ.length).toBeGreaterThan(without.length);
    expect(withZ.slice(0, 80)).toBe(without.slice(0, 80));
  });

  it('la chimenea cae arriba a la derecha del dibujo', () => {
    const p = mascotPoint(CHIMNEY_TOP.x, CHIMNEY_TOP.y);
    expect(p.x).toBeGreaterThan(0.55);
    expect(p.x).toBeLessThan(0.85);
    expect(p.y).toBeGreaterThan(0);
    expect(p.y).toBeLessThan(0.3);
  });

  it('el indicador de espera se lee como progreso y dice «Hecho» al acabar', async () => {
    const { rerender } = await render(<ChimneyLoader label="Cargando el análisis" />);
    expect(screen.getByRole('progressbar', { name: 'Cargando el análisis' })).toBeTruthy();
    await rerender(<ChimneyLoader label="Cargando el análisis" done />);
    expect(screen.getByRole('progressbar', { name: 'Hecho' })).toBeTruthy();
  });

  it('el temblor del error vuelve a su sitio', () => {
    expect(SHAKE.outputRange[0]).toBe(0);
    expect(SHAKE.outputRange.at(-1)).toBe(0);
    expect(SHAKE.inputRange).toHaveLength(SHAKE.outputRange.length);
  });

  it('logros y estadísticas crecen solo la primera vez', () => {
    resetVisits();
    expect(firstVisit('logros')).toBe(true);
    expect(firstVisit('logros')).toBe(false);
    expect(firstVisit('estadisticas')).toBe(true);
    expect(countAt(120, 0)).toBe(0);
    expect(countAt(120, 0.5)).toBeGreaterThan(60);
    expect(countAt(120, 1)).toBe(120);
    expect(countAt(120, 3)).toBe(120);
  });

  it('el aviso de los pasos sale solo al terminar el último, no al abrir', () => {
    expect(justFinished(null, 3, 3)).toBe(false);
    expect(justFinished(2, 3, 3)).toBe(true);
    expect(justFinished(3, 3, 3)).toBe(false);
    expect(justFinished(1, 2, 3)).toBe(false);
    expect(SQUASH.scaleX).toHaveLength(SQUASH.inputRange.length);
  });

  it('el anillo del cronómetro se llena hasta el estimado y late al cruzarlo', () => {
    expect(ringProgress(0, 10)).toBe(0);
    expect(ringProgress(5 * 60000, 10)).toBeCloseTo(0.5);
    expect(ringProgress(30 * 60000, 10)).toBe(1);
    expect(ringProgress(1000, 0)).toBe(0);
    expect(reachedEstimate(0.98, 1)).toBe(true);
    expect(reachedEstimate(null, 1)).toBe(false);
    expect(reachedEstimate(1, 1)).toBe(false);
  });

  it('el abanico saca las opciones una tras otra', () => {
    const [a0] = fanRange(0);
    const [a1] = fanRange(1);
    expect(a0).toBe(0);
    expect(a1).toBeGreaterThan(a0);
    expect(fanRange(9)[1]).toBeLessThanOrEqual(1);
  });

  it('las estrellas salen en abanico por arriba', () => {
    const angles = starAngles(5);
    expect(angles).toHaveLength(5);
    for (const a of angles) expect(Math.sin((a * Math.PI) / 180)).toBeLessThan(0.01);
  });

  it('el estilo de un botón: el borde va en la cara y el tamaño en la caja', () => {
    expect(splitButtonStyle({ flex: 1, borderWidth: 0 })).toEqual({
      box: { flex: 1 },
      face: { borderWidth: 0 },
    });
  });

  it('el botón principal sigue siendo un botón que se pulsa', async () => {
    const onPress = jest.fn();
    await render(<Button label="Hecha" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Hecha' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('el interruptor propio se lee como interruptor y cambia', async () => {
    const onChange = jest.fn();
    await render(<Toggle value={false} onValueChange={onChange} accessibilityLabel="Juntos" />);
    const sw = screen.getByRole('switch', { name: 'Juntos' });
    expect(sw).not.toBeChecked();
    await fireEvent.press(sw);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});
