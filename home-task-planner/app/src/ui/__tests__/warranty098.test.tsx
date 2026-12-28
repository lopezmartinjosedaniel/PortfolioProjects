import { fireEvent, render, screen } from '@testing-library/react-native';

import { WarrantyCard } from '@/ui/WarrantyCard';

const mockSeen = jest.fn();
const mockPush = jest.fn();
jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a) } }));
jest.mock('@/db/hooks', () => ({
  useLocalSetting: () => null,
  useAppliances: () => [{ id: 'a1', name: 'Lavadora', warrantyUntil: '2027-04-20' }],
}));
jest.mock('@/db/appliances', () => ({ markWarrantySeen: (...a: unknown[]) => mockSeen(...a) }));

describe('aviso de garantía en Hoy (0.98, MA)', () => {
  it('un mes antes avisa; «Vale» lo quita y «Ver aparato» abre su ficha', async () => {
    await render(<WarrantyCard today="2027-04-01" />);
    expect(screen.getByText('⏳ La garantía de «Lavadora» acaba pronto')).toBeTruthy();
    await fireEvent.press(screen.getByText('Ver aparato'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/aparato', params: { id: 'a1' } });
    await fireEvent.press(screen.getByText('Vale'));
    expect(mockSeen).toHaveBeenCalledWith({}, 'a1', '2027-04-20');
  });

  it('con más de un mes no sale', async () => {
    await render(<WarrantyCard today="2027-02-01" />);
    expect(screen.queryByText(/garantía/)).toBeNull();
  });
});
