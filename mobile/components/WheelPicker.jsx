import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { C, FONT } from '../constants/theme';

const ITEM_HEIGHT = 46;
const VISIBLE = 5;

/**
 * Samsung-style scroll wheel built on a snapping FlatList. Non-looping by
 * design: no virtual-index tricks, so there is nothing to desync.
 */
function WheelPicker({ data, index, onChange, width = 70, textSize = 24 }) {
  const listRef = useRef(null);
  const [centered, setCentered] = useState(index);
  const indexRef = useRef(index);
  const layoutDone = useRef(false);

  useEffect(() => {
    indexRef.current = index;
    if (layoutDone.current && listRef.current) {
      listRef.current.scrollToOffset({ offset: index * ITEM_HEIGHT, animated: false });
      setCentered(index);
    }
  }, [index]);

  const clampIndex = useCallback(
    (offsetY) => Math.min(data.length - 1, Math.max(0, Math.round(offsetY / ITEM_HEIGHT))),
    [data.length]
  );

  const settle = useCallback(
    (offsetY) => {
      const idx = clampIndex(offsetY);
      setCentered(idx);
      if (idx !== indexRef.current) {
        indexRef.current = idx;
        onChange(idx);
      }
    },
    [clampIndex, onChange]
  );

  const renderItem = useCallback(
    ({ item, index: i }) => (
      <View style={styles.item}>
        <Text
          style={[
            styles.itemText,
            { fontSize: textSize },
            i === centered ? styles.itemActive : null,
          ]}
        >
          {item}
        </Text>
      </View>
    ),
    [centered, textSize]
  );

  return (
    <View style={[styles.wrap, { width, height: ITEM_HEIGHT * VISIBLE }]}>
      <FlatList
        ref={listRef}
        data={data}
        keyExtractor={(item, i) => `${i}`}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        bounces={false}
        overScrollMode="never"
        getItemLayout={(_, i) => ({ length: ITEM_HEIGHT, offset: i * ITEM_HEIGHT, index: i })}
        contentContainerStyle={{ paddingVertical: ITEM_HEIGHT * 2 }}
        onLayout={() => {
          if (!layoutDone.current) {
            layoutDone.current = true;
            listRef.current?.scrollToOffset({
              offset: indexRef.current * ITEM_HEIGHT,
              animated: false,
            });
          }
        }}
        onScroll={(e) => setCentered(clampIndex(e.nativeEvent.contentOffset.y))}
        scrollEventThrottle={32}
        onMomentumScrollEnd={(e) => settle(e.nativeEvent.contentOffset.y)}
        onScrollEndDrag={(e) => {
          // If the drag ends dead-still, no momentum event follows — settle here.
          const { velocity, contentOffset } = e.nativeEvent;
          if (!velocity || Math.abs(velocity.y) < 0.05) settle(contentOffset.y);
        }}
      />
      <View pointerEvents="none" style={styles.centerLines}>
        <View style={styles.hairline} />
        <View style={{ height: ITEM_HEIGHT }} />
        <View style={styles.hairline} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
  },
  item: {
    height: ITEM_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemText: {
    color: C.faint,
    fontFamily: FONT.light,
  },
  itemActive: {
    color: C.text,
    fontFamily: FONT.regular,
  },
  centerLines: {
    position: 'absolute',
    top: ITEM_HEIGHT * 2,
    left: 8,
    right: 8,
    alignItems: 'stretch',
  },
  hairline: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
});

export default memo(WheelPicker);
