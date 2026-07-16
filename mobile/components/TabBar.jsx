import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, FONT } from '../constants/theme';

export const TABS = [
  { key: 'alarm', label: 'Alarm', icon: 'alarm-outline', iconActive: 'alarm' },
  { key: 'worldclock', label: 'World clock', icon: 'globe-outline', iconActive: 'globe' },
  { key: 'stopwatch', label: 'Stopwatch', icon: 'stopwatch-outline', iconActive: 'stopwatch' },
  { key: 'timer', label: 'Timer', icon: 'timer-outline', iconActive: 'timer' },
];

export default function TabBar({ active, onSelect, bottomInset }) {
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(bottomInset, 6) }]}>
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            style={styles.item}
            onPress={() => onSelect(tab.key)}
            android_ripple={{ color: 'rgba(255,255,255,0.06)', borderless: true }}
          >
            <Ionicons
              name={isActive ? tab.iconActive : tab.icon}
              size={22}
              color={isActive ? C.text : C.faint}
            />
            <Text style={[styles.label, { color: isActive ? C.text : C.faint }]}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: '#0c0c0e',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 8,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 4,
  },
  label: {
    fontSize: 11,
    fontFamily: FONT.medium,
  },
});
