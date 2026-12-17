import { searchTasks } from '../search';

const items = [
  { id: '1', title: 'Fregar los platos', roomName: 'Cocina', steps: [] },
  { id: '2', title: 'Limpiar el baño', roomName: 'Baño', steps: ['Espejo', 'Lavabo', 'Ducha'] },
  { id: '3', title: 'Limpiar la nevera', roomName: 'Cocina', steps: ['Tirar lo caducado'] },
  { id: '4', title: 'Cambiar las toallas', roomName: 'Baño', steps: [] },
  { id: '5', title: 'Barrer', roomName: 'Salón', steps: [] },
];
const ids = (q: string) => searchTasks(q, items).map((h) => h.item.id);

describe('buscar tareas (0.40)', () => {
  it('sin tildes ni mayúsculas, primero lo que empieza igual', () => {
    expect(ids('LIMPIAR')).toEqual(['2', '3']);
    expect(ids('bano')).toEqual(['2', '4']);
    expect(ids('')).toEqual([]);
    expect(ids('   ')).toEqual([]);
  });

  it('encuentra por habitación y por paso, y dice dónde', () => {
    const cocina = searchTasks('cocina', items);
    expect(cocina.map((h) => [h.item.id, h.field])).toEqual([
      ['1', 'room'],
      ['3', 'room'],
    ]);
    const espejo = searchTasks('espejo', items);
    expect(espejo).toEqual([{ item: items[1], field: 'step', step: 'Espejo' }]);
    expect(ids('caducado')).toEqual(['3']);
  });

  it('todas las palabras tienen que aparecer', () => {
    expect(ids('limpiar cocina')).toEqual(['3']);
    expect(ids('platos baño')).toEqual([]);
    expect(ids('barrer')).toEqual(['5']);
  });
});
