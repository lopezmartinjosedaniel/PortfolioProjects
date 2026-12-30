import { fireEvent, render, screen } from '@testing-library/react-native';
import { Share } from 'react-native';

jest.mock('@/db/client', () => ({ db: {} }));
jest.mock('@/db/personalRepo', () => ({ setGroupLink: jest.fn() }));
jest.mock('@/sync/manager', () => ({ syncSoon: jest.fn() }));

// eslint-disable-next-line import/first
import { setGroupLink } from '@/db/personalRepo';

// eslint-disable-next-line import/first
import type { TaskView } from '@/db/views';

// eslint-disable-next-line import/first
import { GroupLinkSheet, GroupShareSheet } from '../GroupChat';
// eslint-disable-next-line import/first
import { TaskRow } from '../TaskRow';

const task: TaskView = {
  id: 't1',
  title: 'Llevar cosas al punto limpio',
  roomId: 'r1',
  roomName: 'Entrada y pasillo',
  frequencyDays: 0,
  intensity: 2,
  estMinutes: 45,
  lastDone: null,
  due: '2026-12-26',
  status: 'today',
  overdueDays: 0,
  urgency: 0.5,
  postponedUntil: null,
  doneTodayId: null,
  mode: 'rotating',
  assignedMemberId: null,
  doneTodayBy: [],
  fixedMemberId: null,
  startDate: '2026-12-01',
  pinnedDate: null,
  pinnedMinutes: null,
  openToAll: false,
  eligibleMemberIds: null,
  afterTaskId: null,
  afterDays: 0,
  afterTitle: null,
  waiting: false,
  recurrence: null,
  oneOff: true,
  dayPart: null,
  wholeHouse: false,
  perRoomMinutes: 45,
} as TaskView;

describe('grupo del hogar (0.79)', () => {
  it('reconoce el enlace pegado y lo guarda', async () => {
    const onClose = jest.fn();
    await render(<GroupLinkSheet visible onClose={onClose} current={null} />);
    await fireEvent.changeText(screen.getByLabelText('Enlace del grupo'), 'hola');
    expect(screen.getByText(/No parece un enlace/)).toBeTruthy();
    await fireEvent.changeText(
      screen.getByLabelText('Enlace del grupo'),
      'Únete a mi grupo: https://chat.whatsapp.com/AbCdEf1234567890XyZ',
    );
    expect(screen.getByText('✓ Grupo de WhatsApp')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Guardar' }));
    expect(setGroupLink).toHaveBeenCalledWith(
      {},
      'https://chat.whatsapp.com/AbCdEf1234567890XyZ',
      expect.any(Date),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('enviar al grupo comparte el texto elegido', async () => {
    const share = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    await render(<GroupShareSheet title="Bajar la basura" link={null} onClose={jest.fn()} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Ya está' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Compartir…' }));
    expect(share).toHaveBeenCalledWith({ message: '✅ «Bajar la basura» hecha. — desde Hogarín' });
  });

  it('el menú de la tarea ofrece «Enviar al grupo…»', async () => {
    const onShare = jest.fn();
    await render(<TaskRow task={task} onToggle={jest.fn()} onShare={onShare} density="compacta" />);
    await fireEvent(
      screen.getAllByRole('button', { name: /^(?!Más opciones).*Llevar cosas/ })[0],
      'longPress',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar al grupo…' }));
    expect(onShare).toHaveBeenCalled();
  });
});
