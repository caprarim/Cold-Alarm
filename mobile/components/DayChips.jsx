import { Pressable, StyleSheet, Text, View } from 'react-native';
import { C, FONT } from '../constants/theme';
import { DAY_LETTERS } from '../lib/time';

/** Seven round day toggles, Sunday first (Samsung layout). */
export default function DayChips({ selected, onToggle }) {
  return (
    <View style={styles.row}>
      {DAY_LETTERS.map((letter, i) => {
        const active = selected.includes(i);
        const weekend = i === 0 || i === 6;
        return (
          <Pressable
            key={i}
            onPress={() => onToggle(i)}
            style={[styles.chip, active && styles.chipActive]}
            hitSlop={4}
          >
            <Text
              style={[
                styles.letter,
                weekend && !active && styles.weekend,
                active && styles.letterActive,
              ]}
            >
              {letter}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  chip: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  chipActive: {
    backgroundColor: C.accentSoft,
    borderWidth: 1.5,
    borderColor: C.accent,
  },
  letter: {
    color: C.sub,
    fontSize: 14,
    fontFamily: FONT.medium,
  },
  weekend: {
    color: '#c97d7d',
  },
  letterActive: {
    color: C.accent,
  },
});
