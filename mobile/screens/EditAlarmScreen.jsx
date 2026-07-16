import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../constants/theme';
import WheelPicker from '../components/WheelPicker';
import DayChips from '../components/DayChips';
import SamsungSwitch from '../components/SamsungSwitch';
import * as store from '../lib/alarmStore';
import { ColdAlarm } from '../lib/native';
import { SOUNDS, VOLUME_STEPS, soundName } from '../lib/sounds';
import { nextTriggerMs, repeatLabel, untilText, uses12h } from '../lib/time';

const HOURS_12 = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
const HOURS_24 = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0'));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const AMPM = ['AM', 'PM'];

const SNOOZE_MINUTES = [3, 5, 10, 15, 30];
const SNOOZE_REPEATS = [
  { label: '1 time', value: 1 },
  { label: '3 times', value: 3 },
  { label: '5 times', value: 5 },
  { label: 'Forever', value: -1 },
];
const MATH_COUNTS = [1, 3, 5];
const PUSHUP_COUNTS = [5, 10, 15, 20];

const MISSIONS = [
  { type: 'none', label: 'None', icon: 'close-circle-outline' },
  { type: 'math', label: 'Math', icon: 'calculator-outline' },
  { type: 'photo', label: 'Bed photo', icon: 'camera-outline' },
  { type: 'pushups', label: 'Push-ups', icon: 'fitness-outline' },
];

function Card({ children, style }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

function Row({ label, sub, right, onPress, last }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={[styles.row, !last && styles.rowBorder]}
      android_ripple={onPress ? { color: 'rgba(255,255,255,0.05)' } : undefined}
    >
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={styles.rowLabel}>{label}</Text>
        {!!sub && <Text style={styles.rowSub}>{sub}</Text>}
      </View>
      {right}
    </Pressable>
  );
}

