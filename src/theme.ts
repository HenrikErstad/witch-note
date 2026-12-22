import React, { createContext, useContext } from 'react';
import type { ColorSchemeName } from 'react-native';

export type ColorMode = 'light' | 'dark';
export type ColorModeSetting = 'system' | ColorMode;

type ModeColors = {
  background: string;
  title: string;
  subtitle: string;
};

export type AppTheme = {
  mode: ColorMode;
  dark: boolean;
  statusBarStyle: 'dark' | 'light';
  colors: {
    background: string;
    surface: string;
    surfaceElevated: string;
    surfaceMuted: string;
    divider: string;
    text: string;
    textSecondary: string;
    textMuted: string;
    textSubtle: string;
    primary: string;
    primaryMuted: string;
    success: string;
    danger: string;
    shadow: string;
    staffCard: string;
    staffInk: string;
    staffCursor: string; // the red bar marking the note to play
  };
  modeColors: {
    practice: ModeColors;
    challenge: ModeColors;
    battle: ModeColors;
  };
  piano: {
    white: string;
    whiteBorder: string;
    whiteLabel: string;
    whiteMuted: string;
    black: string;
    blackLabel: string;
    correct: string;
    wrong: string;
    feedbackLabel: string;
  };
  chart: {
    axis: string;
    label: string;
    mutedBar: string;
  };
};

export function resolveColorMode(
  setting: ColorModeSetting,
  systemScheme: ColorSchemeName | null | undefined
): ColorMode {
  if (setting === 'light' || setting === 'dark') return setting;
  return systemScheme === 'dark' ? 'dark' : 'light';
}

// "Nightshade": sage paper and forest green by day; green-black, bone and
// chartreuse by night.
export const THEMES: Record<ColorMode, AppTheme> = {
  light: {
    mode: 'light',
    dark: false,
    statusBarStyle: 'dark',
    colors: {
      background: '#eceee4',
      surface: '#fafbf5',
      surfaceElevated: '#ffffff',
      surfaceMuted: '#dfe3d4',
      divider: '#d3d8c6',
      text: '#16201a',
      textSecondary: '#2d3a31',
      textMuted: '#5c6b60',
      textSubtle: '#8a978d',
      primary: '#2e6b45',
      primaryMuted: '#dcebdf',
      success: '#3c8a4f',
      danger: '#b23a3a',
      shadow: '#0c1210',
      staffCard: '#fbfcf7',
      staffInk: '#16201a',
      staffCursor: '#d92b2b',
    },
    modeColors: {
      practice: {
        background: '#cfe3c4',
        title: '#1f4a24',
        subtitle: '#3a6340',
      },
      challenge: {
        background: '#f0dcae',
        title: '#6b4a0c',
        subtitle: '#87642a',
      },
      battle: {
        background: '#d8d2ea',
        title: '#3b2f63',
        subtitle: '#5a4e82',
      },
    },
    // The keys stay plain black and white; only the answer states are themed.
    piano: {
      white: '#ffffff',
      whiteBorder: '#c8c8c8',
      whiteLabel: '#333333',
      whiteMuted: '#767676',
      black: '#111111',
      blackLabel: '#ffffff',
      correct: '#2f7442',
      wrong: '#b23a3a',
      feedbackLabel: '#ffffff',
    },
    chart: {
      axis: '#d3d8c6',
      label: '#5c6b60',
      mutedBar: '#f0dcae',
    },
  },
  dark: {
    mode: 'dark',
    dark: true,
    statusBarStyle: 'light',
    colors: {
      background: '#0c1210',
      surface: '#141c18',
      surfaceElevated: '#1a2520',
      surfaceMuted: '#1e2a24',
      divider: '#2a3a32',
      text: '#e6ebdf',
      textSecondary: '#c8d2c4',
      textMuted: '#93a397',
      textSubtle: '#6f7f73',
      primary: '#b9de6a',
      primaryMuted: '#24331a',
      success: '#7fd08f',
      danger: '#ef7a6d',
      shadow: '#000000',
      staffCard: '#e9eee0',
      staffInk: '#0c1210',
      staffCursor: '#d92b2b',
    },
    modeColors: {
      practice: {
        background: '#1d3324',
        title: '#cfeccf',
        subtitle: '#9fcca6',
      },
      challenge: {
        background: '#3a2f12',
        title: '#f2dc9a',
        subtitle: '#d4b968',
      },
      battle: {
        background: '#27233a',
        title: '#d6d0f2',
        subtitle: '#a9a0d4',
      },
    },
    piano: {
      white: '#f4f4f4',
      whiteBorder: '#3a3a3a',
      whiteLabel: '#222222',
      whiteMuted: '#6b6b6b',
      black: '#000000',
      blackLabel: '#f4f4f4',
      correct: '#7fd08f',
      wrong: '#ef7a6d',
      feedbackLabel: '#0c1210',
    },
    chart: {
      axis: '#2a3a32',
      label: '#93a397',
      mutedBar: '#3d5a2c',
    },
  },
};

const ThemeContext = createContext<AppTheme>(THEMES.light);
export const ThemeProvider = ThemeContext.Provider;

export function useTheme(): AppTheme {
  return useContext(ThemeContext);
}
