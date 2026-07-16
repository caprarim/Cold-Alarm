import { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../constants/theme';
import { CameraMissionView, ColdAlarm, hasNative } from '../lib/native';

/**
 * Renders children only once the CAMERA permission is granted (asking for it
 * if needed), with clear fallbacks when permission is refused or the native
 * camera is unavailable.
 */
export default function CameraGate({ children }) {
  const [state, setState] = useState('checking'); // checking | granted | denied | unavailable

  const check = useCallback(async () => {
    if (!hasNative || !CameraMissionView) {
      setState('unavailable');
      return;
    }
    try {
      const status = ColdAlarm.getPermissionStatus();
      if (status.camera) {
        setState('granted');
        return;
      }
      await ColdAlarm.requestPermissions();
      const after = ColdAlarm.getPermissionStatus();
      setState(after.camera ? 'granted' : 'denied');
    } catch {
      setState('denied');
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  if (state === 'granted') return children;

  return (
    <View style={styles.root}>
      <Ionicons name="camera-outline" size={54} color={C.faint} />
      {state === 'checking' && <Text style={styles.text}>Preparing camera…</Text>}
      {state === 'denied' && (
        <>
          <Text style={styles.text}>Cold Alarm needs the camera for this mission</Text>
          <Pressable style={styles.btn} onPress={check}>
            <Text style={styles.btnText}>Grant camera access</Text>
          </Pressable>
          <Pressable onPress={() => Linking.openSettings()}>
            <Text style={styles.link}>Open app settings</Text>
          </Pressable>
        </>
      )}
      {state === 'unavailable' && (
        <Text style={styles.text}>Camera is not available in this environment</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: C.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 40,
  },
  text: { color: C.sub, fontSize: 15, textAlign: 'center', lineHeight: 22 },
  btn: {
    backgroundColor: C.accent,
    borderRadius: 24,
    paddingHorizontal: 26,
    paddingVertical: 12,
  },
  btnText: { color: '#fff', fontSize: 14, fontFamily: FONT.medium },
  link: { color: C.accent, fontSize: 13 },
});
