import type {
  PixelCatIdleStyle,
  PixelCatPace,
  PixelCatSize,
} from './pixelCatSprites';

export type ThemePresetId =
  | 'arctic-frost'
  | 'obsidian-void'
  | 'crimson-noir'
  | 'neon-violet'
  | 'frost-monochrome'
  | 'alabaster-quartz'
  | 'pearl-lilac'
  | 'glacier-mist'
  | 'custom';

export type ThemeMode = 'dark' | 'light' | 'system';
export type ResolvedThemeMode = 'dark' | 'light';
export type GlassIntensity = 'subtle' | 'frosted' | 'ultra';
export type VisualizerMode = 'spectrum' | 'wave' | 'radial' | 'bars';
export type WaveStyle = 'cartoony' | 'neon-ribbon' | 'rolling-tide' | 'minimal';
export type WaveSpeed = 'still' | 'gentle' | 'lively';
export type CornerStyle = 'sharp' | 'rounded' | 'pill';

export interface ThemeSettings {
  presetId: ThemePresetId;
  mode: ThemeMode;
  bgColor: string;
  surfaceColor: string;
  accentColor: string;
  glassIntensity: GlassIntensity;
  smoothTransitions: boolean;
  visualizerMode: VisualizerMode;
  visualizerSensitivity: number;
  pixelCatEnabled: boolean;
  pixelCatPace: PixelCatPace;
  pixelCatSize: PixelCatSize;
  pixelCatIdleStyle: PixelCatIdleStyle;
  waveStyle: WaveStyle;
  waveSpeed: WaveSpeed;
  showConstellation: boolean;
  showBokehSparks: boolean;
  cornerStyle: CornerStyle;
}

export interface ThemePresetDefinition {
  id: Exclude<ThemePresetId, 'custom'>;
  mode: 'dark' | 'light';
  name: string;
  tagline: string;
  bgColor: string;
  surfaceColor: string;
  accentColor: string;
}

export const THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'arctic-frost',
    mode: 'dark',
    name: 'Obsidian Violet',
    tagline: 'Pitch-black void, smoked dark glass & purple mist',
    bgColor: '#000000',
    surfaceColor: '#08070f',
    accentColor: '#a855f7',
  },
  {
    id: 'obsidian-void',
    mode: 'dark',
    name: 'Obsidian Platinum',
    tagline: 'Pitch carbon & warm ivory titanium',
    bgColor: '#000000',
    surfaceColor: '#08080b',
    accentColor: '#ede6da',
  },
  {
    id: 'crimson-noir',
    mode: 'dark',
    name: 'Crimson Noir',
    tagline: 'Volcanic charcoal & deep ruby',
    bgColor: '#060304',
    surfaceColor: '#10080b',
    accentColor: '#f43f5e',
  },
  {
    id: 'neon-violet',
    mode: 'dark',
    name: 'Royal Amethyst',
    tagline: 'Deep obsidian & luminous lilac',
    bgColor: '#020106',
    surfaceColor: '#0b0816',
    accentColor: '#c084fc',
  },
  {
    id: 'frost-monochrome',
    mode: 'dark',
    name: 'Abyss Indigo',
    tagline: 'Midnight black & cool frosted indigo',
    bgColor: '#02040a',
    surfaceColor: '#090d1a',
    accentColor: '#818cf8',
  },
];

export const LIGHT_THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'alabaster-quartz',
    mode: 'light',
    name: 'Alabaster Quartz',
    tagline: 'Luminous frost glass & crisp violet accent',
    bgColor: '#f4f3f9',
    surfaceColor: '#ffffff',
    accentColor: '#7c3aed',
  },
  {
    id: 'pearl-lilac',
    mode: 'light',
    name: 'Pearl Rosewater',
    tagline: 'Soft satin porcelain & rose magenta ink',
    bgColor: '#faf4f7',
    surfaceColor: '#ffffff',
    accentColor: '#e11d48',
  },
  {
    id: 'glacier-mist',
    mode: 'light',
    name: 'Glacier Sky',
    tagline: 'Nordic frosted daylight & sapphire',
    bgColor: '#f1f5fb',
    surfaceColor: '#ffffff',
    accentColor: '#4f46e5',
  },
];

