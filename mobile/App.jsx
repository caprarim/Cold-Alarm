import { StatusBar } from 'expo-status-bar';
import { Component, useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  CommonActions,
  DarkTheme,
  NavigationContainer,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { Ionicons } from '@expo/vector-icons';
import * as SystemUI from 'expo-system-ui';

import { C } from './constants/theme';
import { ColdAlarm, subscribeAlarmState } from './lib/native';
import * as store from './lib/alarmStore';
import MainScreen from './screens/MainScreen';
import EditAlarmScreen from './screens/EditAlarmScreen';
import BedPhotoSetupScreen from './screens/BedPhotoSetupScreen';
import RingScreen from './screens/RingScreen';
import MathMissionScreen from './screens/missions/MathMissionScreen';
import PushupMissionScreen from './screens/missions/PushupMissionScreen';
import PhotoMissionScreen from './screens/missions/PhotoMissionScreen';

const Stack = createNativeStackNavigator();
const RING_ROUTES = new Set(['Ring', 'MissionMath', 'MissionPushups', 'MissionPhoto']);

const navTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: C.bg,
    card: C.bg,
    primary: '#ffffff',
    text: '#ffffff',
    border: 'rgba(255,255,255,0.08)',
  },
};

class RootErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.bootRoot}>
          <Text style={styles.bootTitle}>Cold Alarm hit a startup error</Text>
          <Text style={styles.bootBody}>
            {String(this.state.error?.message || this.state.error)}
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

function AppContent() {
  const navigationRef = useNavigationContainerRef();
  const [navReady, setNavReady] = useState(false);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(C.bg).catch(() => {});
  }, []);

  // First-run: arm persisted alarms and ask for notification + camera access.
  useEffect(() => {
    (async () => {
      try {
        await store.load();
        await store.rescheduleAll();
      } catch {}
      try {
        const asked = await AsyncStorage.getItem('perms_requested_v1');
        if (!asked) {
          await AsyncStorage.setItem('perms_requested_v1', 'true');
          await ColdAlarm.requestPermissions();
        }
      } catch {}
    })();
  }, []);

  const showRing = useCallback(
    (alarmJson) => {
      if (!navigationRef.isReady()) return;
      let alarm = null;
      try {
        alarm = typeof alarmJson === 'string' ? JSON.parse(alarmJson) : alarmJson;
      } catch {
        alarm = null;
      }
      if (!alarm) return;
      // Mission config (counts, ref photo path) travels through native inside
      // the opaque missionData blob — flatten it back onto the alarm object.
      if (typeof alarm.missionData === 'string') {
        try {
          alarm = { ...alarm, ...JSON.parse(alarm.missionData) };
        } catch {}
      }
      const current = navigationRef.getCurrentRoute()?.name;
      if (RING_ROUTES.has(current)) return; // already showing it
      navigationRef.dispatch(
        CommonActions.reset({
          index: 1,
          routes: [{ name: 'Main' }, { name: 'Ring', params: { alarm } }],
        })
      );
    },
    [navigationRef]
  );

  const closeRing = useCallback(() => {
    if (!navigationRef.isReady()) return;
    const current = navigationRef.getCurrentRoute()?.name;
    if (!RING_ROUTES.has(current)) return;
    navigationRef.dispatch(
      CommonActions.reset({ index: 0, routes: [{ name: 'Main' }] })
    );
  }, [navigationRef]);

  const checkRinging = useCallback(() => {
    try {
      const json = ColdAlarm.getRinging();
      if (json) showRing(json);
    } catch {}
  }, [showRing]);

  // Ring screen sync: native events while alive + a check on every foreground
  // (covers cold start from the full-screen notification).
  useEffect(() => {
    if (!navReady) return undefined;
    checkRinging();
    const sub = subscribeAlarmState((e) => {
      if (e.state === 'ringing') showRing(e.alarm);
      else closeRing();
    });
    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') checkRinging();
    });
    return () => {
      sub.remove();
      appSub.remove();
    };
  }, [navReady, checkRinging, showRing, closeRing]);

  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      onReady={() => setNavReady(true)}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: C.bg },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="Main" component={MainScreen} />
        <Stack.Screen name="EditAlarm" component={EditAlarmScreen} />
        <Stack.Screen name="BedPhotoSetup" component={BedPhotoSetupScreen} />
        <Stack.Screen
          name="Ring"
          component={RingScreen}
          options={{ animation: 'fade', gestureEnabled: false }}
        />
        <Stack.Screen name="MissionMath" component={MathMissionScreen} />
        <Stack.Screen name="MissionPushups" component={PushupMissionScreen} />
        <Stack.Screen name="MissionPhoto" component={PhotoMissionScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
  });
  const [fontsTimedOut, setFontsTimedOut] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setFontsTimedOut(true), 5000);
    return () => clearTimeout(t);
  }, []);

  const ready = fontsLoaded || !!fontError || fontsTimedOut;

  return (
    <RootErrorBoundary>
      <SafeAreaProvider>
        <View style={styles.bootRoot}>
          {ready ? <AppContent /> : null}
          <StatusBar style="light" />
        </View>
      </SafeAreaProvider>
    </RootErrorBoundary>
  );
}

const styles = StyleSheet.create({
  bootRoot: {
    flex: 1,
    backgroundColor: C.bg,
  },
  bootTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
    paddingHorizontal: 24,
    paddingTop: 80,
  },
  bootBody: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 14,
    lineHeight: 20,
    paddingHorizontal: 24,
  },
});
