import { create } from 'zustand';
import { fetchAppConfig, saveAppConfig } from '../lib/api';

const THEME_CONFIG_KEY = 'theme-config-v1';

export type ThemeBgType =
  | 'transparent'
  | 'chroma'
  | 'solid'
  | 'gradient'
  | 'image'
  | 'video';

export interface ThemeBackgroundConfig {
  bgType: ThemeBgType;
  solidColor: string;
  gradientId: string;
  bgImageUrl: string;
  bgVideoUrl: string;
  watermarkUrl?: string; // Ảnh mờ phủ nhẹ sau gradient/solid
  watermarkOpacity?: number; // 0..100
  watermarkBlur?: number; // 0..24
  dim: number; // 0..90
  blur: number; // 0..24
  vignette: number; // 0..100
  patternOpacity: number; // 0..100
}

export interface SponsorItem {
  id: string;
  name: string;
  logoUrl: string;
  tier?: string;
}

export interface SocialItem {
  id: string;
  platform: string;
  label: string;
}

export interface ThemeConfig {
  tournamentName: string;
  season: string;
  roundName: string;
  tournamentLogo: string;
  organizerLabel: string;
  sponsors: SponsorItem[];
  socials: SocialItem[];
  primaryColor: string;
  secondaryColor: string;
  teamAColor: string;
  teamBColor: string;
  background: ThemeBackgroundConfig;
  perOverlayBg: Record<string, Partial<ThemeBackgroundConfig>>;
}

export const GRADIENT_PRESETS: { id: string; name: string; css: string }[] = [
  {
    id: 'fitcup-ember',
    name: 'FIT CUP S3 (Đỏ lửa & Carbon)',
    css: 'linear-gradient(135deg, #09060A 0%, #240B08 42%, #471408 75%, #0D070A 100%)',
  },
  {
    id: 'national-blue',
    name: 'Đại hội Thể thao (Xanh giải đấu)',
    css: 'linear-gradient(135deg, #07133A 0%, #102B7A 45%, #1A40A8 75%, #081234 100%)',
  },
  {
    id: 'obsidian-gold',
    name: 'Chung kết (Than chì & Vàng đồng)',
    css: 'linear-gradient(135deg, #0A0B10 0%, #18171D 48%, #2D220D 82%, #090A0E 100%)',
  },
  {
    id: 'crimson-steel',
    name: 'Valorant (Thép tối & Đỏ thẫm)',
    css: 'linear-gradient(135deg, #0B0F17 0%, #192130 50%, #3E121A 88%, #0C1018 100%)',
  },
  {
    id: 'midnight-navy',
    name: 'Đêm thi đấu (Xanh đen sâu)',
    css: 'linear-gradient(135deg, #060913 0%, #0E1832 50%, #132245 80%, #070B16 100%)',
  },
  {
    id: 'emerald-arena',
    name: 'Đấu trường Xanh lục bảo',
    css: 'linear-gradient(135deg, #06110E 0%, #0B2620 50%, #113C31 82%, #06100D 100%)',
  },
];

export const DEFAULT_THEME_BACKGROUND: ThemeBackgroundConfig = {
  bgType: 'gradient',
  solidColor: '#090d14',
  gradientId: 'fitcup-ember',
  bgImageUrl: '/fitcup-s3-banner.jpg',
  bgVideoUrl: '',
  watermarkUrl: '/fitcup-s3-banner.jpg',
  watermarkOpacity: 22,
  watermarkBlur: 8,
  dim: 35,
  blur: 0,
  vignette: 45,
  patternOpacity: 40,
};