export const ALL_THEME_PRESETS: ThemePresetDefinition[] = [
  ...THEME_PRESETS,
  ...LIGHT_THEME_PRESETS,
];

export const DEFAULT_THEME_SETTINGS: ThemeSettings = {
  presetId: 'arctic-frost',
  mode: 'dark',
  bgColor: '#000000',
  surfaceColor: '#08070f',
  accentColor: '#a855f7',
  glassIntensity: 'frosted',
  smoothTransitions: true,
  visualizerMode: 'spectrum',
  visualizerSensitivity: 1.15,
  pixelCatEnabled: true,
  pixelCatPace: 'classic',
  pixelCatSize: 'md',
  pixelCatIdleStyle: 'playful',
  waveStyle: 'cartoony',
  waveSpeed: 'gentle',
  showConstellation: true,
  showBokehSparks: true,
  cornerStyle: 'rounded',
};

export const THEME_STORAGE_KEY = 'lux_unblocker_theme_v2';

export function normalizeHexColor(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return fallback;
}

function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = normalizeHexColor(hex, '#000000').slice(1);
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function shiftHexColor(hex: string, delta: number): string {
  const { r, g, b } = parseHexRgb(hex);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (n: number) => clamp(n).toString(16).padStart(2, '0');
  return `#${toHex(r + delta)}${toHex(g + delta)}${toHex(b + delta)}`;
}

export function computeContrastForeground(accentHex: string): string {
  const { r, g, b } = parseHexRgb(accentHex);
  const toLinear = (channel: number) => {
    const c = channel / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance >= 0.42 ? '#031326' : '#ffffff';
}

export function resolveEffectiveThemeMode(mode: ThemeMode): 'dark' | 'light' {
  if (mode === 'light') return 'light';
  if (mode === 'dark') return 'dark';
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  return 'dark';
}

export function normalizeThemeSettings(raw: unknown): ThemeSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_THEME_SETTINGS;
  const obj = raw as Partial<ThemeSettings>;
  const validPreset =
    obj.presetId === 'arctic-frost' ||
    obj.presetId === 'obsidian-void' ||
    obj.presetId === 'crimson-noir' ||
    obj.presetId === 'neon-violet' ||
    obj.presetId === 'frost-monochrome' ||
    obj.presetId === 'alabaster-quartz' ||
    obj.presetId === 'pearl-lilac' ||
    obj.presetId === 'glacier-mist' ||
    obj.presetId === 'custom'
      ? obj.presetId
      : 'arctic-frost';

  const mode: ThemeMode =
    obj.mode === 'light' || obj.mode === 'dark' || obj.mode === 'system' ? obj.mode : 'dark';
  const glassIntensity: GlassIntensity =
    obj.glassIntensity === 'subtle' ||
    obj.glassIntensity === 'frosted' ||
    obj.glassIntensity === 'ultra'
      ? obj.glassIntensity
      : 'frosted';
  const visualizerMode: VisualizerMode =
    obj.visualizerMode === 'spectrum' ||
    obj.visualizerMode === 'wave' ||
    obj.visualizerMode === 'radial' ||
    obj.visualizerMode === 'bars'
      ? obj.visualizerMode
      : 'spectrum';
  const rawSens = Number(obj.visualizerSensitivity);
  const visualizerSensitivity =
    Number.isFinite(rawSens) && rawSens >= 0.4 && rawSens <= 2.5
      ? Number(rawSens.toFixed(2))
      : DEFAULT_THEME_SETTINGS.visualizerSensitivity;

  const pixelCatPace: PixelCatPace =
    obj.pixelCatPace === 'chill' || obj.pixelCatPace === 'classic' || obj.pixelCatPace === 'brisk'
      ? obj.pixelCatPace
      : DEFAULT_THEME_SETTINGS.pixelCatPace;
  const pixelCatSize: PixelCatSize =
    obj.pixelCatSize === 'sm' || obj.pixelCatSize === 'md' || obj.pixelCatSize === 'lg'
      ? obj.pixelCatSize
      : DEFAULT_THEME_SETTINGS.pixelCatSize;
  const pixelCatIdleStyle: PixelCatIdleStyle =
    obj.pixelCatIdleStyle === 'playful' || obj.pixelCatIdleStyle === 'loaf'
      ? obj.pixelCatIdleStyle
      : DEFAULT_THEME_SETTINGS.pixelCatIdleStyle;

  const waveStyle: WaveStyle =
    obj.waveStyle === 'cartoony' ||
    obj.waveStyle === 'neon-ribbon' ||
    obj.waveStyle === 'rolling-tide' ||
    obj.waveStyle === 'minimal'
      ? obj.waveStyle
      : DEFAULT_THEME_SETTINGS.waveStyle;
  const waveSpeed: WaveSpeed =
    obj.waveSpeed === 'still' || obj.waveSpeed === 'gentle' || obj.waveSpeed === 'lively'
      ? obj.waveSpeed
      : DEFAULT_THEME_SETTINGS.waveSpeed;
  const cornerStyle: CornerStyle =
    obj.cornerStyle === 'sharp' || obj.cornerStyle === 'rounded' || obj.cornerStyle === 'pill'
      ? obj.cornerStyle
      : DEFAULT_THEME_SETTINGS.cornerStyle;

  return {
    presetId: validPreset,
    mode,
    bgColor: normalizeHexColor(obj.bgColor, DEFAULT_THEME_SETTINGS.bgColor),
    surfaceColor: normalizeHexColor(obj.surfaceColor, DEFAULT_THEME_SETTINGS.surfaceColor),
    accentColor: normalizeHexColor(obj.accentColor, DEFAULT_THEME_SETTINGS.accentColor),
    glassIntensity,
    smoothTransitions:
      typeof obj.smoothTransitions === 'boolean'
        ? obj.smoothTransitions
        : DEFAULT_THEME_SETTINGS.smoothTransitions,
    visualizerMode,
    visualizerSensitivity,
    pixelCatEnabled:
      typeof obj.pixelCatEnabled === 'boolean'
        ? obj.pixelCatEnabled
        : DEFAULT_THEME_SETTINGS.pixelCatEnabled,
    pixelCatPace,
    pixelCatSize,
    pixelCatIdleStyle,
    waveStyle,
    waveSpeed,
    showConstellation:
      typeof obj.showConstellation === 'boolean'
        ? obj.showConstellation
        : DEFAULT_THEME_SETTINGS.showConstellation,
    showBokehSparks:
      typeof obj.showBokehSparks === 'boolean'
        ? obj.showBokehSparks
        : DEFAULT_THEME_SETTINGS.showBokehSparks,
    cornerStyle,
  };
}

