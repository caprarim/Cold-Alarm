import AsyncStorage from '@react-native-async-storage/async-storage';
import { ColdAlarm } from './native';
import { nextTriggerMs } from './time';

const KEY = 'alarms_v1';

let cache = null;
const listeners = new Set();

function emit() {
  for (const fn of listeners) {
    try {
      fn(cache ? [...cache] : []);
    } catch {}
  }
}

export function subscribe(fn) {
  listeners.add(fn);
  if (cache) fn([...cache]);
  return () => listeners.delete(fn);
}

export function newAlarmDefaults() {
  return {
    id: `a${Date.now()}${Math.floor(Math.random() * 1000)}`,
    hour: 7,
    minute: 0,
    label: '',
    enabled: true,
    repeatDays: [],
    sound: 'default',
    volume: 0.75,
    gradual: false,
    vibrate: true,
    snooze: { enabled: true, minutes: 5, repeat: 3 }, // repeat -1 = forever
    mission: { type: 'none', mathCount: 3, pushupCount: 10, refPhoto: null },
    strict: false,
    armedFor: 0,
  };
}

function toNativeSpec(alarm) {
  return {
    id: alarm.id,
    hour: alarm.hour,
    minute: alarm.minute,
    triggerAt: nextTriggerMs(alarm.hour, alarm.minute, alarm.repeatDays),
    label: alarm.label || '',
    sound: alarm.sound || 'default',
    volume: typeof alarm.volume === 'number' ? alarm.volume : 0.75,
    gradual: !!alarm.gradual,
    vibrate: alarm.vibrate !== false,
    snoozeMinutes: alarm.snooze?.enabled ? alarm.snooze.minutes : 0,
    snoozeLimit: alarm.snooze?.enabled ? alarm.snooze.repeat : 0,
    snoozeCount: 0,
    missionType: alarm.mission?.type || 'none',
    missionData: JSON.stringify({
      mathCount: alarm.mission?.mathCount ?? 3,
      pushupCount: alarm.mission?.pushupCount ?? 10,
      refPhoto: alarm.mission?.refPhoto ?? null,
    }),
    strict: !!alarm.strict,
    repeatDays: alarm.repeatDays || [],
    timeoutMinutes: 5,
  };
}

async function persist() {
  await AsyncStorage.setItem(KEY, JSON.stringify(cache || []));
  emit();
}

export async function load() {
  if (cache) return [...cache];
  let alarms = [];
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) alarms = JSON.parse(raw);
  } catch {}
  if (!Array.isArray(alarms)) alarms = [];
  // One-time alarms whose armed occurrence already fired flip to off — the
  // native side removed its copy when it rang (or it was missed).
  const now = Date.now();
  let changed = false;
  for (const a of alarms) {
    if (a.enabled && (!a.repeatDays || a.repeatDays.length === 0) && a.armedFor && a.armedFor < now) {
      a.enabled = false;
      changed = true;
    }
  }
  cache = alarms;
  if (changed) await persist();
  else emit();
  return [...cache];
}

export async function upsert(alarm) {
  await load();
  const idx = cache.findIndex((a) => a.id === alarm.id);
  if (alarm.enabled) {
    const spec = toNativeSpec(alarm);
    alarm.armedFor = spec.triggerAt;
    ColdAlarm.scheduleAlarm(JSON.stringify(spec));
  } else {
    ColdAlarm.cancelAlarm(alarm.id);
  }
  if (idx >= 0) cache[idx] = alarm;
  else cache.push(alarm);
  sortAlarms();
  await persist();
  return alarm;
}

export async function remove(ids) {
  await load();
  const set = new Set(Array.isArray(ids) ? ids : [ids]);
  for (const id of set) ColdAlarm.cancelAlarm(id);
  cache = cache.filter((a) => !set.has(a.id));
  await persist();
}

export async function setEnabled(id, enabled) {
  await load();
  const alarm = cache.find((a) => a.id === id);
  if (!alarm) return;
  alarm.enabled = enabled;
  if (enabled) {
    const spec = toNativeSpec(alarm);
    alarm.armedFor = spec.triggerAt;
    ColdAlarm.scheduleAlarm(JSON.stringify(spec));
  } else {
    ColdAlarm.cancelAlarm(id);
  }
  await persist();
}

export function get(id) {
  return cache?.find((a) => a.id === id) || null;
}

/** Re-arm every enabled alarm; heals clock changes and app reinstalls. */
export async function rescheduleAll() {
  const alarms = await load();
  for (const a of alarms) {
    if (!a.enabled) continue;
    const spec = toNativeSpec(a);
    a.armedFor = spec.triggerAt;
    try {
      ColdAlarm.scheduleAlarm(JSON.stringify(spec));
    } catch {}
  }
  await persist();
}

/** Earliest upcoming trigger among enabled alarms, or null. */
export function nextAlarmInfo(alarms) {
  let best = null;
  for (const a of alarms) {
    if (!a.enabled) continue;
    const t = nextTriggerMs(a.hour, a.minute, a.repeatDays);
    if (!best || t < best.at) best = { at: t, alarm: a };
  }
  return best;
}

function sortAlarms() {
  cache.sort((x, y) => x.hour * 60 + x.minute - (y.hour * 60 + y.minute));
}
