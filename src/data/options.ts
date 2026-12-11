// Fixed choices the editor picks from in the admin (select fields). Type-only imports here:
// the admin config test and the content schemas load this file outside of Vite.
import type { IconName } from './icons';

export const accents = ['blue', 'yellow', 'coral', 'violet'] as const;
export type Accent = (typeof accents)[number];

export const cardIcons = [
  'balloon',
  'rocketLaunch',
  'usersThree',
  'sunHorizon',
  'handshake',
  'confetti',
  'lightbulb',
  'park',
  'scroll',
  'handHeart',
  'babyCarriage',
  'graduationCap',
  'sealCheck',
  'chartLineUp',
  'smiley',
  'heartHalf',
  'fileText',
  'buildings',
] as const satisfies readonly IconName[];
export type CardIcon = (typeof cardIcons)[number];

export const socialIcons = ['instagram', 'facebook', 'telegram', 'viber', 'youtube'] as const satisfies readonly IconName[];

export const roleActions = ['instagram', 'email', 'support', 'link'] as const;
export type RoleAction = (typeof roleActions)[number];

export const projectLinkKinds = ['instagram', 'facebook', 'other'] as const;
