import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

import { EMPTY_SELECTION, tapDay } from '@/domain/daySelection';

import { DayPicker } from '../DayPicker';

function Example() {
  const [month, setMonth] = useState('2027-01');
  const [sel, setSel] = useState(EMPTY_SELECTION);
  return (
    <DayPicker
      month={month}
      onMonth={setMonth}
      today="2027-01-04"
      selected={sel.days}
      anchor={sel.anchor}
      onTap={(d) => setSel((s) => tapDay(s, d, 'days'))}
      marked={(d) => (d === '2027-01-20' ? 'vacaciones del hogar' : null)}
    />
  );
}

describe('calendario para marcar días', () => {
  it('marca días sueltos, enseña lo ya apuntado y cambia de mes', async () => {
    await render(<Example />);
    expect(screen.getByText('enero 2027')).toBeOnTheScreen();
    const day = () => screen.getByRole('checkbox', { name: /^Sábado, 9 de enero/ });
    expect(day().props.accessibilityState).toEqual({ checked: false });
    await fireEvent.press(day());
    expect(day().props.accessibilityState).toEqual({ checked: true });
    expect(
      screen.getByRole('checkbox', { name: 'Miércoles, 20 de enero, vacaciones del hogar' }),
    ).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Mes siguiente' }));
    expect(screen.getByText('febrero 2027')).toBeOnTheScreen();
  });
});
