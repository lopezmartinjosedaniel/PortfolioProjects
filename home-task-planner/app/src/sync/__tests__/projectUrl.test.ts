import { projectUrl } from '../supabase';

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
  });
});
