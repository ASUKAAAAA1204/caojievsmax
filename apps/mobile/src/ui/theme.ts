export const sacredTheme = {
  colors: {
    background: '#F5F7FA',
    backgroundDeep: '#0F1217',
    panel: 'rgba(255,255,255,0.72)',
    panelStrong: 'rgba(255,255,255,0.88)',
    panelDark: 'rgba(15,18,23,0.72)',
    line: 'rgba(154,176,201,0.34)',
    lineStrong: '#9FBAD3',
    primary: '#78909C',
    glow: '#FFFFFF',
    accent: '#EAD2A8',
    text: '#1F2A33',
    textSoft: '#5F6E7A',
    textDim: '#91A1AD',
    danger: '#C86B6B'
  },
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 28
  },
  radius: {
    sm: 8,
    md: 10,
    lg: 14,
    pill: 999
  }
} as const;

export type SacredTheme = typeof sacredTheme;
