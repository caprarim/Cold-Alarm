import { requireNativeModule, requireNativeViewManager } from 'expo-modules-core';

const ColdAlarmNative = requireNativeModule('ColdAlarm');

export const CameraMissionView = requireNativeViewManager('ColdAlarm');

export default ColdAlarmNative;
