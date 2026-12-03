/**
Die Haltungen der Figuren; gezeichnet werden sie in `art/figures.ts`.
*/
export type Pose =
  | 'stand'
  | 'bend'
  | 'kneel'
  | 'sit'
  | 'sip-start'
  | 'sip'
  | 'look'
  | 'camera-ready'
  | 'photo'
  | `walk-${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`
  | `climb-${0 | 1 | 2 | 3}`;

export const WALK_POSES = [
  'walk-0',
  'walk-1',
  'walk-2',
  'walk-3',
  'walk-4',
  'walk-5',
  'walk-6',
  'walk-7',
] as const satisfies readonly Pose[];

export const CLIMB_POSES = [
  'climb-0',
  'climb-1',
  'climb-2',
  'climb-3',
] as const satisfies readonly Pose[];

export const POSES: readonly Pose[] = [
  'stand',
  'bend',
  'kneel',
  'sit',
  'sip-start',
  'sip',
  'look',
  'camera-ready',
  'photo',
  ...WALK_POSES,
  ...CLIMB_POSES,
];
