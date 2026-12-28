import { isPublicKey, projectUrl } from '../supabase';

jest.mock('@supabase/supabase-js', () => ({ createClient: jest.fn() }));
jest.mock('react-native-url-polyfill/auto', () => ({}));
jest.mock('expo-sqlite/localStorage/install', () => ({}));

describe('projectUrl', () => {
  it.each([
    ['https://abc.supabase.co', 'https://abc.supabase.co'],
    ['https://abc.supabase.co/', 'https://abc.supabase.co'],
    ['https://abc.supabase.co/rest/v1/', 'https://abc.supabase.co'],
    ['  https://abc.supabase.co  ', 'https://abc.supabase.co'],
  ])('%s → %s', (raw, expected) => {
    expect(projectUrl(raw)).toBe(expected);
  });

  it('sin URL válida no hay sincronización', () => {
    expect(projectUrl(undefined)).toBeUndefined();
    expect(projectUrl('abc.supabase.co')).toBeUndefined();
    expect(projectUrl('http://abc.supabase.co')).toBeUndefined();
  });
});

const jwt = (payload: object) =>
  `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify(payload)).toString('base64url')}.firma`;

describe('isPublicKey', () => {
  it('acepta la clave pública y rechaza la de servicio', () => {
    expect(isPublicKey(jwt({ role: 'anon', iss: 'supabase' }))).toBe(true);
    expect(isPublicKey('sb_publishable_abc123')).toBe(true);
    expect(isPublicKey(jwt({ role: 'service_role' }))).toBe(false);
    expect(isPublicKey('sb_secret_abc123')).toBe(false);
    expect(isPublicKey('no-es-una-clave')).toBe(false);
  });
});
