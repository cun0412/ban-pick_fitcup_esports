import { create } from 'zustand';
import { fetchAppConfig, saveAppConfig } from '../lib/api';
import { getServerNow, syncServerTime } from '../lib/serverTime';

const CONFIG_KEY = 'schedule-state-v1';

export type MatchStatus = 'vs' | 'next' | 'live' | 'done';

export interface ScheduleMatch {
  id: string;
  teamAName: string;
  teamALogo: string;
  teamBName: string;
  teamBLogo: string;
  scoreA: number;
  scoreB: number;
  status: MatchStatus; // 'vs' | 'next' | 'live' | 'done'
  boLabel: string;
}

export interface ScheduleState {
  tournamentName: string;
  tournamentSub: string;
  roundName: string;
  bgColor: string;
  accentColor: string;
  heroLeft: string;  // URL ảnh hero trái (có thể /heroes/xxx.jpg hoặc URL ngoài)
  heroRight: string; // URL ảnh hero phải
  matches: ScheduleMatch[];
  // Timer
  timerTotalSeconds: number; // số giây đặt ban đầu
  timerRunning: boolean;
  timerDeadline: number | null; // Date.now() + remaining khi Start
  timerPausedRemaining: number; // số giây còn lại khi Pause
  // BG style
  bgStyle: 'gradient-blue' | 'gradient-dark' | 'gradient-ember' | 'gradient-crimson' | 'custom';
  customBg: string; // URL ảnh nền tùy chỉnh
  watermarkImage: string; // Ảnh nền mờ (watermark) phủ nhẹ sau gradient
  watermarkOpacity: number; // 0..100
  watermarkBlur: number; // 0..24 px
  matchMotion: 'gentle' | 'static';
  showHeroes: boolean;
  gameIcon: string;
  gameLabel: string;
  footerLogo: string;
}

interface ScheduleActions {
  hydrate: () => Promise<void>;
  setTournamentName: (v: string) => void;
  setTournamentSub: (v: string) => void;
  setRoundName: (v: string) => void;
  setBgStyle: (v: ScheduleState['bgStyle']) => void;
  setCustomBg: (v: string) => void;
  setWatermarkImage: (v: string) => void;
  setWatermarkOpacity: (v: number) => void;
  setWatermarkBlur: (v: number) => void;
  setMatchMotion: (v: ScheduleState['matchMotion']) => void;
  setGameIcon: (v: string) => void;
  setGameLabel: (v: string) => void;
  setFooterLogo: (v: string) => void;
  setGamePreset: (preset: 'lq' | 'valorant') => void;
  setHeroLeft: (v: string) => void;
  setHeroRight: (v: string) => void;
  setShowHeroes: (v: boolean) => void;
  addMatch: () => void;
  updateMatch: (id: string, patch: Partial<ScheduleMatch>) => void;
  removeMatch: (id: string) => void;
  moveMatch: (id: string, dir: 'up' | 'down') => void;
  // Timer actions
  timerStart: () => void;
  timerPause: () => void;
  timerReset: (seconds?: number) => void;
  setTimerTotal: (seconds: number) => void;
}

function newMatch(): ScheduleMatch {
  return {
    id: Math.random().toString(36).slice(2, 10),
    teamAName: 'Đội A',
    teamALogo: '',
    teamBName: 'Đội B',
    teamBLogo: '',
    scoreA: 0,
    scoreB: 0,
    status: 'vs',
    boLabel: 'BO1',
  };
}