export const DEFAULT_THEME_CONFIG: ThemeConfig = {
  tournamentName: 'FIT CUP SEASON 3',
  season: '2026',
  roundName: 'VÒNG BẢNG',
  tournamentLogo: '/logo-neu.png',
  organizerLabel: 'Liên Chi Đoàn Khoa Công nghệ Thông tin · NEU',
  sponsors: [],
  socials: [
    { id: 'fb', platform: 'Facebook', label: 'fb.com/fitcup.neu' },
    { id: 'yt', platform: 'YouTube', label: 'FIT NEU Esports' },
  ],
  primaryColor: '#FF4D1A',
  secondaryColor: '#FFB800',
  teamAColor: '#2B82FF',
  teamBColor: '#FF343F',
  background: DEFAULT_THEME_BACKGROUND,
  perOverlayBg: {},
};

let saveTimer: number | null = null;
function persistTheme(cfg: ThemeConfig) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveAppConfig(THEME_CONFIG_KEY, cfg);
  }, 300);
}

export function extractThemePayload(s: ThemeConfig): ThemeConfig {
  return {
    tournamentName: s.tournamentName,
    season: s.season,
    roundName: s.roundName,
    tournamentLogo: s.tournamentLogo,
    organizerLabel: s.organizerLabel,
    sponsors: s.sponsors,
    socials: s.socials,
    primaryColor: s.primaryColor,
    secondaryColor: s.secondaryColor,
    teamAColor: s.teamAColor,
    teamBColor: s.teamBColor,
    background: s.background,
    perOverlayBg: s.perOverlayBg,
  };
}

interface ThemeActions {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  updateTheme: (patch: Partial<ThemeConfig>) => void;
  updateBackground: (patch: Partial<ThemeBackgroundConfig>) => void;
  setOverlayBgOverride: (
    overlayId: string,
    patch: Partial<ThemeBackgroundConfig> | null
  ) => void;
  importThemeJson: (cfg: ThemeConfig) => void;
  resetTheme: () => void;
}

export const useThemeStore = create<ThemeConfig & ThemeActions>((set) => ({
  ...DEFAULT_THEME_CONFIG,
  hydrated: false,

  hydrate: async () => {
    const saved = await fetchAppConfig<Partial<ThemeConfig>>(THEME_CONFIG_KEY);
    if (saved) {
      set((prev) => ({
        ...prev,
        ...saved,
        background: { ...DEFAULT_THEME_BACKGROUND, ...(saved.background || {}) },
        perOverlayBg: saved.perOverlayBg || {},
        sponsors: Array.isArray(saved.sponsors) ? saved.sponsors : prev.sponsors,
        socials: Array.isArray(saved.socials) ? saved.socials : prev.socials,
        hydrated: true,
      }));
    } else {
      set({ hydrated: true });
    }
  },

  updateTheme: (patch) =>
    set((s) => {
      const next = { ...extractThemePayload(s), ...patch };
      persistTheme(next);
      return next;
    }),

  updateBackground: (patch) =>
    set((s) => {
      const next: ThemeConfig = {
        ...extractThemePayload(s),
        background: { ...s.background, ...patch },
      };
      persistTheme(next);
      return next;
    }),

  setOverlayBgOverride: (overlayId, patch) =>
    set((s) => {
      const nextMap = { ...s.perOverlayBg };
      if (patch === null) {
        delete nextMap[overlayId];
      } else {
        nextMap[overlayId] = { ...(nextMap[overlayId] || {}), ...patch };
      }
      const next: ThemeConfig = {
        ...extractThemePayload(s),
        perOverlayBg: nextMap,
      };
      persistTheme(next);
      return next;
    }),

  importThemeJson: (cfg) =>
    set(() => {
      const next: ThemeConfig = {
        ...DEFAULT_THEME_CONFIG,
        ...cfg,
        background: { ...DEFAULT_THEME_BACKGROUND, ...(cfg.background || {}) },
        perOverlayBg: cfg.perOverlayBg || {},
      };
      persistTheme(next);
      return { ...next, hydrated: true };
    }),

  resetTheme: () => {
    persistTheme(DEFAULT_THEME_CONFIG);
    set({ ...DEFAULT_THEME_CONFIG, hydrated: true });
  },
}));
