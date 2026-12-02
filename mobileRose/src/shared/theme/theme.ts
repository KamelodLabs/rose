export type ColorScheme = 'light' | 'dark';

export type ThemeColors = {
  canvas: string;
  surface: string;
  raised: string;
  inset: string;
  ink: string;
  muted: string;
  line: string;
  controlLine: string;
  primary: string;
  primaryHover: string;
  primaryPressed: string;
  onPrimary: string;
  context: string;
  onContext: string;
  focus: string;
  chartPhysical: string;
  chartFinancial: string;
  danger: string;
  dangerBg: string;
  warning: string;
  warningBg: string;
  success: string;
  successBg: string;
  info: string;
  infoBg: string;
};

export type Theme = {
  scheme: ColorScheme;
  colors: ThemeColors;
  fonts: {
    display: string;
    sans: string;
    mono: string;
  };
  spacing: {
    xs: number;
    sm: number;
    md: number;
    lg: number;
    xl: number;
    xxl: number;
    xxxl: number;
  };
  radii: {
    control: number;
    container: number;
    overlay: number;
  };
  layout: {
    screenPadding: number;
    minTarget: number;
    tabBarMin: number;
  };
  type: {
    display: number;
    title: number;
    heading: number;
    body: number;
    small: number;
    label: number;
    metric: number;
  };
};

const fonts = {
  display: 'SpaceGrotesk',
  sans: 'InstrumentSans',
  mono: 'SourceCodePro',
} as const;

const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

const radii = {
  control: 10,
  container: 14,
  overlay: 20,
} as const;

const layout = {
  screenPadding: 16,
  minTarget: 44,
  tabBarMin: 49,
} as const;

const type = {
  display: 28,
  title: 22,
  heading: 16,
  body: 14,
  small: 12,
  label: 11,
  metric: 34,
} as const;

// Interim palette: pinned KDL dist/css/native.css (Native light; a dark system gets Native AMOLED).
const lightColors: ThemeColors = {
  canvas: '#F1F3F4',
  surface: '#FFFFFF',
  raised: '#FBFCFD',
  inset: '#E1E3E4',
  ink: '#191C1D',
  muted: '#444748',
  line: '#C4C7C8',
  controlLine: '#747879',
  primary: '#E4002B',
  primaryHover: '#C20025',
  primaryPressed: '#9F001E',
  onPrimary: '#FFFFFF',
  context: '#E3F3FF',
  onContext: '#001E2C',
  focus: '#1F4B61',
  chartPhysical: '#9F001E',
  chartFinancial: '#1F4B61',
  danger: '#BA1A1A',
  dangerBg: '#FCE8E6',
  warning: '#8C5000',
  warningBg: '#FFF1D6',
  success: '#146C2E',
  successBg: '#E5F4E8',
  info: '#001E2C',
  infoBg: '#E3F3FF',
};

const amoledColors: ThemeColors = {
  canvas: '#000000',
  surface: '#0B0D0E',
  raised: '#16191B',
  inset: '#000000',
  ink: '#F1F3F4',
  muted: '#C4C7C8',
  line: '#444748',
  controlLine: '#9EA2A3',
  primary: '#FF7186',
  primaryHover: '#FFB3BA',
  primaryPressed: '#FFDAD7',
  onPrimary: '#50000F',
  context: '#003549',
  onContext: '#E3F3FF',
  focus: '#9CC6E0',
  chartPhysical: '#FFB3BA',
  chartFinancial: '#9CC6E0',
  danger: '#FFB4AB',
  dangerBg: '#410E0B',
  warning: '#FFCF80',
  warningBg: '#442A00',
  success: '#8DD99B',
  successBg: '#123C22',
  info: '#E3F3FF',
  infoBg: '#003549',
};

export const themes: Record<ColorScheme, Theme> = {
  light: {
    scheme: 'light',
    colors: lightColors,
    fonts,
    spacing,
    radii,
    layout,
    type,
  },
  dark: {
    scheme: 'dark',
    colors: amoledColors,
    fonts,
    spacing,
    radii,
    layout,
    type,
  },
};

export function tint(hex: string, alpha: string): string {
  return `${hex}${alpha}`;
}
