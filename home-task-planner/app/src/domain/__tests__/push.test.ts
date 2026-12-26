import { isSyncPush } from '../push';

describe('aviso push «sincroniza ya»', () => {
  it('lo reconoce venga como venga', () => {
    expect(isSyncPush({ data: { hogarin: 'sync', household: 'h1' } })).toBe(true);
    expect(isSyncPush({ notification: { data: { dataString: '{"hogarin":"sync"}' } } })).toBe(true);
    expect(isSyncPush({ data: { body: { hogarin: 'sync' } } })).toBe(true);
  });
  it('no confunde otras cosas', () => {
    expect(isSyncPush(null)).toBe(false);
    expect(isSyncPush({ data: { kind: 'requests' } })).toBe(false);
    expect(isSyncPush({ actionIdentifier: 'hecha' })).toBe(false);
  });
});
