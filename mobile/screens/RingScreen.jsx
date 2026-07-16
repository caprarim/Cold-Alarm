import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  BackHandler,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../constants/theme';
import { ColdAlarm } from '../lib/native';
import { formatClockFromDate, fullDateText } from '../lib/time';

const MISSION_ROUTE = { math: 'MissionMath', photo: 'MissionPhoto', pushups: 'MissionPushups' };
const MISSION_CAPTION = {
  math: (a) => `Solve ${a.missionType === 'math' ? a.mathCount || 3 : 3} hard problems to stop`,
  photo: () => 'Photograph your made bed to stop',
  pushups: (a) => `Do ${a.pushupCount || 10} push-ups on camera to stop`,
};

function PulseRing({ delay }) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(anim, {
        toValue: 1,
        duration: 2200,
        delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [anim, delay]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.pulse,
        {
          opacity: anim.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 0.4, 0] }),
          transform: [
            { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [1, 2.1] }) },
          ],
        },
      ]}
    />
  );
}

export default function RingScreen({ navigation, route }) {
  const alarm = route.params?.alarm || {};
  const [now, setNow] = useState(new Date());
  const mission = alarm.missionType && alarm.missionType !== 'none' ? alarm.missionType : null;
  const snoozeAllowed =
    !alarm.strict && alarm.snoozeMinutes > 0 &&
    (alarm.snoozeLimit < 0 || (alarm.snoozeCount || 0) < alarm.snoozeLimit);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    ColdAlarm.setKeepScreenOn(true);
    return () => ColdAlarm.setKeepScreenOn(false);
  }, []);

  // The hardware back button must not silence a ringing alarm.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  const onMainAction = () => {
    if (mission) {
      navigation.navigate(MISSION_ROUTE[mission], { alarm });
    } else {
      ColdAlarm.dismissRinging();
    }
  };

  const clock = formatClockFromDate(now);

  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <Text style={styles.time}>
          {clock.main}
          {clock.suffix ? <Text style={styles.ampm}> {clock.suffix}</Text> : null}
        </Text>
        <Text style={styles.date}>{fullDateText(now)}</Text>
        <Text style={styles.label} numberOfLines={2}>
          {alarm.label || 'Alarm'}
        </Text>
        {alarm.strict && (
          <View style={styles.strictBadge}>
            <Ionicons name="lock-closed" size={12} color={C.ice} />
            <Text style={styles.strictText}>Strict mode</Text>
          </View>
        )}
      </View>

      <View style={styles.center}>
        <PulseRing delay={0} />
        <PulseRing delay={1100} />
        <Pressable style={styles.dismissBtn} onPress={onMainAction}>
          {mission ? (
            <Ionicons
              name={
                mission === 'math'
                  ? 'calculator'
                  : mission === 'photo'
                    ? 'camera'
                    : 'fitness'
              }
              size={42}
              color="#fff"
            />
          ) : (
            <Ionicons name="close" size={48} color="#fff" />
          )}
        </Pressable>
        <Text style={styles.caption}>
          {mission ? MISSION_CAPTION[mission](alarm) : 'Tap to dismiss'}
        </Text>
      </View>

      <View style={styles.bottom}>
        {snoozeAllowed && (
          <Pressable
            style={styles.snoozeBtn}
            onPress={() => ColdAlarm.snoozeRinging()}
          >
            <Text style={styles.snoozeText}>
              Snooze · {alarm.snoozeMinutes} min
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingVertical: 60 },
  top: { alignItems: 'center', paddingTop: 30 },
  time: { color: C.text, fontSize: 80, fontFamily: FONT.thin, lineHeight: 88 },
  ampm: { fontSize: 30, color: C.sub },
  date: { color: C.sub, fontSize: 15, marginTop: 2 },
  label: {
    color: C.ice,
    fontSize: 18,
    marginTop: 18,
    paddingHorizontal: 40,
    textAlign: 'center',
    fontFamily: FONT.medium,
  },
  strictBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    backgroundColor: 'rgba(108,201,255,0.12)',
  },
  strictText: { color: C.ice, fontSize: 12 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  pulse: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: C.ice,
  },
  dismissBtn: {
    width: 112,
    height: 112,
    borderRadius: 56,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  caption: { color: C.sub, fontSize: 14, marginTop: 26, paddingHorizontal: 40, textAlign: 'center' },
  bottom: { alignItems: 'center', minHeight: 64 },
  snoozeBtn: {
    paddingHorizontal: 38,
    paddingVertical: 15,
    borderRadius: 28,
    backgroundColor: C.surface2,
  },
  snoozeText: { color: C.text, fontSize: 16, fontFamily: FONT.medium },
});
