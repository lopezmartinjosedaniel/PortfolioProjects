import { fireEvent, render, screen } from '@testing-library/react-native';

import { DoneEditor } from '../DoneEditor';

const people = [
  { id: 'a', name: 'Ana' },
  { id: 'l', name: 'Luis' },
];

describe('editar una tarea hecha (0.37.1)', () => {
  it('«Guardar cambios» solo se activa al cambiar algo y guarda lo marcado', async () => {
    const onSave = jest.fn();
    await render(
      <DoneEditor
        people={people}
        meId="a"
        saved={{ memberIds: ['a'], minutes: 20 }}
        onSave={onSave}
      />,
    );
    const save = () => screen.getByRole('button', { name: 'Guardar cambios' });
    expect(save()).toBeDisabled();

    await fireEvent.press(screen.getByRole('button', { name: 'Luis' }));
    expect(screen.getByText('Sin guardar: la hizo ti y Luis')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Ana (tú)' }));
    await fireEvent.press(screen.getByLabelText('Cinco minutos más'));
    expect(screen.getByText('Sin guardar: la hizo Luis · 25 min')).toBeOnTheScreen();
    expect(save()).toBeEnabled();
    await fireEvent.press(save());
    expect(onSave).toHaveBeenCalledWith({ memberIds: ['l'], minutes: 25 });
  });

  it('sin nadie marcado no deja guardar, y «Descartar» vuelve a lo guardado', async () => {
    const onSave = jest.fn();
    await render(
      <DoneEditor
        people={people}
        meId="a"
        saved={{ memberIds: ['a'] }}
        notice="Cambios guardados."
        onSave={onSave}
      />,
    );
    expect(screen.getByText('Cambios guardados.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Ana (tú)' }));
    expect(screen.getByText('Marca al menos a una persona.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Descartar' }));
    expect(screen.queryByText(/Sin guardar/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Ana (tú)' })).toBeSelected();
  });
});