const DEFAULT_STATE: ScheduleState = {
  tournamentName: 'ĐẠI HỘI THỂ THAO TOÀN QUỐC',
  tournamentSub: 'Lần thứ X · 2026 · Liên Quân Mobile',
  roundName: 'VÒNG BẢNG',
  bgColor: '#1a3a8f',
  accentColor: '#FFB800',
  heroLeft: '/heroes/zata.jpg',
  heroRight: '/heroes/thane.jpg',
  matches: [newMatch()],
  timerTotalSeconds: 5 * 60,
  timerRunning: false,
  timerDeadline: null,
  timerPausedRemaining: 5 * 60,
  bgStyle: 'gradient-blue',
  customBg: '',
  watermarkImage: '/fitcup-s3-banner.jpg',
  watermarkOpacity: 24,
  watermarkBlur: 8,
  matchMotion: 'gentle',
  showHeroes: true,
  gameIcon: '/icon-lq.png',
  gameLabel: 'LIÊN QUÂN MOBILE',
  footerLogo: '/logo-lq.png',
};

let saveTimer: number | null = null;
function persist(s: ScheduleState) {
  if (saveTimer) clearTimeout(saveTimer);
  const snapshot = buildSchedulePayload(s);
  saveTimer = window.setTimeout(() => {
    saveAppConfig(CONFIG_KEY, snapshot);
  }, 400);
}

