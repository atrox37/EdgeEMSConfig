export const alarmLevels = [
  { value: 1, label: 'Critical Alarm', type: 'danger' },
  { value: 2, label: 'Warning Alarm', type: 'warning' },
  { value: 3, label: 'Info Alarm', type: 'info' },
] as const

export const alarmPointTypes = [
  { value: 'M', label: 'Measurement' },
  { value: 'A', label: 'Action' },
] as const
