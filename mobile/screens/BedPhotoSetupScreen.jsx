import { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../constants/theme';
import CameraGate from '../components/CameraGate';
import { CameraMissionView, ColdAlarm } from '../lib/native';

/** Registers the reference photo of the user's made bed for the photo mission. */
export default function BedPhotoSetupScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [captured, setCaptured] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const shoot = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const path = await ColdAlarm.capturePhoto();
      const brightness = await ColdAlarm.photoBrightness(path);
      if (brightness < 22) {
        setError('Too dark — turn on the lights so the photo is usable.');
      } else {
        setCaptured(path);
      }
    } catch {
      setError('Could not take the photo. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const usePhoto = () => {
    navigation.navigate({
      name: 'EditAlarm',
      params: { registeredPhoto: captured },
      merge: true,
    });
  };

  if (captured) {
    return (
      <View style={styles.root}>
        <Image source={{ uri: 'file://' + captured }} style={StyleSheet.absoluteFill} />
        <View style={[styles.overlayTop, { paddingTop: insets.top + 12 }]}>
          <Text style={styles.title}>Use this photo?</Text>
          <Text style={styles.status}>
            Every morning you'll photograph your made bed from this angle
          </Text>
        </View>
        <View style={[styles.overlayBottom, { paddingBottom: insets.bottom + 26 }]}>
          <View style={styles.confirmRow}>
            <Pressable style={styles.secondaryBtn} onPress={() => setCaptured(null)}>
              <Text style={styles.secondaryText}>Retake</Text>
            </Pressable>
            <Pressable style={styles.primaryBtn} onPress={usePhoto}>
              <Text style={styles.primaryText}>Use photo</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  return (
    <CameraGate>
      <View style={styles.root}>
        {CameraMissionView ? (
          <CameraMissionView
            style={StyleSheet.absoluteFill}
            mode="photo"
            facing="back"
          />
        ) : null}
        <View style={[styles.overlayTop, { paddingTop: insets.top + 12 }]}>
          <Pressable style={styles.back} onPress={() => navigation.goBack()} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color="#fff" />
          </Pressable>
          <Text style={styles.title}>Register your bed</Text>
          <Text style={styles.status}>
            Make your bed neatly, stand where you'll stand each morning, and
            take the reference photo
          </Text>
        </View>
        <View style={[styles.overlayBottom, { paddingBottom: insets.bottom + 30 }]}>
          {!!error && <Text style={styles.feedback}>{error}</Text>}
          <Pressable style={styles.shutter} onPress={shoot} disabled={busy}>
            {busy ? <ActivityIndicator color="#000" /> : <View style={styles.shutterInner} />}
          </Pressable>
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
  confirmRow: { flexDirection: 'row', gap: 16 },
  primaryBtn: {
    backgroundColor: C.accent,
    borderRadius: 26,
    paddingHorizontal: 34,
    paddingVertical: 14,
  },
  primaryText: { color: '#fff', fontSize: 15, fontFamily: FONT.medium },
  secondaryBtn: {
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderRadius: 26,
    paddingHorizontal: 34,
    paddingVertical: 14,
  },
  secondaryText: { color: '#fff', fontSize: 15 },
});
