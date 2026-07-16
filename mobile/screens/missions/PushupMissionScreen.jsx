import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../../constants/theme';
import CameraGate from '../../components/CameraGate';
import { CameraMissionView, ColdAlarm } from '../../lib/native';

export default function PushupMissionScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const alarm = route.params?.alarm || {};
  const target = alarm.pushupCount || alarm.mission?.pushupCount || 10;
  const [count, setCount] = useState(0);
  const [phase, setPhase] = useState('none');
  const [visible, setVisible] = useState(false);
  const [cameraError, setCameraError] = useState(null);
  const doneRef = useRef(false);

  useEffect(() => {
    ColdAlarm.resetPushups();
  }, []);

  useEffect(() => {
    if (count >= target && !doneRef.current) {
      doneRef.current = true;
      // Small beat so the user sees the final rep register before dismissal.
      const t = setTimeout(() => ColdAlarm.dismissRinging(), 600);
      return () => clearTimeout(t);
    }
    return undefined;
  }, [count, target]);

  const onPushup = (e) => {
    const { count: c, phase: p, visible: v } = e.nativeEvent;
    setCount(c);
    setPhase(p);
    setVisible(v);
  };

  const statusText = cameraError
    ? 'Camera problem — see below'
    : !visible
      ? 'Get your upper body in frame — prop the phone on the floor facing you'
      : phase === 'down'
        ? 'Now push up!'
        : 'Go down until your elbows bend past 90°';

  return (
    <CameraGate>
      <View style={styles.root}>
        {CameraMissionView && !cameraError ? (
          <CameraMissionView
            style={StyleSheet.absoluteFill}
            mode="pushup"
            facing="front"
            onPushup={onPushup}
            onCameraError={(e) => setCameraError(e.nativeEvent?.message || 'Camera failed')}
          />
        ) : null}

        <View style={[styles.overlayTop, { paddingTop: insets.top + 12 }]}>
          <Pressable style={styles.back} onPress={() => navigation.goBack()} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </Pressable>
          <Text style={styles.title}>Push-up mission</Text>
          <Text style={styles.status}>{statusText}</Text>
        </View>

        <View style={[styles.overlayBottom, { paddingBottom: insets.bottom + 26 }]}>
          <View style={styles.countWrap}>
            <Text style={styles.count}>{Math.min(count, target)}</Text>
            <Text style={styles.countOf}>/ {target}</Text>
          </View>
          <View style={styles.phaseRow}>
            <View
              style={[
                styles.phasePill,
                visible && phase === 'down' && styles.phaseDown,
                visible && phase === 'up' && styles.phaseUp,
              ]}
            >
              <Text style={styles.phaseText}>
                {!visible ? 'NO BODY DETECTED' : phase === 'down' ? 'DOWN' : 'UP'}
              </Text>
            </View>
          </View>

          {cameraError && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>
                {cameraError}. If your camera is broken, hold the button below for
                5 seconds to stop the alarm.
              </Text>
              <Pressable
                style={styles.emergency}
                delayLongPress={5000}
                onLongPress={() => ColdAlarm.dismissRinging()}
              >
                <Text style={styles.emergencyText}>Hold 5s — emergency stop</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    </CameraGate>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  overlayTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingBottom: 14,
  },
  back: { position: 'absolute', left: 18, top: 54, zIndex: 4 },
  title: {
    color: '#fff',
    fontSize: 18,
    fontFamily: FONT.medium,
    textAlign: 'center',
  },
  status: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 18,
  },
  overlayBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    paddingTop: 18,
  },
  countWrap: { flexDirection: 'row', alignItems: 'flex-end' },
  count: { color: '#fff', fontSize: 88, fontFamily: FONT.thin, lineHeight: 92 },
  countOf: { color: 'rgba(255,255,255,0.6)', fontSize: 28, marginBottom: 14, marginLeft: 6 },
  phaseRow: { marginTop: 6 },
  phasePill: {
    paddingHorizontal: 18,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  phaseDown: { backgroundColor: 'rgba(3,129,254,0.75)' },
  phaseUp: { backgroundColor: 'rgba(61,220,132,0.6)' },
  phaseText: { color: '#fff', fontSize: 13, fontFamily: FONT.medium, letterSpacing: 1 },
  errorBox: { marginTop: 16, paddingHorizontal: 30, alignItems: 'center', gap: 10 },
  errorText: { color: '#ffb4b4', fontSize: 12, textAlign: 'center', lineHeight: 17 },
  emergency: {
    backgroundColor: 'rgba(255,97,97,0.2)',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  emergencyText: { color: C.danger, fontSize: 13, fontFamily: FONT.medium },
});
