import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../../constants/theme';
import CameraGate from '../../components/CameraGate';
import { CameraMissionView, ColdAlarm } from '../../lib/native';

const PASS_SIMILARITY = 0.55;
const MIN_BRIGHTNESS = 22;

export default function PhotoMissionScreen({ navigation, route }) {
  const insets = useSafeAreaInsets();
  const alarm = route.params?.alarm || {};
  const refPhoto = alarm.refPhoto || alarm.mission?.refPhoto || null;
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [cameraError, setCameraError] = useState(null);
  const failCount = useRef(0);

  const shoot = async () => {
    if (busy) return;
    setBusy(true);
    setFeedback(null);
    try {
      const path = await ColdAlarm.capturePhoto();
      if (refPhoto) {
        const { similarity, brightness } = await ColdAlarm.comparePhotos(refPhoto, path);
        if (brightness < MIN_BRIGHTNESS) {
          setFeedback('Too dark — turn on the lights and try again.');
        } else if (similarity >= PASS_SIMILARITY) {
          ColdAlarm.dismissRinging();
          return;
        } else {
          failCount.current += 1;
          setFeedback(
            "That doesn't match your registered bed. Make the bed properly and photograph it from the same angle."
          );
        }
      } else {
        const brightness = await ColdAlarm.photoBrightness(path);
        if (brightness < MIN_BRIGHTNESS) {
          setFeedback('Too dark — turn on the lights and try again.');
        } else {
          ColdAlarm.dismissRinging();
          return;
        }
      }
    } catch (e) {
      failCount.current += 1;
      setFeedback('Could not take the photo. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <CameraGate>
      <View style={styles.root}>
        {CameraMissionView && !cameraError ? (
          <CameraMissionView
            style={StyleSheet.absoluteFill}
            mode="photo"
            facing="back"
            onCameraError={(e) => setCameraError(e.nativeEvent?.message || 'Camera failed')}
          />
        ) : null}

        <View style={[styles.overlayTop, { paddingTop: insets.top + 12 }]}>
          <Pressable style={styles.back} onPress={() => navigation.goBack()} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </Pressable>
          <Text style={styles.title}>Bed photo mission</Text>
          <Text style={styles.status}>
            Make your bed, then photograph it from the same angle as your
            reference photo
          </Text>
        </View>

        <View style={[styles.overlayBottom, { paddingBottom: insets.bottom + 30 }]}>
          {!!feedback && <Text style={styles.feedback}>{feedback}</Text>}

          {cameraError ? (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>
                {cameraError}. If your camera is broken, hold the button below
                for 5 seconds to stop the alarm.
              </Text>
              <Pressable
                style={styles.emergency}
                delayLongPress={5000}
                onLongPress={() => ColdAlarm.dismissRinging()}
              >
                <Text style={styles.emergencyText}>Hold 5s — emergency stop</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable style={styles.shutter} onPress={shoot} disabled={busy}>
              {busy ? (
                <ActivityIndicator color="#000" />
              ) : (
                <View style={styles.shutterInner} />
              )}
            </Pressable>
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
    paddingBottom: 14,
    backgroundColor: 'rgba(0,0,0,0.45)',
    zIndex: 2,
  },
  back: { position: 'absolute', left: 18, top: 54, zIndex: 4 },
  title: { color: '#fff', fontSize: 18, fontFamily: FONT.medium, textAlign: 'center' },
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
    paddingTop: 16,
    zIndex: 2,
  },
  feedback: {
    color: '#ffd28a',
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 34,
    marginBottom: 14,
    lineHeight: 18,
  },
  shutter: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  shutterInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 3,
    borderColor: '#000',
  },
  errorBox: { paddingHorizontal: 30, alignItems: 'center', gap: 10 },
  errorText: { color: '#ffb4b4', fontSize: 12, textAlign: 'center', lineHeight: 17 },
  emergency: {
    backgroundColor: 'rgba(255,97,97,0.2)',
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  emergencyText: { color: C.danger, fontSize: 13, fontFamily: FONT.medium },
});
