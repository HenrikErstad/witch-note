import React from 'react';
import Svg, { Path } from 'react-native-svg';

interface Props {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

// Outline icons on a 24×24 grid, drawn with a single stroked path.
function strokeIcon(d: string, defaultStroke = 2) {
  return function Icon({ size = 24, color = '#007aff', strokeWidth }: Props) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d={d}
          stroke={color}
          strokeWidth={strokeWidth ?? defaultStroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  };
}

export const MenuIcon = strokeIcon('M4 7h16M4 12h16M4 17h16', 2.2);

export const NoteIcon = strokeIcon(
  'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'
);

export const TimerIcon = strokeIcon(
  'M12 8v5l3 2M9 2h6M12 2v3M20 13a8 8 0 1 1-16 0 8 8 0 0 1 16 0z'
);

export const PeopleIcon = strokeIcon(
  'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8'
);

export const CheckIcon = strokeIcon('M5 12l5 5 9-10', 2.6);

export const BackIcon = strokeIcon('M19 12H5M12 19l-7-7 7-7', 2.2);

export const ChevronRightIcon = strokeIcon('M9 6l6 6-6 6', 2.4);