export const useScheduleStore = create<ScheduleState & ScheduleActions>((set, get) => ({
  ...DEFAULT_STATE,

  hydrate: async () => {
    await syncServerTime();
    const saved = await fetchAppConfig<Partial<ScheduleState>>(CONFIG_KEY);
    if (saved) {
      set((prev) => {
        const now = getServerNow();
        const savedRunning = Boolean(saved.timerRunning && saved.timerDeadline);
        const deadlineValid = savedRunning && (saved.timerDeadline as number) > now;
        const pausedRemaining = deadlineValid
          ? Math.max(0, Math.ceil(((saved.timerDeadline as number) - now) / 1000))
          : savedRunning
          ? 0
          : saved.timerPausedRemaining ?? saved.timerTotalSeconds ?? prev.timerTotalSeconds;

        return {
          ...prev,
          ...saved,
          timerRunning: deadlineValid,
          timerDeadline: deadlineValid ? (saved.timerDeadline as number) : null,
          timerPausedRemaining: pausedRemaining,
        };
      });
    }
  },

  setTournamentName: (v) => set((s) => { const n = { ...s, tournamentName: v }; persist(n); return n; }),
  setTournamentSub: (v) => set((s) => { const n = { ...s, tournamentSub: v }; persist(n); return n; }),
  setRoundName: (v) => set((s) => { const n = { ...s, roundName: v }; persist(n); return n; }),
  setBgStyle: (v) => set((s) => { const n = { ...s, bgStyle: v }; persist(n); return n; }),
  setCustomBg: (v) => set((s) => { const n = { ...s, customBg: v }; persist(n); return n; }),
  setWatermarkImage: (v) => set((s) => { const n = { ...s, watermarkImage: v }; persist(n); return n; }),
  setWatermarkOpacity: (v) => set((s) => { const n = { ...s, watermarkOpacity: v }; persist(n); return n; }),
  setWatermarkBlur: (v) => set((s) => { const n = { ...s, watermarkBlur: v }; persist(n); return n; }),
  setMatchMotion: (v) => set((s) => { const n = { ...s, matchMotion: v }; persist(n); return n; }),
  setGameIcon: (v) => set((s) => { const n = { ...s, gameIcon: v }; persist(n); return n; }),
  setGameLabel: (v) => set((s) => { const n = { ...s, gameLabel: v }; persist(n); return n; }),
  setFooterLogo: (v) => set((s) => { const n = { ...s, footerLogo: v }; persist(n); return n; }),
  setGamePreset: (preset) =>
    set((s) => {
      const n =
        preset === 'valorant'
          ? { ...s, gameIcon: '/icon-valorant.svg', gameLabel: 'VALORANT', footerLogo: '/logo-valorant.svg' }
          : { ...s, gameIcon: '/icon-lq.png', gameLabel: 'LIÊN QUÂN MOBILE', footerLogo: '/logo-lq.png' };
      persist(n);
      return n;
    }),
  setHeroLeft: (v) => set((s) => { const n = { ...s, heroLeft: v }; persist(n); return n; }),
  setHeroRight: (v) => set((s) => { const n = { ...s, heroRight: v }; persist(n); return n; }),
  setShowHeroes: (v) => set((s) => { const n = { ...s, showHeroes: v }; persist(n); return n; }),

  addMatch: () =>
    set((s) => {
      const n = { ...s, matches: [...s.matches, newMatch()] };
      persist(n);
      return n;
    }),

  updateMatch: (id, patch) =>
    set((s) => {
      const n = {
        ...s,
        matches: s.matches.map((m) => (m.id === id ? { ...m, ...patch } : m)),
      };
      persist(n);
      return n;
    }),

  removeMatch: (id) =>
    set((s) => {
      const n = { ...s, matches: s.matches.filter((m) => m.id !== id) };
      persist(n);
      return n;
    }),

  moveMatch: (id, dir) =>
    set((s) => {
      const idx = s.matches.findIndex((m) => m.id === id);
      if (idx < 0) return s;
      const arr = [...s.matches];
      const swap = dir === 'up' ? idx - 1 : idx + 1;
      if (swap < 0 || swap >= arr.length) return s;
      [arr[idx], arr[swap]] = [arr[swap], arr[idx]];
      const n = { ...s, matches: arr };
      persist(n);
      return n;
    }),

  timerStart: () =>
    set((s) => {
      const remaining = s.timerPausedRemaining > 0 ? s.timerPausedRemaining : s.timerTotalSeconds;
      const n: ScheduleState = {
        ...s,
        timerRunning: true,
        timerDeadline: getServerNow() + remaining * 1000,
      };
      persist(n);
      return n;
    }),

  timerPause: () =>
    set((s) => {
      if (!s.timerRunning || !s.timerDeadline) return s;
      const remaining = Math.max(0, Math.ceil((s.timerDeadline - getServerNow()) / 1000));
      const n: ScheduleState = {
        ...s,
        timerRunning: false,
        timerDeadline: null,
        timerPausedRemaining: remaining,
      };
      persist(n);
      return n;
    }),

  timerReset: (seconds) =>
    set((s) => {
      const total = seconds !== undefined ? seconds : s.timerTotalSeconds;
      const n: ScheduleState = {
        ...s,
        timerRunning: false,
        timerDeadline: null,
        timerTotalSeconds: total,
        timerPausedRemaining: total,
      };
      persist(n);
      return n;
    }),

  setTimerTotal: (seconds) =>
    set((s) => {
      const n = { ...s, timerTotalSeconds: seconds, timerPausedRemaining: seconds };
      persist(n);
      return n;
    }),
}));

/** Tạo snapshot để broadcast qua useBroadcast */
export function buildSchedulePayload(s: ScheduleState): ScheduleState {
  return {
    tournamentName: s.tournamentName,
    tournamentSub: s.tournamentSub,
    roundName: s.roundName,
    bgColor: s.bgColor,
    accentColor: s.accentColor,
    heroLeft: s.heroLeft,
    heroRight: s.heroRight,
    matches: s.matches,
    timerTotalSeconds: s.timerTotalSeconds,
    timerRunning: s.timerRunning,
    timerDeadline: s.timerDeadline,
    timerPausedRemaining: s.timerPausedRemaining,
    bgStyle: s.bgStyle,
    customBg: s.customBg,
    watermarkImage: s.watermarkImage ?? '/fitcup-s3-banner.jpg',
    watermarkOpacity: s.watermarkOpacity ?? 24,
    watermarkBlur: s.watermarkBlur ?? 8,
    matchMotion: s.matchMotion ?? 'gentle',
    showHeroes: s.showHeroes,
    gameIcon: s.gameIcon ?? '/icon-lq.png',
    gameLabel: s.gameLabel ?? 'LIÊN QUÂN MOBILE',
    footerLogo: s.footerLogo ?? '/logo-lq.png',
  };
}
