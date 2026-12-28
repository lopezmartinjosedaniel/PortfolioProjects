import { render, screen } from '@testing-library/react-native';

import { MemberBadge, rowBadge } from '../MemberBadge';

const people = [
  { id: 'd', name: 'Dani', color: '#2E7D5B' },
  { id: 'm', name: 'María', color: '#3F51B5' },
];
const base = {
  doneTodayId: null,
  doneTodayBy: [],
  mode: 'rotation',
  openToAll: false,
  assignedMemberId: 'm',
};

describe('círculo de persona en una fila (0.38.0)', () => {
  it('pendiente: a quien le toca; hecha: quien la hizo', async () => {
    expect(rowBadge(base, people)).toEqual({ name: 'María', color: '#3F51B5' });
    const done = rowBadge({ ...base, doneTodayId: 'c1', doneTodayBy: ['d'] }, people);
    expect(done).toEqual({ name: 'Dani', color: '#2E7D5B', label: 'La hizo Dani' });
    expect(rowBadge({ ...base, doneTodayId: 'c1', doneTodayBy: ['d', 'm'] }, people)).toBe('joint');
    expect(rowBadge(base, [people[0]])).toBeNull();

    await render(<MemberBadge who={done!} />);
    expect(screen.getByLabelText('La hizo Dani')).toBeOnTheScreen();
    expect(screen.getByText('D')).toBeOnTheScreen();
  });
});
