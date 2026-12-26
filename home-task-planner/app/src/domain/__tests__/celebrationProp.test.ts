import { celebrationProp, propForTask } from '../celebrationProp';

describe('Pose al celebrar según la tarea (0.74)', () => {
  it('reconoce las tareas habituales, también con tildes', () => {
    expect(propForTask('Barrer la cocina')).toBe('broom');
    expect(propForTask('Fregar el suelo')).toBe('broom');
    expect(propForTask('Regar las plantas')).toBe('wateringCan');
    expect(propForTask('Preparar el menú')).toBe('chefHat');
    expect(propForTask('Fregar los platos')).toBe('gloves');
    expect(propForTask('Limpiar el baño')).toBe('gloves');
    expect(propForTask('Poner una lavadora')).toBe('basket');
    expect(propForTask('Hacer la cama')).toBeNull();
    // Palabra entera: «tender» sí, «entender» no.
    expect(propForTask('Entender la factura')).toBeNull();
  });

  it('usa la última hecha que encaje', () => {
    expect(celebrationProp([{ title: 'Regar' }, { title: 'Hacer la cama' }])).toBe('wateringCan');
    expect(celebrationProp([{ title: 'Regar' }, { title: 'Tender la ropa' }])).toBe('basket');
    expect(celebrationProp([{ title: 'Hacer la cama' }])).toBeNull();
    expect(celebrationProp([])).toBeNull();
  });
});
