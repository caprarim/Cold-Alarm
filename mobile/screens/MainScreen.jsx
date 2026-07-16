import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TabBar from '../components/TabBar';
import AlarmTab from './tabs/AlarmTab';
import WorldClockTab from './tabs/WorldClockTab';
import StopwatchTab from './tabs/StopwatchTab';
import TimerTab from './tabs/TimerTab';
import { C } from '../constants/theme';

/**
 * Samsung Clock shell: Alarm / World clock / Stopwatch / Timer. All four tabs
 * stay mounted so the stopwatch keeps counting while you browse other tabs.
 */
export default function MainScreen({ navigation }) {
  const [tab, setTab] = useState('alarm');
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.root}>
      <View style={[styles.page, tab !== 'alarm' && styles.hidden]}>
        <AlarmTab navigation={navigation} topInset={insets.top} />
      </View>
      <View style={[styles.page, tab !== 'worldclock' && styles.hidden]}>
        <WorldClockTab topInset={insets.top} />
      </View>
      <View style={[styles.page, tab !== 'stopwatch' && styles.hidden]}>
        <StopwatchTab topInset={insets.top} />
      </View>
      <View style={[styles.page, tab !== 'timer' && styles.hidden]}>
        <TimerTab topInset={insets.top} />
      </View>
      <TabBar active={tab} onSelect={setTab} bottomInset={insets.bottom} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  page: { flex: 1 },
  hidden: { display: 'none' },
});
