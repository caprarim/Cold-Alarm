// Single import point for the cold-alarm-native module. Guarded so the JS
// bundle still loads in environments without the native build (Expo Go, web)
// instead of crashing at import time.
let nativeModule = null;
let nativeView = null;

try {
  const mod = require('../modules/cold-alarm-native/src');
  nativeModule = mod.default;
  nativeView = mod.CameraMissionView;
} catch (e) {
  nativeModule = null;
  nativeView = null;
}

const noop = () => {};

export const ColdAlarm = nativeModule || {
  scheduleAlarm: noop,
  cancelAlarm: noop,
  cancelAll: noop,
  rescheduleAll: noop,
  getScheduled: () => '[]',
  getRinging: () => null,
  snoozeRinging: noop,
  dismissRinging: noop,
  nextTrigger: () => 0,
  setKeepScreenOn: noop,
  getPermissionStatus: () => ({ camera: false, notifications: false }),
  requestPermissions: async () => ({}),
  previewSound: noop,
  stopPreview: noop,
  comparePhotos: async () => ({ similarity: 0, brightness: 0 }),
  photoBrightness: async () => 0,
  capturePhoto: async () => {
    throw new Error('Camera unavailable in this environment');
  },
  resetPushups: noop,
};

export const hasNative = !!nativeModule;

export const CameraMissionView = nativeView;

export function subscribeAlarmState(callback) {
  if (!nativeModule || typeof nativeModule.addListener !== 'function') {
    return { remove: noop };
  }
  try {
    return nativeModule.addListener('onAlarmStateChange', callback);
  } catch {
    return { remove: noop };
  }
}
