import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { DayDetail } from '../calendar/DayDetail';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

function Harness() {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  return (
    <DayDetail
      day="2026-12-20"
      today="2026-12-20"
      done={[]}
      planned={[]}
      routines={[]}
      views={new Map()}
      people={[]}
      collapsed={collapsed}
      onToggle={(k) =>
        setCollapsed((s) => {
          const n = new Set(s);
          if (n.has(k)) n.delete(k);
          else n.add(k);
          return n;
        })
      }
    />
  );
}

describe('Calendario › Semana: apartados plegables (0.51)', () => {
  it('«Hecho» y «Queda» se pliegan y despliegan por separado', async () => {
    await render(<Harness />);
    const hecho = screen.getByRole('button', { name: 'Hecho, 0, 0 min' });
    const queda = screen.getByRole('button', { name: 'Queda, 0, 0 min' });
    expect(screen.getByText('Nada registrado.')).toBeOnTheScreen();
    expect(screen.getByText('Nada previsto.')).toBeOnTheScreen();

    await fireEvent.press(hecho);
    expect(screen.queryByText('Nada registrado.')).toBeNull();
    expect(screen.queryByText('+ Apuntar algo que se hizo')).toBeNull();
    expect(screen.getByText('Nada previsto.')).toBeOnTheScreen();
    expect(hecho).not.toBeExpanded();

    await fireEvent.press(queda);
    expect(screen.queryByText('Nada previsto.')).toBeNull();
    await fireEvent.press(hecho);
    expect(screen.getByText('Nada registrado.')).toBeOnTheScreen();
  });
});
