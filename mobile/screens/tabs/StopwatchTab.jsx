import { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { C, FONT } from '../../constants/theme';
import { stopwatchText } from '../../lib/time';

/**
 * Elapsed time derives from wall-clock timestamps (startAt + accumulated), so
 * backgrounding the app or dropped frames never skew the result.
 */
export default function StopwatchTab({ topInset }) {
  const [running, setRunning] = useState(false);
  const [accumulated, setAccumulated] = useState(0);
  const [startAt, setStartAt] = useState(0);
  const [laps, setLaps] = useState([]);
  const [, setFrame] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    if (running) {
      timerRef.current = setInterval(() => setFrame((n) => n + 1), 33);
    }
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [running]);

  const elapsed = running ? accumulated + (Date.now() - startAt) : accumulated;

  const start = () => {
    setStartAt(Date.now());
    setRunning(true);
  };

  const stop = () => {
    setAccumulated(elapsed);
    setRunning(false);
  };

  const reset = () => {
    setRunning(false);
    setAccumulated(0);
    setStartAt(0);
    setLaps([]);
  };

  const lap = () => {
    setLaps((prev) => {
      const total = elapsed;
      const lapTime = total - (prev.length ? prev[0].total : 0);
      return [{ n: prev.length + 1, lapTime, total }, ...prev];
    });
  };

  return (
    <View style={[styles.root, { paddingTop: topInset + 8 }]}>
      <Text style={styles.headerTitle}>Stopwatch</Text>

      <View style={styles.clockWrap}>
        <Text style={styles.clock}>{stopwatchText(elapsed)}</Text>
      </View>

      {laps.length > 0 && (
        <FlatList
          style={styles.laps}
          data={laps}
          keyExtractor={(l) => `${l.n}`}
          renderItem={({ item }) => (
            <View style={styles.lapRow}>
              <Text style={styles.lapN}>{String(item.n).padStart(2, '0')}</Text>
              <Text style={styles.lapTime}>+{stopwatchText(item.lapTime)}</Text>
              <Text style={styles.lapTotal}>{stopwatchText(item.total)}</Text>
            </View>
          )}
        />
      )}

      <View style={styles.buttons}>
        {!running && elapsed === 0 && (
          <Pressable style={[styles.btn, styles.btnAccent]} onPress={start}>
            <Text style={styles.btnAccentText}>Start</Text>
          </Pressable>
        )}
        {running && (
          <>
            <Pressable style={styles.btn} onPress={lap}>
              <Text style={styles.btnText}>Lap</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.btnDanger]} onPress={stop}>
              <Text style={styles.btnDangerText}>Stop</Text>
            </Pressable>
          </>
        )}
        {!running && elapsed > 0 && (
          <>
            <Pressable style={styles.btn} onPress={reset}>
              <Text style={styles.btnText}>Reset</Text>
            </Pressable>
            <Pressable style={[styles.btn, styles.btnAccent]} onPress={start}>
              <Text style={styles.btnAccentText}>Resume</Text>
            </Pressable>
          </>
        )}
      </View>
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
  clockWrap: { alignItems: 'center', paddingVertical: 48 },
  clock: {
    color: C.text,
    fontSize: 68,
    fontFamily: FONT.thin,
    fontVariant: ['tabular-nums'],
  },
  laps: { flex: 1, marginHorizontal: 24 },
  lapRow: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.divider,
  },
  lapN: { color: C.sub, width: 44, fontSize: 15, fontVariant: ['tabular-nums'] },
  lapTime: { color: C.ice, flex: 1, fontSize: 15, fontVariant: ['tabular-nums'] },
  lapTotal: { color: C.text, fontSize: 15, fontVariant: ['tabular-nums'] },
  buttons: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 18,
    paddingVertical: 26,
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
  btnDanger: { backgroundColor: '#3a1d1d' },
  btnDangerText: { color: C.danger, fontSize: 16, fontFamily: FONT.medium },
});
