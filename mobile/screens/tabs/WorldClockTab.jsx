import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../../constants/theme';
import { CITIES, dayDiffText, diffHoursText, zoneInfo } from '../../lib/cities';
import { formatClock, formatClockFromDate, fullDateText } from '../../lib/time';

const KEY = 'worldclocks_v1';

export default function WorldClockTab({ topInset }) {
  const [clocks, setClocks] = useState([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [, setTick] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setClocks(JSON.parse(raw));
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  const save = useCallback((next) => {
    setClocks(next);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  const addCity = useCallback(
    (entry) => {
      setPickerOpen(false);
      setQuery('');
      setClocks((prev) => {
        if (prev.some((c) => c.city === entry.city && c.tz === entry.tz)) return prev;
        const next = [...prev, entry];
        AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
        return next;
      });
    },
    []
  );

  const confirmRemove = useCallback(
    (entry) => {
      Alert.alert('Remove city', `Remove ${entry.city} from World clock?`, [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => save(clocks.filter((c) => !(c.city === entry.city && c.tz === entry.tz))),
        },
      ]);
    },
    [clocks, save]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CITIES;
    return CITIES.filter(
      (c) => c.city.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
    );
  }, [query]);

  const now = new Date();
  const local = formatClockFromDate(now);

  return (
    <View style={[styles.root, { paddingTop: topInset + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>World clock</Text>
        <Pressable hitSlop={12} onPress={() => setPickerOpen(true)} style={{ paddingTop: 6 }}>
          <Ionicons name="add" size={30} color={C.text} />
        </Pressable>
      </View>

      <View style={styles.localBlock}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
          <Text style={styles.localTime}>{local.main}</Text>
          {!!local.suffix && <Text style={styles.localAmPm}> {local.suffix}</Text>}
        </View>
        <Text style={styles.localDate}>{fullDateText(now)}</Text>
      </View>

      {clocks.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="globe-outline" size={52} color={C.faint} />
          <Text style={styles.emptyText}>No cities</Text>
          <Text style={styles.emptySub}>Tap + to add a city</Text>
        </View>
      ) : (
        <FlatList
          data={clocks}
          keyExtractor={(c) => `${c.city}-${c.tz}`}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
          renderItem={({ item }) => {
            const info = zoneInfo(item.tz, item.off);
            const t = formatClock(info.hour, info.minute);
            return (
              <Pressable
                style={styles.cityCard}
                onLongPress={() => confirmRemove(item)}
                android_ripple={{ color: 'rgba(255,255,255,0.05)' }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.cityName}>{item.city}</Text>
                  <Text style={styles.citySub}>
                    {dayDiffText(info.dayDiff)} · {diffHoursText(info.diffHours)}
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
                  <Text style={styles.cityTime}>{t.main}</Text>
                  {!!t.suffix && <Text style={styles.cityAmPm}> {t.suffix}</Text>}
                </View>
              </Pressable>
            );
          }}
        />
      )}

      <Modal
        visible={pickerOpen}
        animationType="slide"
        onRequestClose={() => setPickerOpen(false)}
      >
        <View style={[styles.pickerRoot, { paddingTop: topInset + 8 }]}>
          <View style={styles.pickerHeader}>
            <Pressable hitSlop={12} onPress={() => setPickerOpen(false)}>
              <Ionicons name="arrow-back" size={24} color={C.text} />
            </Pressable>
            <TextInput
              style={styles.search}
              placeholder="Search cities"
              placeholderTextColor={C.faint}
              value={query}
              onChangeText={setQuery}
              autoFocus
            />
          </View>
          <FlatList
            data={filtered}
            keyExtractor={(c) => `${c.city}-${c.country}`}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => {
              const info = zoneInfo(item.tz, item.off);
              const t = formatClock(info.hour, info.minute);
              return (
                <Pressable
                  style={styles.pickerRow}
                  onPress={() => addCity(item)}
                  android_ripple={{ color: 'rgba(255,255,255,0.05)' }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cityName}>{item.city}</Text>
                    <Text style={styles.citySub}>{item.country}</Text>
                  </View>
                  <Text style={styles.pickerTime}>
                    {t.main}
                    {t.suffix ? ` ${t.suffix}` : ''}
                  </Text>
                </Pressable>
              );
            }}
            ListEmptyComponent={
              <Text style={styles.noResults}>No cities found</Text>
            }
          />
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 22,
    paddingBottom: 6,
  },
  headerTitle: {
    flex: 1,
    color: C.text,
    fontSize: 34,
    fontFamily: FONT.light,
  },
  localBlock: { alignItems: 'center', paddingVertical: 26 },
  localTime: { color: C.text, fontSize: 64, fontFamily: FONT.thin, lineHeight: 70 },
  localAmPm: { color: C.sub, fontSize: 22, marginBottom: 10, fontFamily: FONT.light },
  localDate: { color: C.sub, fontSize: 14, marginTop: 4 },
  cityCard: {
    backgroundColor: C.surface,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cityName: { color: C.text, fontSize: 18, fontFamily: FONT.regular },
  citySub: { color: C.sub, fontSize: 12, marginTop: 3 },
  cityTime: { color: C.text, fontSize: 34, fontFamily: FONT.thin },
  cityAmPm: { color: C.sub, fontSize: 14, marginBottom: 5 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingBottom: 120 },
  emptyText: { color: C.sub, fontSize: 17, fontFamily: FONT.medium },
  emptySub: { color: C.faint, fontSize: 13 },
  pickerRoot: { flex: 1, backgroundColor: C.bg },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    gap: 14,
    paddingBottom: 8,
  },
  search: {
    flex: 1,
    color: C.text,
    fontSize: 17,
    backgroundColor: C.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  pickerTime: { color: C.sub, fontSize: 16, fontFamily: FONT.light },
  noResults: { color: C.faint, textAlign: 'center', marginTop: 40, fontSize: 14 },
});