function ChipRow({ options, value, onSelect, format }) {
  return (
    <View style={styles.chipRow}>
      {options.map((opt) => {
        const v = typeof opt === 'object' ? opt.value : opt;
        const label = typeof opt === 'object' ? opt.label : format ? format(opt) : String(opt);
        const active = v === value;
        return (
          <Pressable
            key={label}
            onPress={() => onSelect(v)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function EditAlarmScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const editing = route.params?.alarmId ? store.get(route.params.alarmId) : null;
  const [alarm, setAlarm] = useState(() =>
    editing ? JSON.parse(JSON.stringify(editing)) : store.newAlarmDefaults()
  );
  const [soundPickerOpen, setSoundPickerOpen] = useState(false);

  // BedPhotoSetup returns the captured path through merged params.
  useEffect(() => {
    const photo = route.params?.registeredPhoto;
    if (photo) {
      setAlarm((a) => ({ ...a, mission: { ...a.mission, refPhoto: photo } }));
      navigation.setParams({ registeredPhoto: null });
    }
  }, [route.params?.registeredPhoto, navigation]);

  const set = useCallback((patch) => setAlarm((a) => ({ ...a, ...patch })), []);
  const setMission = useCallback(
    (patch) => setAlarm((a) => ({ ...a, mission: { ...a.mission, ...patch } })),
    []
  );
  const setSnooze = useCallback(
    (patch) => setAlarm((a) => ({ ...a, snooze: { ...a.snooze, ...patch } })),
    []
  );

  // Wheel indices <-> alarm hour/minute
  const hourIndex = uses12h ? (alarm.hour % 12 + 11) % 12 : alarm.hour;
  const ampmIndex = alarm.hour >= 12 ? 1 : 0;

  const onHourChange = useCallback(
    (idx) => {
      setAlarm((a) => {
        if (!uses12h) return { ...a, hour: idx };
        const base = idx + 1 === 12 ? 0 : idx + 1;
        return { ...a, hour: a.hour >= 12 ? base + 12 : base };
      });
    },
    []
  );
  const onMinuteChange = useCallback((idx) => setAlarm((a) => ({ ...a, minute: idx })), []);
  const onAmPmChange = useCallback(
    (idx) =>
      setAlarm((a) => {
        const h12 = a.hour % 12;
        return { ...a, hour: idx === 1 ? h12 + 12 : h12 };
      }),
    []
  );

  const toggleDay = useCallback(
    (d) =>
      setAlarm((a) => {
        const days = a.repeatDays.includes(d)
          ? a.repeatDays.filter((x) => x !== d)
          : [...a.repeatDays, d].sort();
        return { ...a, repeatDays: days };
      }),
    []
  );

  const nextAt = useMemo(
    () => nextTriggerMs(alarm.hour, alarm.minute, alarm.repeatDays),
    [alarm.hour, alarm.minute, alarm.repeatDays]
  );

  const save = async () => {
    if (alarm.mission.type === 'photo' && !alarm.mission.refPhoto) {
      Alert.alert(
        'Register your bed',
        'Take a reference photo of your made bed first, so Cold Alarm knows what to compare against.'
      );
      return;
    }
    const finalAlarm = { ...alarm, enabled: true };
    if (finalAlarm.strict && finalAlarm.mission.type === 'none') {
      finalAlarm.mission = { ...finalAlarm.mission, type: 'math' };
    }
    await store.upsert(finalAlarm);
    navigation.goBack();
  };

  const confirmDelete = () => {
    Alert.alert('Delete alarm', 'This alarm will be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await store.remove(alarm.id);
          navigation.goBack();
        },
      },
    ]);
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
        <Text style={styles.title}>{editing ? 'Edit alarm' : 'Add alarm'}</Text>
        <Text style={styles.subtitle}>Rings in {untilText(nextAt)}</Text>

        <Card>
          <View style={styles.wheels}>
            <WheelPicker
              data={uses12h ? HOURS_12 : HOURS_24}
              index={hourIndex}
              onChange={onHourChange}
              width={76}
              textSize={32}
            />
            <Text style={styles.colon}>:</Text>
            <WheelPicker
              data={MINUTES}
              index={alarm.minute}
              onChange={onMinuteChange}
              width={76}
              textSize={32}
            />
            {uses12h && (
              <View style={{ marginLeft: 14 }}>
                <WheelPicker
                  data={AMPM}
                  index={ampmIndex}
                  onChange={onAmPmChange}
                  width={64}
                  textSize={20}
                />
              </View>
            )}
          </View>
        </Card>

        <Card>
          <Text style={styles.cardHeading}>{repeatLabel(alarm.repeatDays, alarm.hour, alarm.minute)}</Text>
          <DayChips selected={alarm.repeatDays} onToggle={toggleDay} />
          <View style={styles.presetRow}>
            <Pressable onPress={() => set({ repeatDays: [] })}>
              <Text style={styles.preset}>Once</Text>
            </Pressable>
            <Pressable onPress={() => set({ repeatDays: [1, 2, 3, 4, 5] })}>
              <Text style={styles.preset}>Weekdays</Text>
            </Pressable>
            <Pressable onPress={() => set({ repeatDays: [0, 1, 2, 3, 4, 5, 6] })}>
              <Text style={styles.preset}>Every day</Text>
            </Pressable>
          </View>
        </Card>

        <Card>
          <TextInput
            style={styles.nameInput}
            placeholder="Alarm name"
            placeholderTextColor={C.faint}
            value={alarm.label}
            onChangeText={(label) => set({ label })}
            maxLength={40}
          />
        </Card>

        <Card style={{ paddingVertical: 4 }}>
          <Row
            label="Alarm sound"
            sub={soundName(alarm.sound)}
            onPress={() => setSoundPickerOpen(true)}
            right={<Ionicons name="chevron-forward" size={18} color={C.faint} />}
          />
          <View style={[styles.row, styles.rowBorder, { flexDirection: 'column', alignItems: 'stretch' }]}>
            <Text style={[styles.rowLabel, { marginBottom: 10 }]}>Volume</Text>
            <ChipRow
              options={VOLUME_STEPS}
              value={alarm.volume}
              onSelect={(volume) => set({ volume })}
            />
          </View>
          <Row
            label="Vibration"
            right={<SamsungSwitch value={alarm.vibrate} onValueChange={(vibrate) => set({ vibrate })} />}
          />
          <Row
            label="Gradual volume"
            sub="Start quiet, get louder over a minute"
            last
            right={<SamsungSwitch value={alarm.gradual} onValueChange={(gradual) => set({ gradual })} />}
          />
        </Card>

        <Card style={{ paddingVertical: 4 }}>
          <Row
            label="Snooze"
            sub={
              alarm.snooze.enabled
                ? `${alarm.snooze.minutes} minutes, ${
                    alarm.snooze.repeat === -1 ? 'forever' : `${alarm.snooze.repeat} times`
                  }`
                : 'Off'
            }
            last={!alarm.snooze.enabled}
            right={
              <SamsungSwitch
                value={alarm.snooze.enabled}
                onValueChange={(enabled) => setSnooze({ enabled })}
              />
            }
          />
          {alarm.snooze.enabled && (
            <>
              <View style={[styles.row, styles.rowBorder, { flexDirection: 'column', alignItems: 'stretch' }]}>
                <Text style={[styles.rowLabel, { marginBottom: 10 }]}>Interval</Text>
                <ChipRow
                  options={SNOOZE_MINUTES}
                  value={alarm.snooze.minutes}
                  onSelect={(minutes) => setSnooze({ minutes })}
                  format={(v) => `${v} min`}
                />
              </View>
              <View style={[styles.row, { flexDirection: 'column', alignItems: 'stretch' }]}>
                <Text style={[styles.rowLabel, { marginBottom: 10 }]}>Repeat</Text>
                <ChipRow
                  options={SNOOZE_REPEATS}
                  value={alarm.snooze.repeat}
                  onSelect={(repeat) => setSnooze({ repeat })}
                />
              </View>
            </>
          )}
        </Card>

        <Card style={{ paddingVertical: 14 }}>
          <Text style={[styles.rowLabel, { marginBottom: 4 }]}>Wake-up mission</Text>
          <Text style={[styles.rowSub, { marginBottom: 14 }]}>
            The alarm keeps ringing until the mission is completed
          </Text>
          <View style={styles.missionRow}>
            {MISSIONS.map((mission) => {
              const active = alarm.mission.type === mission.type;
              return (
                <Pressable
                  key={mission.type}
                  onPress={() => setMission({ type: mission.type })}
                  style={[styles.missionTile, active && styles.missionTileActive]}
                >
                  <Ionicons
                    name={mission.icon}
                    size={24}
                    color={active ? C.accent : C.sub}
                  />
                  <Text style={[styles.missionLabel, active && { color: C.accent }]}>
                    {mission.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {alarm.mission.type === 'math' && (
            <View style={{ marginTop: 16 }}>
              <Text style={[styles.rowLabel, { marginBottom: 10 }]}>Problems to solve</Text>
              <ChipRow
                options={MATH_COUNTS}
                value={alarm.mission.mathCount}
                onSelect={(mathCount) => setMission({ mathCount })}
              />
              <Text style={[styles.rowSub, { marginTop: 10 }]}>
                Hard difficulty — two-digit multiplication with three-digit sums
              </Text>
            </View>
          )}

          {alarm.mission.type === 'pushups' && (
            <View style={{ marginTop: 16 }}>
              <Text style={[styles.rowLabel, { marginBottom: 10 }]}>Push-ups</Text>
              <ChipRow
                options={PUSHUP_COUNTS}
                value={alarm.mission.pushupCount}
                onSelect={(pushupCount) => setMission({ pushupCount })}
              />
              <Text style={[styles.rowSub, { marginTop: 10 }]}>
                The front camera watches your form and counts each rep
              </Text>
            </View>
          )}

          {alarm.mission.type === 'photo' && (
            <View style={{ marginTop: 16 }}>
              {alarm.mission.refPhoto ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <Image
                    source={{ uri: 'file://' + alarm.mission.refPhoto }}
                    style={styles.refThumb}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowLabel}>Bed registered</Text>
                    <Pressable
                      onPress={() => navigation.navigate('BedPhotoSetup')}
                      hitSlop={8}
                    >
                      <Text style={[styles.preset, { marginTop: 6 }]}>Retake photo</Text>
                    </Pressable>
                  </View>
                </View>
              ) : (
                <Pressable
                  style={styles.registerBtn}
                  onPress={() => navigation.navigate('BedPhotoSetup')}
                >
                  <Ionicons name="camera" size={18} color="#fff" />
                  <Text style={styles.registerBtnText}>Register bed photo</Text>
                </Pressable>
              )}
              <Text style={[styles.rowSub, { marginTop: 10 }]}>
                To stop the alarm you must photograph your made bed — Cold Alarm
                compares it with this reference photo
              </Text>
            </View>
          )}
        </Card>

        <Card style={{ paddingVertical: 4 }}>
          <Row
            label="Strict mode"
            sub="Volume locked at your setting, no snooze, mission required"
            last
            right={
              <SamsungSwitch
                value={alarm.strict}
                onValueChange={(strict) => set({ strict })}
              />
            }
          />
          {alarm.strict && alarm.mission.type === 'none' && (
            <Text style={styles.strictHint}>
              Strict mode needs a mission — Math will be used unless you pick one.
            </Text>
          )}
        </Card>

        {!!editing && (
          <Pressable style={styles.deleteBtn} onPress={confirmDelete}>
            <Text style={styles.deleteText}>Delete alarm</Text>
          </Pressable>
        )}
      </ScrollView>

      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <Pressable style={styles.bottomBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.cancelText}>Cancel</Text>
        </Pressable>
        <Pressable style={styles.bottomBtn} onPress={save}>
          <Text style={styles.saveText}>Save</Text>
        </Pressable>
      </View>

      <Modal
        visible={soundPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => {
          ColdAlarm.stopPreview();
          setSoundPickerOpen(false);
        }}
      >
        <Pressable
          style={styles.modalScrim}
          onPress={() => {
            ColdAlarm.stopPreview();
            setSoundPickerOpen(false);
          }}
        />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <Text style={styles.sheetTitle}>Alarm sound</Text>
          {SOUNDS.map((sound, i) => {
            const active = alarm.sound === sound.key;
            return (
              <Pressable
                key={sound.key}
                style={[styles.soundRow, i < SOUNDS.length - 1 && styles.rowBorder]}
                onPress={() => {
                  set({ sound: sound.key });
                  ColdAlarm.previewSound(sound.key, 0.6);
                }}
              >
                <Ionicons
                  name={active ? 'radio-button-on' : 'radio-button-off'}
                  size={20}
                  color={active ? C.accent : C.faint}
                />
                <Text style={styles.soundName}>{sound.name}</Text>
                <Ionicons name="volume-medium-outline" size={18} color={C.faint} />
              </Pressable>
            );
          })}
          <Pressable
            style={styles.sheetDone}
            onPress={() => {
              ColdAlarm.stopPreview();
              setSoundPickerOpen(false);
            }}
          >
            <Text style={styles.saveText}>Done</Text>
          </Pressable>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  title: {
    color: C.text,
    fontSize: 26,
    fontFamily: FONT.light,
    paddingHorizontal: 22,
    paddingTop: 14,
  },
  subtitle: { color: C.sub, fontSize: 13, paddingHorizontal: 22, marginTop: 4, marginBottom: 12 },
  card: {
    backgroundColor: C.surface,
    borderRadius: 24,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  cardHeading: { color: C.sub, fontSize: 13, marginBottom: 12 },
  wheels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  colon: { color: C.text, fontSize: 34, fontFamily: FONT.light, marginHorizontal: 4 },
  presetRow: { flexDirection: 'row', gap: 22, marginTop: 14 },
  preset: { color: C.accent, fontSize: 13, fontFamily: FONT.medium },
  nameInput: { color: C.text, fontSize: 16, padding: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  rowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  rowLabel: { color: C.text, fontSize: 15 },
  rowSub: { color: C.sub, fontSize: 12, marginTop: 3, lineHeight: 17 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: C.surface2,
  },
  chipActive: { backgroundColor: C.accentSoft, borderWidth: 1, borderColor: C.accent },
  chipText: { color: C.sub, fontSize: 13 },
  chipTextActive: { color: C.accent, fontFamily: FONT.medium },
  missionRow: { flexDirection: 'row', gap: 8 },
  missionTile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: C.surface2,
    gap: 6,
  },
  missionTileActive: { backgroundColor: C.accentSoft, borderWidth: 1, borderColor: C.accent },
  missionLabel: { color: C.sub, fontSize: 11, textAlign: 'center' },
  refThumb: { width: 74, height: 74, borderRadius: 12, backgroundColor: C.surface2 },
  registerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: C.accent,
    borderRadius: 22,
    paddingVertical: 12,
  },
  registerBtnText: { color: '#fff', fontSize: 14, fontFamily: FONT.medium },
  strictHint: { color: C.ice, fontSize: 12, paddingBottom: 12, lineHeight: 17 },
  deleteBtn: { alignItems: 'center', paddingVertical: 16 },
  deleteText: { color: C.danger, fontSize: 15, fontFamily: FONT.medium },
  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    backgroundColor: '#0c0c0e',
  },
  bottomBtn: { flex: 1, alignItems: 'center', paddingVertical: 16 },
  cancelText: { color: C.text, fontSize: 16 },
  saveText: { color: C.accent, fontSize: 16, fontFamily: FONT.medium },
  modalScrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 22,
    paddingTop: 18,
  },
  sheetTitle: { color: C.text, fontSize: 18, fontFamily: FONT.medium, marginBottom: 8 },
  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 15,
  },
  soundName: { color: C.text, fontSize: 15, flex: 1 },
  sheetDone: { alignItems: 'center', paddingVertical: 14 },
});
