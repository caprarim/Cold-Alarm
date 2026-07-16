import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../../constants/theme';
import SamsungSwitch from '../../components/SamsungSwitch';
import * as store from '../../lib/alarmStore';
import {
  DAY_LETTERS,
  formatClock,
  nextTriggerMs,
  repeatLabel,
  triggerDateText,
  untilText,
} from '../../lib/time';

function DaysRow({ alarm }) {
  if (!alarm.repeatDays || alarm.repeatDays.length === 0) {
    return (
      <Text style={styles.daysOnce} numberOfLines={1}>
        {repeatLabel([], alarm.hour, alarm.minute)}
      </Text>
    );
  }
  return (
    <View style={styles.daysRow}>
      {DAY_LETTERS.map((letter, i) => {
        const on = alarm.repeatDays.includes(i);
        return (
          <Text key={i} style={[styles.dayLetter, on && styles.dayLetterOn]}>
            {letter}
          </Text>
        );
      })}
    </View>
  );
}

function AlarmCard({ alarm, selectionMode, selected, onPress, onLongPress, onToggle }) {
  const { main, suffix } = formatClock(alarm.hour, alarm.minute);
  const dim = !alarm.enabled && !selectionMode;
  return (
    <Pressable
      style={[styles.card, selected && styles.cardSelected]}
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: 'rgba(255,255,255,0.05)' }}
    >
      <View style={{ flex: 1, opacity: dim ? 0.45 : 1 }}>
        {!!alarm.label && (
          <Text style={styles.label} numberOfLines={1}>
            {alarm.label}
          </Text>
        )}
        <View style={styles.timeRow}>
          <Text style={styles.time}>{main}</Text>
          {!!suffix && <Text style={styles.ampm}> {suffix}</Text>}
          {alarm.mission?.type !== 'none' && (
            <Ionicons
              name={
                alarm.mission.type === 'math'
                  ? 'calculator-outline'
                  : alarm.mission.type === 'photo'
                    ? 'camera-outline'
                    : 'fitness-outline'
              }
              size={16}
              color={C.ice}
              style={{ marginLeft: 10, marginBottom: 6 }}
            />
          )}
          {alarm.strict && (
            <Ionicons
              name="lock-closed"
              size={14}
              color={C.ice}
              style={{ marginLeft: 6, marginBottom: 6 }}
            />
          )}
        </View>
        <DaysRow alarm={alarm} />
      </View>
      {selectionMode ? (
        <Ionicons
          name={selected ? 'checkmark-circle' : 'ellipse-outline'}
          size={26}
          color={selected ? C.accent : C.faint}
        />
      ) : (
        <SamsungSwitch
          value={alarm.enabled}
          onValueChange={(v) => onToggle(alarm.id, v)}
        />
      )}
    </Pressable>
  );
}

