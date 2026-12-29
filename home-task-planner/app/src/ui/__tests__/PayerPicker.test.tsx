// 0.102 · «¿Quién pagó?» con varias personas y cuentas conjuntas (lienzo 40).
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import type { JointAccount, PayerState } from '@/domain/jointAccounts';

import { PayerPicker } from '../PayerPicker';

const members = [
  { id: 'ana', name: 'Ana' },
  { id: 'sam', name: 'Sam' },
  { id: 'leo', name: 'Leo' },
];
const pareja: JointAccount = {
  id: 'c1',
  name: 'Cuenta de Ana y Sam',
  memberIds: ['ana', 'sam'],
  percents: null,
};

function Harness(props: {
  initial: PayerState;
  accounts?: JointAccount[];
  onCreate?: (ids: string[], name: string) => string | null;
  canCreate?: (ids: string[]) => boolean;
}) {
  const [state, setState] = useState(props.initial);
  return (
    <PayerPicker
      state={state}
      onChange={setState}
      cents={4000}
      members={members}
      accounts={props.accounts ?? []}
      onCreateAccount={props.onCreate}
      canCreate={props.canCreate}
    />
  );
}

describe('PayerPicker', () => {
  it('varias personas: a partes iguales y se puede ajustar', async () => {
    await render(<Harness initial={{ keys: ['m:ana'], amounts: null }} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Sam' }));
    expect(screen.getByText('Ana 20,00 € · Sam 20,00 €')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Ajustar importes' }));
    await fireEvent.changeText(screen.getByLabelText('Importe de Ana en euros'), '25');
    expect(screen.getByText('Suma 45,00 € de 40,00 €.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Importe de Sam en euros'), '15');
    expect(screen.getByText('Suma 40,00 €. Cuadra.')).toBeTruthy();
  });

  it('la cuenta conjunta sale primero y reparte entre sus titulares', async () => {
    await render(<Harness initial={{ keys: ['a:c1'], amounts: null }} accounts={[pareja]} />);
    expect(screen.getByText('Ana 20,00 € · Sam 20,00 €')).toBeTruthy();
  });

  it('«+ Cuenta conjunta» pide dos titulares y respeta quién puede crearla', async () => {
    const onCreate = jest.fn(() => 'nueva');
    await render(
      <Harness
        initial={{ keys: ['m:ana'], amounts: null }}
        onCreate={onCreate}
        canCreate={(ids) => ids.includes('ana')}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: '+ Cuenta conjunta' }));
    expect(screen.getByText('Marca primero a sus titulares: dos personas o más.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Sam' }));
    await fireEvent.press(screen.getByRole('button', { name: '+ Cuenta conjunta' }));
    expect(screen.getByLabelText('Nombre de la cuenta conjunta').props.value).toBe(
      'Cuenta de Ana y Sam',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(onCreate).toHaveBeenCalledWith(['ana', 'sam'], 'Cuenta de Ana y Sam');
  });

  it('no deja crear una cuenta ajena a quien no administra', async () => {
    await render(
      <Harness
        initial={{ keys: ['m:sam', 'm:leo'], amounts: null }}
        onCreate={() => null}
        canCreate={(ids) => ids.includes('ana')}
      />,
    );
    await fireEvent.press(screen.getByRole('button', { name: '+ Cuenta conjunta' }));
    expect(screen.getByText('La crean sus titulares o quien administra el hogar.')).toBeTruthy();
  });
});
