import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { C, FONT } from '../../constants/theme';
import WheelPicker from '../../components/WheelPicker';
import { ColdAlarm } from '../../lib/native';
import { countdownText } from '../../lib/time';

const KEY = 'timer_state_v1';
const TIMER_ID = 'timer';

const range = (n) => Array.from({ length: n }, (_, i) => String(i).padStart(2, '0'));
const HOURS = range(24);
const MINS = range(60);

/**
 * The countdown is backed by a real native alarm scheduled at endAt, so the
 * timer rings even if the app is backgrounded or killed before it finishes.
 */
export default function TimerTab({ topInset }) {
  const [h, setH] = useState(0);
  const [m, setM] = useState(5);
  const [s, setS] = useState(0);
  const [endAt, setEndAt] = useState(0);
  const [paused, setPaused] = useState(0); // remaining ms while paused
  const [, setTick] = useState(0);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        const st = JSON.parse(raw);
        if (st.endAt && st.endAt > Date.now()) setEndAt(st.endAt);
        else AsyncStorage.removeItem(KEY).catch(() => {});
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!endAt) return undefined;
    const t = setInterval(() => {
      setTick((n) => n + 1);
      if (Date.now() >= endAt + 500) {
        // The native service is ringing (or rang); clear the local countdown.
        setEndAt(0);
        AsyncStorage.removeItem(KEY).catch(() => {});
      }
    }, 250);
    return () => clearInterval(t);
  }, [endAt]);

  const durationMs = (h * 3600 + m * 60 + s) * 1000;

  const scheduleNative = useCallback((at) => {
    ColdAlarm.scheduleAlarm(
      JSON.stringify({
        id: TIMER_ID,
        hour: 0,
        minute: 0,
        triggerAt: at,
        label: 'Timer',
        sound: 'digital',
        volume: 0.75,
        gradual: false,
        vibrate: true,
        snoozeMinutes: 0,
        snoozeLimit: 0,
        snoozeCount: 0,
        missionType: 'none',
        strict: false,
        repeatDays: [],
        timeoutMinutes: 5,
      })
    );
  }, []);

  const start = () => {
    if (durationMs < 1000) return;
    const at = Date.now() + durationMs;
    setEndAt(at);
    setPaused(0);
    scheduleNative(at);
    AsyncStorage.setItem(KEY, JSON.stringify({ endAt: at })).catch(() => {});
  };

  const pause = () => {
    setPaused(Math.max(0, endAt - Date.now()));
    setEndAt(0);
    ColdAlarm.cancelAlarm(TIMER_ID);
    AsyncStorage.removeItem(KEY).catch(() => {});
  };

  const resume = () => {
    const at = Date.now() + paused;
    setEndAt(at);
    setPaused(0);
    scheduleNative(at);
    AsyncStorage.setItem(KEY, JSON.stringify({ endAt: at })).catch(() => {});
  };

  const cancel = () => {
    setEndAt(0);
    setPaused(0);
    ColdAlarm.cancelAlarm(TIMER_ID);
    AsyncStorage.removeItem(KEY).catch(() => {});
  };

  const runningRemain = endAt ? Math.max(0, endAt - Date.now()) : 0;
  const idle = !endAt && !paused;

  return (
    <View style={[styles.root, { paddingTop: topInset + 8 }]}>
      <Text style={styles.headerTitle}>Timer</Text>

      {idle ? (
        <>
          <View style={styles.wheels}>
            <View style={styles.wheelCol}>
              <Text style={styles.wheelLabel}>Hours</Text>
              <WheelPicker data={HOURS} index={h} onChange={setH} width={80} textSize={30} />
            </View>
            <Text style={styles.colon}>:</Text>
            <View style={styles.wheelCol}>
              <Text style={styles.wheelLabel}>Minutes</Text>
              <WheelPicker data={MINS} index={m} onChange={setM} width={80} textSize={30} />
            </View>
            <Text style={styles.colon}>:</Text>
            <View style={styles.wheelCol}>
              <Text style={styles.wheelLabel}>Seconds</Text>
              <WheelPicker data={MINS} index={s} onChange={setS} width={80} textSize={30} />
            </View>
          </View>
          <View style={styles.buttons}>
            <Pressable
              style={[styles.btn, styles.btnAccent, durationMs < 1000 && { opacity: 0.35 }]}
              onPress={start}
              disabled={durationMs < 1000}
            >
              <Text style={styles.btnAccentText}>Start</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <>
          <View style={styles.countWrap}>
            <Text style={styles.count}>
              {countdownText(endAt ? runningRemain : paused)}
            </Text>
            <Text style={styles.countSub}>
              {endAt ? 'Rings even if you leave the app' : 'Paused'}
            </Text>
          </View>
          <View style={styles.buttons}>
            <Pressable style={styles.btn} onPress={cancel}>
              <Text style={styles.btnText}>Cancel</Text>
            </Pressable>
            {endAt ? (
              <Pressable style={[styles.btn, styles.btnAccent]} onPress={pause}>
                <Text style={styles.btnAccentText}>Pause</Text>
              </Pressable>
            ) : (
              <Pressable style={[styles.btn, styles.btnAccent]} onPress={resume}>
                <Text style={styles.btnAccentText}>Resume</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  headerTitle: {
    color: C.text,
    fontSize: 34,
    fontFamily: FONT.light,
    paddingHorizontal: 22,
  },
  wheels: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 40,
  },
  wheelCol: { alignItems: 'center' },
  wheelLabel: { color: C.sub, fontSize: 12, marginBottom: 6 },
  colon: { color: C.faint, fontSize: 30, marginHorizontal: 6, marginTop: 18 },
  countWrap: { alignItems: 'center', paddingVertical: 70 },
  count: {
    color: C.text,
    fontSize: 76,
    fontFamily: FONT.thin,
    fontVariant: ['tabular-nums'],
  },
  countSub: { color: C.faint, fontSize: 13, marginTop: 8 },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    paddingVertical: 34,
  },
  btn: {
    minWidth: 130,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 28,
    backgroundColor: C.surface2,
  },
  btnText: { color: C.text, fontSize: 16, fontFamily: FONT.medium },
  btnAccent: { backgroundColor: C.accent },
  btnAccentText: { color: '#fff', fontSize: 16, fontFamily: FONT.medium },
});
