import { guessCategory } from '../categories';
import { ROOM_TEMPLATES } from '../templates';

describe('tipo de tarea (0.84)', () => {
  it.each([
    ['Poner una lavadora', 'ropa'],
    ['Tender y recoger la ropa', 'ropa'],
    ['Fregar los platos', 'cocina'],
    ['Limpiar la nevera', 'cocina'],
    ['Limpiar el baño', 'limpieza'],
    ['Fregar el suelo', 'limpieza'],
    ['Sacar la basura', 'orden'],
    ['Hacer la cama', 'orden'],
    ['Regar las plantas', 'exterior'],
    ['Barrer la terraza', 'exterior'],
    ['Hacer la compra', 'compras'],
    ['Sacar al perro', 'mascotas'],
    ['Cambiar el filtro de la campana', 'mantenimiento'],
  ])('«%s» es %s', (title, cat) => expect(guessCategory(title)).toBe(cat));

  it('todas las plantillas tienen tipo', () => {
    for (const room of ROOM_TEMPLATES)
      for (const t of room.tasks)
        expect([t.title, guessCategory(t.title)]).not.toEqual([t.title, null]);
  });

  it('lo desconocido no tiene tipo', () => expect(guessCategory('Llamar a la abuela')).toBeNull());
});
