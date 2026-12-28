import { fireEvent, render, screen } from '@testing-library/react-native';

import Importar from '@/app/importar';

const mockImport = jest.fn((..._a: unknown[]) => ({ taskIds: ['t1', 't2'], roomIds: [] }));
const mockUndo = jest.fn();
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), push: jest.fn() } }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('expo-file-system/legacy', () => ({ readAsStringAsync: jest.fn() }));
jest.mock('@/lib/useToday', () => ({ useToday: () => '2026-12-28' }));
jest.mock('@/db/hooks', () => ({
  useHousehold: () => ({ household: { id: 'h1', name: 'Casa' }, loaded: true }),
  useRooms: () => [
    { id: 'r-bano', name: 'Baño' },
    { id: 'r-cocina', name: 'Cocina' },
  ],
}));
jest.mock('@/db/importTasks', () => ({
  existingTasks: () => [{ title: 'Fregar los platos', roomId: 'r-cocina' }],
  importTasks: (...a: unknown[]) => mockImport(...a),
  undoImport: (...a: unknown[]) => mockUndo(...a),
}));
jest.mock('@/ui/undoToast', () => ({ showUndo: jest.fn() }));

describe('Importar tareas (0.95, QD1)', () => {
  it('revisa la lista, deja fuera las que ya existen y crea el resto', async () => {
    await render(<Importar />);
    await fireEvent.changeText(
      screen.getByLabelText('Lista de tareas'),
      'Baño: limpiar el váter cada semana\nCocina: fregar los platos\nRegar las plantas cada 3 días',
    );
    await fireEvent.press(screen.getByText('Ver qué entiende'));
    expect(screen.getByText('Fregar los platos · no se creará')).toBeTruthy();
    // El váter y las plantas (sin habitación: la primera).
    expect(screen.getAllByText(/^Baño · /).length).toBe(2);
    await fireEvent.press(screen.getByText('Crear 2 tareas'));
    const items = mockImport.mock.calls[0][1] as { title: string }[];
    expect(items.map((i) => i.title)).toEqual(['Limpiar el váter', 'Regar las plantas']);
  });
});
