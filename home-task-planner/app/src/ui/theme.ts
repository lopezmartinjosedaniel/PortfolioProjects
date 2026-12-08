/** Paleta y tipografía del mock design de Hogarín. */
export const colors = {
  background: '#F5F6F2',
  surface: '#FFFFFF',
  ink: '#1C2321',
  inkMuted: '#4A5551',
  textSecondary: '#5B6661',
  border: '#D5DBD8',
  divider: '#E6E9E4',
  track: '#EEF0EC',
  primary: '#2E7D5B',
  primaryDark: '#1F5A41',
  primarySoft: '#E3F1EA',
  ana: '#2E7D5B',
  luis: '#3B5BA9',
  both: '#E3A33B',
  /** Tonos de la vista mes (minutos hechos), de menos a más; un solo tono de verde. */
  shades: ['#DCEFE5', '#B5DEC9', '#7FC3A2', '#3F9A70', '#1F5A41'],
  urgencyLow: '#3FA37A',
  urgencyMid: '#E3A33B',
  urgencyHigh: '#C2410C',
  /** Vacaciones y ausencias en el calendario: neutro, no se confunde con las personas. */
  vacation: '#8E9BAA',
  vacationSoft: '#E9EDF1',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 } as const;

export const radius = { sm: 10, md: 14, lg: 16, pill: 999 } as const;