export function getPresetThemeSettings(
  presetId: Exclude<ThemePresetId, 'custom'>,
  prev?: Partial<ThemeSettings>,
): ThemeSettings {
  const found = ALL_THEME_PRESETS.find((p) => p.id === presetId) ?? THEME_PRESETS[0];
  return {
    ...DEFAULT_THEME_SETTINGS,
    ...prev,
    presetId: found.id,
    mode: found.mode,
    bgColor: found.bgColor,
    surfaceColor: found.surfaceColor,
    accentColor: found.accentColor,
  };
}

export function buildThemeCssVariables(theme: ThemeSettings): Record<string, string> {
  const effectiveMode = resolveEffectiveThemeMode(theme.mode);
  const isLight = effectiveMode === 'light';
  const fallbackBg = isLight ? '#f4f3f9' : DEFAULT_THEME_SETTINGS.bgColor;
  const fallbackSurface = isLight ? '#ffffff' : DEFAULT_THEME_SETTINGS.surfaceColor;
  const bg = normalizeHexColor(theme.bgColor, fallbackBg);
  const surface = normalizeHexColor(theme.surfaceColor, fallbackSurface);
  const accent = normalizeHexColor(theme.accentColor, DEFAULT_THEME_SETTINGS.accentColor);
  const { r, g, b } = parseHexRgb(accent);
  const { r: sr, g: sg, b: sb } = parseHexRgb(surface);
  const surfaceHover = shiftHexColor(surface, isLight ? -8 : 14);

  const blurPx =
    theme.glassIntensity === 'subtle'
      ? '14px'
      : theme.glassIntensity === 'ultra'
        ? '44px'
        : '28px';

  const cardRadius =
    theme.cornerStyle === 'sharp'
      ? '10px'
      : theme.cornerStyle === 'pill'
        ? '26px'
        : '16px';

  const cardAlphaTop = isLight
    ? theme.glassIntensity === 'subtle'
      ? 0.92
      : theme.glassIntensity === 'ultra'
        ? 0.66
        : 0.78
    : theme.glassIntensity === 'subtle'
      ? 0.92
      : theme.glassIntensity === 'ultra'
        ? 0.56
        : 0.74;

  const cardAlphaBot = isLight
    ? theme.glassIntensity === 'subtle'
      ? 0.96
      : theme.glassIntensity === 'ultra'
        ? 0.74
        : 0.88
    : theme.glassIntensity === 'subtle'
      ? 0.96
      : theme.glassIntensity === 'ultra'
        ? 0.72
        : 0.88;

  return {
    '--lux-bg': bg,
    '--lux-surface': surface,
    '--lux-surface-hover': surfaceHover,
    '--lux-accent': accent,
    '--lux-accent-fg': computeContrastForeground(accent),
    '--lux-accent-soft': `rgba(${r}, ${g}, ${b}, ${isLight ? 0.14 : 0.16})`,
    '--lux-glow': `rgba(${r}, ${g}, ${b}, ${isLight ? 0.24 : 0.36})`,
    '--lux-border': isLight ? 'rgba(17, 19, 34, 0.11)' : 'rgba(216, 204, 255, 0.14)',
    '--lux-border-strong': `rgba(${r}, ${g}, ${b}, ${isLight ? 0.42 : 0.48})`,
    '--lux-text': isLight ? '#111322' : '#f8faff',
    '--lux-muted': isLight ? '#51566f' : '#b5b2cc',
    '--lux-glass-blur': blurPx,
    '--lux-card-radius': cardRadius,
    '--lux-card-bg-top': `rgba(${sr}, ${sg}, ${sb}, ${cardAlphaTop})`,
    '--lux-card-bg-bot': `rgba(${sr}, ${sg}, ${sb}, ${cardAlphaBot})`,
    '--lux-glass-bg': `linear-gradient(180deg, rgba(${sr}, ${sg}, ${sb}, ${cardAlphaTop}) 0%, rgba(${sr}, ${sg}, ${sb}, ${cardAlphaBot}) 100%)`,
    '--lux-glass-bg-strong': `rgba(${sr}, ${sg}, ${sb}, ${isLight ? 0.92 : 0.94})`,
    '--lux-rail-bg': isLight
      ? `rgba(${sr}, ${sg}, ${sb}, ${theme.glassIntensity === 'subtle' ? 0.86 : 0.72})`
      : `rgba(${sr}, ${sg}, ${sb}, ${theme.glassIntensity === 'subtle' ? 0.8 : 0.46})`,
    '--lux-glass-rail-bg': isLight
      ? `linear-gradient(180deg, rgba(${sr}, ${sg}, ${sb}, ${theme.glassIntensity === 'subtle' ? 0.88 : 0.74}) 0%, rgba(${sr}, ${sg}, ${sb}, 0.66) 100%)`
      : `linear-gradient(180deg, rgba(${sr}, ${sg}, ${sb}, ${theme.glassIntensity === 'subtle' ? 0.82 : 0.48}) 0%, rgba(${sr}, ${sg}, ${sb}, 0.34) 100%)`,
    '--lux-input-bg': isLight ? 'rgba(255, 255, 255, 0.82)' : 'rgba(7, 7, 13, 0.76)',
  };
}

export function applyThemeToDocument(theme: ThemeSettings): void {
  if (typeof document === 'undefined') return;
  const effectiveMode = resolveEffectiveThemeMode(theme.mode);
  const vars = buildThemeCssVariables(theme);
  const root = document.documentElement;
  root.classList.toggle('dark', effectiveMode === 'dark');
  root.classList.toggle('lux-no-transitions', !theme.smoothTransitions);
  root.dataset.themeMode = effectiveMode;
  root.dataset.glassIntensity = theme.glassIntensity;
  root.dataset.cornerStyle = theme.cornerStyle;
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }
}

export function readStoredThemeSettings(): ThemeSettings {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) return DEFAULT_THEME_SETTINGS;
    return normalizeThemeSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_THEME_SETTINGS;
  }
}

export function saveStoredThemeSettings(theme: ThemeSettings): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(theme));
  } catch {
    // ignore storage quota errors
  }
}
