import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { askCalendarPermission } from '@/calendar/device';
import {
  holidayCalendarOptions,
  refreshHolidays,
  type HolidayCalendarOption,
} from '@/calendar/holidays';
import { db } from '@/db/client';
import { deviceCountry, readFestiveSettings } from '@/db/festiveSettings';
import { useLocalSetting } from '@/db/hooks';
import { setLocal } from '@/db/personalRepo';
import {
  COUNTRY_NAMES,
  FESTIVALS,
  FESTIVALS_KEY,
  FESTIVAL_GROUPS,
  FESTIVE_ICON_KEY,
  FESTIVE_KEY,
  HOLIDAY_CALENDAR_KEY,
  HOLIDAY_SOURCE_KEY,
  anyIntlDay,
  festiveHelp,
  formatFestivals,
  parseFestivals,
  parseHolidaySource,
  setIntlDays,
  type FestivalId,
  type HolidaySource,
} from '@/domain/festive';
import { canSwitchIcon } from '@/lib/festiveIcon';
import { useToday } from '@/lib/useToday';
import { Card, Chip, FieldLabel, SectionTitle } from '@/ui/components';
import { Mascot } from '@/ui/Mascot';
import { Toggle } from '@/ui/Toggle';
import { colors, spacing } from '@/ui/theme';

/**
 * Ajustes › Disfraces en fiestas (0.101, lienzo de UX 36, SB5 e IC1–IC2): de dónde salen los
 * festivos, qué otras fiestas celebrar (ninguna marcada de entrada) y si el icono de la app
 * también se disfraza (apagado de entrada).
 */
