export const SOUNDS = [
  { key: 'default', name: 'Device default' },
  { key: 'glacier', name: 'Glacier' },
  { key: 'digital', name: 'Digital' },
  { key: 'pulse', name: 'Pulse' },
];

export function soundName(key) {
  return SOUNDS.find((s) => s.key === key)?.name || 'Device default';
}

export const VOLUME_STEPS = [
  { label: 'Low', value: 0.25 },
  { label: 'Medium', value: 0.5 },
  { label: 'High', value: 0.75 },
  { label: 'Max', value: 1 },
];
