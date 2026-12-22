import type { ThemePreference } from '../core/theme/theme.types';

export interface ThemeOption {
  readonly label: string;
  readonly value: ThemePreference;
}

/** The choices offered by ThemeSwitch (shared/components/theme-switch), used in the header and the mobile menu. */
export const THEME_OPTIONS: readonly ThemeOption[] = [
  { label: 'Light', value: 'light' },
  { label: 'Dark', value: 'dark' },
  { label: 'System', value: 'system' },
];
