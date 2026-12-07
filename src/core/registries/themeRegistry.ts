export type ThemePresetId = 'academic-light' | 'warm-paper' | 'midnight-focus';

export interface ThemePreset {
  id: ThemePresetId;
  nameKey: string;
  descriptionKey: string;
  isDark: boolean;
  preview: {
    bg: string;
    surface: string;
    accent: string;
    text: string;
  };
}

export const EDITABLE_THEME_TOKENS = [
  '--bg-canvas',
  '--bg-surface',
  '--bg-elevated',
  '--text-primary',
  '--text-secondary',
  '--accent-primary',
] as const;

export type EditableThemeToken = (typeof EDITABLE_THEME_TOKENS)[number];

class ThemeRegistry {
  private readonly presets = new Map<string, ThemePreset>();

  register(preset: ThemePreset): void {
    this.presets.set(preset.id, preset);
  }

  get(id: string): ThemePreset | undefined {
    return this.presets.get(id);
  }

  getAll(): ThemePreset[] {
    return Array.from(this.presets.values());
  }
}

export const themeRegistry = new ThemeRegistry();

themeRegistry.register({
  id: 'academic-light',
  nameKey: 'theme.academicLight',
  descriptionKey: 'theme.academicLightDesc',
  isDark: false,
  preview: {
    bg: '#f8fafc',
    surface: '#ffffff',
    accent: '#4f46e5',
    text: '#0f172a',
  },
});

themeRegistry.register({
  id: 'warm-paper',
  nameKey: 'theme.warmPaper',
  descriptionKey: 'theme.warmPaperDesc',
  isDark: false,
  preview: {
    bg: '#f5f4ed',
    surface: '#faf9f5',
    accent: '#c96442',
    text: '#141413',
  },
});

themeRegistry.register({
  id: 'midnight-focus',
  nameKey: 'theme.midnightFocus',
  descriptionKey: 'theme.midnightFocusDesc',
  isDark: true,
  preview: {
    bg: '#0b1120',
    surface: '#111827',
    accent: '#6366f1',
    text: '#f1f5f9',
  },
});