export default function AlarmTab({ navigation, topInset }) {
  const [alarms, setAlarms] = useState([]);
  const [selection, setSelection] = useState(null); // null | Set of ids
  const [, setTick] = useState(0);

  useEffect(() => {
    const unsub = store.subscribe(setAlarms);
    store.load();
    return unsub;
  }, []);

  // The "next alarm in…" banner refreshes each minute.
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30000);
    return () => clearInterval(t);
  }, []);

  const next = useMemo(() => store.nextAlarmInfo(alarms), [alarms]);

  const toggle = useCallback((id, v) => {
    store.setEnabled(id, v);
  }, []);

  const openEditor = useCallback(
    (alarm) => {
      navigation.navigate('EditAlarm', { alarmId: alarm ? alarm.id : null });
    },
    [navigation]
  );

  const enterSelection = useCallback((id) => {
    setSelection(new Set([id]));
  }, []);

  const tapInSelection = useCallback((id) => {
    setSelection((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(id)) nextSet.delete(id);
      else nextSet.add(id);
      return nextSet.size === 0 ? null : nextSet;
    });
  }, []);

  const deleteSelected = useCallback(() => {
    if (!selection || selection.size === 0) return;
    store.remove([...selection]);
    setSelection(null);
  }, [selection]);

  const selectionMode = selection !== null;
  const allSelected = selectionMode && selection.size === alarms.length && alarms.length > 0;

  return (
    <View style={[styles.root, { paddingTop: topInset + 8 }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          {selectionMode ? (
            <Text style={styles.headerTitle}>{selection.size} selected</Text>
          ) : (
            <>
              <Text style={styles.headerTitle}>Alarm</Text>
              {next ? (
                <>
                  <Text style={styles.nextText}>
                    Next alarm in {untilText(next.at)}
                  </Text>
                  <Text style={styles.nextSub}>{triggerDateText(next.at)}</Text>
                </>
              ) : (
                <Text style={styles.nextText}>All alarms are off</Text>
              )}
            </>
          )}
        </View>
        {selectionMode ? (
          <Pressable
            hitSlop={10}
            onPress={() =>
              setSelection(allSelected ? new Set() : new Set(alarms.map((a) => a.id)))
            }
          >
            <Text style={styles.selectAll}>{allSelected ? 'Deselect all' : 'All'}</Text>
          </Pressable>
        ) : (
          <Pressable hitSlop={12} onPress={() => openEditor(null)} style={styles.addBtn}>
            <Ionicons name="add" size={30} color={C.text} />
          </Pressable>
        )}
      </View>

      {alarms.length === 0 ? (
        <View style={styles.empty}>
          <Ionicons name="alarm-outline" size={52} color={C.faint} />
          <Text style={styles.emptyText}>No alarms</Text>
          <Text style={styles.emptySub}>Tap + to add a wake-up alarm</Text>
        </View>
      ) : (
        <FlatList
          data={alarms}
          keyExtractor={(a) => a.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 90 }}
          renderItem={({ item }) => (
            <AlarmCard
              alarm={item}
              selectionMode={selectionMode}
              selected={selectionMode && selection.has(item.id)}
              onToggle={toggle}
              onPress={() =>
                selectionMode ? tapInSelection(item.id) : openEditor(item)
              }
              onLongPress={() => !selectionMode && enterSelection(item.id)}
            />
          )}
        />
      )}

      {selectionMode && (
        <View style={styles.selectionBar}>
          <Pressable style={styles.selectionBtn} onPress={() => setSelection(null)}>
            <Text style={styles.selectionCancel}>Cancel</Text>
          </Pressable>
          <Pressable
            style={styles.selectionBtn}
            onPress={deleteSelected}
            disabled={selection.size === 0}
          >
            <Text style={[styles.selectionDelete, selection.size === 0 && { opacity: 0.4 }]}>
              Delete
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 22,
    paddingBottom: 18,
  },
  headerTitle: {
    color: C.text,
    fontSize: 34,
    fontFamily: FONT.light,
    marginBottom: 4,
  },
  nextText: { color: C.sub, fontSize: 14, fontFamily: FONT.regular },
  nextSub: { color: C.faint, fontSize: 12, marginTop: 2 },
  addBtn: { paddingTop: 6 },
  selectAll: { color: C.accent, fontSize: 15, paddingTop: 12 },
  card: {
    backgroundColor: C.surface,
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 16,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardSelected: {
    borderWidth: 1.5,
    borderColor: C.accent,
  },
  label: { color: C.sub, fontSize: 13, marginBottom: 2 },
  timeRow: { flexDirection: 'row', alignItems: 'flex-end' },
  time: { color: C.text, fontSize: 44, fontFamily: FONT.thin, lineHeight: 50 },
  ampm: { color: C.sub, fontSize: 16, marginBottom: 7, fontFamily: FONT.light },
  daysRow: { flexDirection: 'row', marginTop: 6, gap: 10 },
  dayLetter: { color: C.faint, fontSize: 12, fontFamily: FONT.medium },
  dayLetterOn: { color: C.ice },
  daysOnce: { color: C.faint, fontSize: 12, marginTop: 6 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingBottom: 80 },
  emptyText: { color: C.sub, fontSize: 17, fontFamily: FONT.medium },
  emptySub: { color: C.faint, fontSize: 13 },
  selectionBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    backgroundColor: '#0c0c0e',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
  },
  selectionBtn: { flex: 1, alignItems: 'center', paddingVertical: 16 },
  selectionCancel: { color: C.text, fontSize: 15 },
  selectionDelete: { color: C.danger, fontSize: 15, fontFamily: FONT.medium },
});