export default function Fiestas() {
  const today = useToday();
  const on = useLocalSetting(FESTIVE_KEY) !== 'off';
  const source = parseHolidaySource(useLocalSetting(HOLIDAY_SOURCE_KEY));
  const festivals = parseFestivals(useLocalSetting(FESTIVALS_KEY));
  const calendarId = useLocalSetting(HOLIDAY_CALENDAR_KEY);
  const iconOn = useLocalSetting(FESTIVE_ICON_KEY) === '1';
  const [calendars, setCalendars] = useState<HolidayCalendarOption[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const country = deviceCountry();
  const countryName = country ? COUNTRY_NAMES[country] : undefined;
  const settings = readFestiveSettings(db);

  useEffect(() => {
    if (source !== 'calendar') return;
    void holidayCalendarOptions().then(setCalendars);
  }, [source]);

  const chooseSource = async (next: HolidaySource) => {
    setNotice(null);
    if (next === 'calendar' && !(await askCalendarPermission())) {
      setNotice('Sin permiso de calendario se usan los festivos del país del móvil.');
    }
    setLocal(db, HOLIDAY_SOURCE_KEY, next === 'country' ? null : next);
    if (next === 'calendar') {
      const found = await holidayCalendarOptions();
      setCalendars(found);
      if (found && found.length === 0) {
        setNotice(
          'No hay un calendario de festivos en el móvil: se usan los del país. Puedes añadir uno en tu app de calendario.',
        );
      }
      await refreshHolidays(today, true);
    }
  };

  const chooseCalendar = async (id: string) => {
    setLocal(db, HOLIDAY_CALENDAR_KEY, id);
    await refreshHolidays(today, true);
  };

  const toggleFestival = (id: FestivalId) => {
    const next = new Set(festivals);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setLocal(db, FESTIVALS_KEY, formatFestivals(next));
  };

  const intlOn = anyIntlDay(festivals);

  return (
    <ScrollView contentContainerStyle={styles.page}>
      <Card>
        <View style={styles.row}>
          <Mascot expression="happy" size={56} />
          <View style={{ flex: 1, gap: 2 }}>
            <FieldLabel>Disfraces en fiestas</FieldLabel>
            <Text style={styles.help}>
              {on ? festiveHelp(today, settings) : 'Hogarín no se disfraza.'}
            </Text>
          </View>
          <Toggle
            accessibilityLabel="Disfraces de Hogarín en fiestas"
            value={on}
            onValueChange={(v) => setLocal(db, FESTIVE_KEY, v ? null : 'off')}
          />
        </View>
      </Card>

      {on && (
        <>
          <SectionTitle>Festivos</SectionTitle>
          <Text style={styles.help}>
            En los festivos se disfraza solo. Si la fiesta no tiene disfraz propio, lleva un gorro
            de fiesta.
          </Text>
          <View style={styles.chips}>
            <Chip
              label="Calendario de festivos del móvil"
              selected={source === 'calendar'}
              onPress={() => void chooseSource('calendar')}
            />
            <Chip
              label={countryName ? `Festivos de ${countryName}` : 'Festivos del país'}
              selected={source === 'country'}
              onPress={() => void chooseSource('country')}
            />
            <Chip
              label="Ninguno"
              selected={source === 'off'}
              onPress={() => void chooseSource('off')}
            />
          </View>
          {source === 'calendar' && calendars && calendars.length > 1 && (
            <View style={styles.chips}>
              {calendars.map((c) => (
                <Chip
                  key={c.id}
                  label={c.title}
                  selected={(calendarId ?? calendars[0].id) === c.id}
                  onPress={() => void chooseCalendar(c.id)}
                />
              ))}
            </View>
          )}
          {source === 'calendar' && (
            <Text style={styles.help}>
              Solo se leen las fechas y nombres de ese calendario, y se quedan en este móvil.
            </Text>
          )}
          {notice && <Text style={styles.notice}>{notice}</Text>}

          <SectionTitle>Otras fiestas</SectionTitle>
          <Text style={styles.help}>
            Elige las que celebráis. Los disfraces son objetos de fiesta (farolillos, flores,
            luces), nunca prendas ni símbolos religiosos.
          </Text>
          {FESTIVAL_GROUPS.map((group) => (
            <View key={group} style={{ gap: spacing.xs }}>
              <FieldLabel>{group}</FieldLabel>
              <View style={styles.chips}>
                {FESTIVALS.filter((f) => f.group === group).map((f) => (
                  <Chip
                    key={f.id}
                    label={festivals.has(f.id) ? `✓ ${f.label}` : f.label}
                    selected={festivals.has(f.id)}
                    onPress={() => toggleFestival(f.id)}
                  />
                ))}
              </View>
            </View>
          ))}

          <SectionTitle>Días internacionales</SectionTitle>
          <Card>
            <View style={styles.row}>
              <View style={{ flex: 1, gap: 2 }}>
                <FieldLabel>Días internacionales de la ONU</FieldLabel>
                <Text style={styles.help}>
                  Días del agua, los cuidados, las familias… Hogarín lleva un símbolo pequeño y el
                  widget muestra el nombre del día. Si coincide con una fiesta, manda la fiesta.
                </Text>
              </View>
              <Toggle
                accessibilityLabel="Días internacionales de la ONU"
                value={intlOn}
                onValueChange={(v) =>
                  setLocal(db, FESTIVALS_KEY, formatFestivals(setIntlDays(festivals, v)))
                }
              />
            </View>
          </Card>
          {intlOn && (
            <>
              <Text style={styles.help}>Quita los que no quieras ver.</Text>
              <View style={styles.chips}>
                {FESTIVALS.filter((f) => f.group === 'Días de la ONU').map((f) => (
                  <Chip
                    key={f.id}
                    label={
                      festivals.has(f.id) ? `✓ ${f.label} · ${f.when}` : `${f.label} · ${f.when}`
                    }
                    selected={festivals.has(f.id)}
                    onPress={() => toggleFestival(f.id)}
                  />
                ))}
              </View>
            </>
          )}

          {canSwitchIcon() && (
            <>
              <SectionTitle>Icono de la app</SectionTitle>
              <Card>
                <View style={styles.row}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <FieldLabel>Disfrazar también el icono</FieldLabel>
                    <Text style={styles.help}>
                      El icono cambia al salir de la app. Algunos lanzadores tardan un poco o quitan
                      el icono de la pantalla de inicio: si pasa, vuelve a añadirlo.
                    </Text>
                  </View>
                  <Toggle
                    accessibilityLabel="Disfrazar también el icono de la app"
                    value={iconOn}
                    onValueChange={(v) => setLocal(db, FESTIVE_ICON_KEY, v ? '1' : null)}
                  />
                </View>
              </Card>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  help: { fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  notice: { fontSize: 13, lineHeight: 19, color: colors.ink, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
