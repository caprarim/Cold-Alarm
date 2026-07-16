import { useMemo, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../../constants/theme';
import { generateSet } from '../../lib/math';
import { ColdAlarm } from '../../lib/native';

const KEYS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['−', '0', '⌫'],
];

export default function MathMissionScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const alarm = route.params?.alarm || {};
  const total = alarm.mathCount || alarm.mission?.mathCount || 3;
  const [problems, setProblems] = useState(() => generateSet(total));
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState('');
  const [wrong, setWrong] = useState(false);
  const shake = useRef(new Animated.Value(0)).current;

  const problem = problems[index];

  const runShake = () => {
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -1, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 1, duration: 60, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: true }),
    ]).start();
  };

  const press = (key) => {
    setWrong(false);
    if (key === '⌫') {
      setInput((v) => v.slice(0, -1));
      return;
    }
    if (key === '−') {
      setInput((v) => (v.startsWith('-') ? v : '-' + v));
      return;
    }
    setInput((v) => (v.length >= 7 ? v : v + key));
  };

  const submit = () => {
    if (input === '' || input === '-') return;
    if (parseInt(input, 10) === problem.answer) {
      if (index + 1 >= total) {
        ColdAlarm.dismissRinging();
        // Global alarm-state handler resets navigation to Main on 'dismissed'.
      } else {
        setIndex((i) => i + 1);
        setInput('');
      }
    } else {
      setWrong(true);
      setInput('');
      runShake();
    }
  };

  const translateX = shake.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12] });
  const dots = useMemo(() => Array.from({ length: total }, (_, i) => i), [total]);

  return (
    <View style={[styles.root, { paddingTop: insets.top + 10, paddingBottom: insets.bottom + 8 }]}>
      <Pressable style={styles.back} onPress={() => navigation.goBack()} hitSlop={12}>
        <Ionicons name="arrow-back" size={24} color={C.sub} />
      </Pressable>

      <View style={styles.progressRow}>
        {dots.map((i) => (
          <View
            key={i}
            style={[
              styles.dot,
              i < index && styles.dotDone,
              i === index && styles.dotCurrent,
            ]}
          />
        ))}
      </View>

      <Animated.View style={[styles.problemWrap, { transform: [{ translateX }] }]}>
        <Text style={styles.problem}>{problem.question}</Text>
        <View style={[styles.inputBox, wrong && styles.inputWrong]}>
          <Text style={[styles.input, !input && styles.inputPlaceholder]}>
            {input || '?'}
          </Text>
        </View>
        <Text style={[styles.wrongText, { opacity: wrong ? 1 : 0 }]}>
          Wrong answer — try again
        </Text>
      </Animated.View>

      <View style={styles.pad}>
        {KEYS.map((row, r) => (
          <View key={r} style={styles.padRow}>
            {row.map((key) => (
              <Pressable
                key={key}
                style={styles.key}
                onPress={() => press(key)}
                android_ripple={{ color: 'rgba(255,255,255,0.08)', borderless: true }}
              >
                <Text style={styles.keyText}>{key}</Text>
              </Pressable>
            ))}
          </View>
        ))}
        <Pressable style={styles.submit} onPress={submit}>
          <Text style={styles.submitText}>Answer</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 24 },
  back: { position: 'absolute', top: 54, left: 20, zIndex: 5 },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.surface3 },
  dotDone: { backgroundColor: C.success },
  dotCurrent: { backgroundColor: C.accent },
  problemWrap: { alignItems: 'center', marginTop: 40 },
  problem: { color: C.text, fontSize: 40, fontFamily: FONT.light },
  inputBox: {
    marginTop: 24,
    minWidth: 170,
    borderBottomWidth: 2,
    borderBottomColor: C.accent,
    alignItems: 'center',
    paddingBottom: 6,
  },
  inputWrong: { borderBottomColor: C.danger },
  input: { color: C.text, fontSize: 36, fontFamily: FONT.light },
  inputPlaceholder: { color: C.faint },
  wrongText: { color: C.danger, fontSize: 13, marginTop: 12 },
  pad: { marginTop: 'auto' },
  padRow: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 6 },
  key: {
    width: 84,
    height: 62,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 31,
  },
  keyText: { color: C.text, fontSize: 26, fontFamily: FONT.light },
  submit: {
    backgroundColor: C.accent,
    borderRadius: 28,
    alignItems: 'center',
    paddingVertical: 15,
    marginTop: 8,
  },
  submitText: { color: '#fff', fontSize: 16, fontFamily: FONT.medium },
});
