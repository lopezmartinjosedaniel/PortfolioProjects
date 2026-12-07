import { render, screen } from '@testing-library/react-native';

import { ScreenPlaceholder } from '../ScreenPlaceholder';

describe('ScreenPlaceholder', () => {
  it('muestra título, fase y funcionalidades', async () => {
    await render(
      <ScreenPlaceholder
        title="Hoy"
        subtitle="Lo que toca hoy"
        phase={1}
        features={['Barra de urgencia']}
      />,
    );

    expect(screen.getByRole('header', { name: 'Hoy' })).toBeOnTheScreen();
    expect(screen.getByText('Llega en la fase 1')).toBeOnTheScreen();
    expect(screen.getByText('• Barra de urgencia')).toBeOnTheScreen();
  });
});
