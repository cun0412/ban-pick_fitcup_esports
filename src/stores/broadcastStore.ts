import { create } from 'zustand';
import { fetchAppConfig, saveAppConfig } from '../lib/api';
import { getServerNow, syncServerTime } from '../lib/serverTime';

const BROADCAST_CONFIG_KEY = 'broadcast-state-v1';

export interface PlayerProfile {
  id: string;
  ign: string;
  fullName: string;
  role: string;
  unit: string;
  photoUrl: string;
  agent?: string;
}

export interface ResultGameRow {
  gameNumber: number;
  winner: 'A' | 'B';
  duration: string;
}

export interface StandingsRow {
  id: string;
  teamName: string;
  logo: string;
  played: number;
  won: number;
  lost: number;
  diff: number;
  points: number;
}

export interface StandingsGroup {
  id: string;
  name: string;
  rows: StandingsRow[];
}

export interface BracketMatch {
  id: string;
  roundLabel: string;
  bracket: 'upper' | 'lower' | 'grand';
  teamA: string;
  teamB: string;
  scoreA: number;
  scoreB: number;
  live?: boolean;
}

export interface BroadcastState {
  playersA: PlayerProfile[];
  playersB: PlayerProfile[];

  // Timer chung cho Starting / Intermission
  countdownTotal: number;
  countdownRunning: boolean;
  countdownDeadline: number | null;
  countdownPausedRemaining: number;

  startingOpeningMatch: string;

  intermissionNextMatch: string;
  intermissionLastMatch: string;
  intermissionLastScoreA: number;
  intermissionLastScoreB: number;

  endingTitle: string;
  endingSubtitle: string;

  pauseVisible: boolean;
  pauseMode: 'banner' | 'fullscreen';
  pauseMessage: string;

  previewBoLabel: string;
  previewMatchTime: string;
  previewRecordA: string;
  previewRecordB: string;

  lineupSide: 'both' | 'left' | 'right';

  scorebugVisible: boolean;
  scorebugStyle: 'center' | 'corner';
  scorebugShortA: string;
  scorebugShortB: string;
  scorebugScoreA: number;
  scorebugScoreB: number;
  scorebugBoLabel: string;
  scorebugGameNumber: number;

  resultScoreA: number;
  resultScoreB: number;
  resultGames: ResultGameRow[];
  resultMvpIgn: string;
  resultMvpTeam: 'A' | 'B';
  resultMvpRole: string;
  resultMvpPhoto: string;

  standingsGroups: StandingsGroup[];

  bracketFormat: 'single4' | 'single8' | 'single16' | 'double';
  bracketMatches: BracketMatch[];

  lowerThirdVisible: boolean;
  lowerThirdMode: 'caster' | 'player' | 'announcement';
  lowerThirdTitle: string;
  lowerThirdSubtitle: string;
  lowerThirdBadge: string;
  lowerThirdAutoHideSec: number;

  tickerVisible: boolean;
  tickerSpeedSec: number;
  tickerItems: string[];

  castCamCount: 1 | 2;
  caster1Name: string;
  caster1Title: string;
  caster2Name: string;
  caster2Title: string;

  sponsorsRotateSec: number;
  sponsorsShowOrganizer: boolean;

  championTeamName: string;
  championTeamLogo: string;
  championRosterText: string;
  championSubtitle: string;

  masterActiveScene: string;
}

function makeDefaultPlayers(prefix: string): PlayerProfile[] {
  const roles = ['Đường Tà Thần', 'Đi Rừng', 'Đường Giữa', 'Xạ Thủ', 'Trợ Thủ'];
  return roles.map((role, i) => ({
    id: `${prefix}-${i + 1}`,
    ign: `${prefix} Tuyển thủ ${i + 1}`,
    fullName: '',
    role,
    unit: 'Khoa CNTT',
    photoUrl: '',
    agent: '',
  }));
}

export const DEFAULT_BROADCAST_STATE: BroadcastState = {
  playersA: makeDefaultPlayers('A'),
  playersB: makeDefaultPlayers('B'),

  countdownTotal: 300,
  countdownRunning: false,
  countdownDeadline: null,
  countdownPausedRemaining: 300,

  startingOpeningMatch: 'Trận mở màn · Vòng bảng',
  intermissionNextMatch: 'Trận tiếp theo đang chuẩn bị',
  intermissionLastMatch: 'Trận vừa kết thúc',
  intermissionLastScoreA: 1,
  intermissionLastScoreB: 0,

  endingTitle: 'CẢM ƠN ĐÃ THEO DÕI',
  endingSubtitle: 'Hẹn gặp lại ở những trận đấu tiếp theo của giải đấu',

  pauseVisible: false,
  pauseMode: 'banner',
  pauseMessage: 'Tạm dừng kỹ thuật — Vui lòng chờ trong giây lát',

  previewBoLabel: 'BO3',
  previewMatchTime: '19:30',
  previewRecordA: '2W - 0L',
  previewRecordB: '1W - 1L',

  lineupSide: 'both',

  scorebugVisible: true,
  scorebugStyle: 'center',
  scorebugShortA: 'TEAM A',
  scorebugShortB: 'TEAM B',
  scorebugScoreA: 0,
  scorebugScoreB: 0,
  scorebugBoLabel: 'BO3',
  scorebugGameNumber: 1,

  resultScoreA: 2,
  resultScoreB: 1,
  resultGames: [
    { gameNumber: 1, winner: 'A', duration: '15:24' },
    { gameNumber: 2, winner: 'B', duration: '18:05' },
    { gameNumber: 3, winner: 'A', duration: '14:42' },
  ],
  resultMvpIgn: 'MVP PLAYER',
  resultMvpTeam: 'A',
  resultMvpRole: 'Đi Rừng',
  resultMvpPhoto: '',

  standingsGroups: [
    {
      id: 'group-a',
      name: 'Bảng A',
      rows: [
        { id: 'r1', teamName: 'Đội 1', logo: '', played: 2, won: 2, lost: 0, diff: 3, points: 6 },
        { id: 'r2', teamName: 'Đội 2', logo: '', played: 2, won: 1, lost: 1, diff: 0, points: 3 },
        { id: 'r3', teamName: 'Đội 3', logo: '', played: 2, won: 0, lost: 2, diff: -3, points: 0 },
      ],
    },
  ],

  bracketFormat: 'single4',
  bracketMatches: [
    { id: 'sf1', roundLabel: 'Bán kết 1', bracket: 'upper', teamA: 'Đội 1', teamB: 'Đội 4', scoreA: 2, scoreB: 0 },
    { id: 'sf2', roundLabel: 'Bán kết 2', bracket: 'upper', teamA: 'Đội 2', teamB: 'Đội 3', scoreA: 1, scoreB: 1, live: true },
    { id: 'gf', roundLabel: 'Chung kết', bracket: 'grand', teamA: 'Thắng BK1', teamB: 'Thắng BK2', scoreA: 0, scoreB: 0 },
  ],

  lowerThirdVisible: false,
  lowerThirdMode: 'caster',
  lowerThirdTitle: 'Bình luận viên',
  lowerThirdSubtitle: 'Phân tích trực tiếp trận đấu',
  lowerThirdBadge: 'LIVE CAST',
  lowerThirdAutoHideSec: 0,

  tickerVisible: true,
  tickerSpeedSec: 24,
  tickerItems: [
    'Chào mừng các bạn đến với sóng livestream trực tiếp giải đấu FIT CUP Season 3',
    'Theo dõi lịch thi đấu và kết quả cập nhật liên tục trên fanpage Khoa CNTT',
  ],

  castCamCount: 2,
  caster1Name: 'BLV 1',
  caster1Title: 'Bình luận viên chính',
  caster2Name: 'BLV 2',
  caster2Title: 'Phân tích viên',

  sponsorsRotateSec: 5,
  sponsorsShowOrganizer: true,

  championTeamName: 'NHÀ VÔ ĐỊCH',
  championTeamLogo: '',
  championRosterText: 'Đội hình vô địch giải đấu',
  championSubtitle: 'VÔ ĐỊCH MÙA GIẢI',

  masterActiveScene: '/overlay/starting',
};

let saveTimer: number | null = null;
function persistBroadcast(s: BroadcastState) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveAppConfig(BROADCAST_CONFIG_KEY, s);
  }, 300);
}

export function extractBroadcastPayload(s: BroadcastState): BroadcastState {
  const { ...rest } = s;
  // Strip functions if passed store state
  const out: any = {};
  for (const key of Object.keys(DEFAULT_BROADCAST_STATE) as (keyof BroadcastState)[]) {
    out[key] = rest[key];
  }
  return out as BroadcastState;
}

interface BroadcastActions {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  patchState: (patch: Partial<BroadcastState>) => void;
  updatePlayer: (team: 'A' | 'B', index: number, patch: Partial<PlayerProfile>) => void;
  countdownStart: () => void;
  countdownPause: () => void;
  countdownReset: (seconds?: number) => void;
  setCountdownTotal: (seconds: number) => void;
}

export const useBroadcastStore = create<BroadcastState & BroadcastActions>((set) => ({
  ...DEFAULT_BROADCAST_STATE,
  hydrated: false,

  hydrate: async () => {
    await syncServerTime();
    const saved = await fetchAppConfig<Partial<BroadcastState>>(BROADCAST_CONFIG_KEY);
    if (saved) {
      set((prev) => {
        const now = getServerNow();
        const running = Boolean(saved.countdownRunning && saved.countdownDeadline);
        const valid = running && (saved.countdownDeadline as number) > now;
        const pausedRem = valid
          ? Math.max(0, Math.ceil(((saved.countdownDeadline as number) - now) / 1000))
          : running
          ? 0
          : saved.countdownPausedRemaining ?? saved.countdownTotal ?? prev.countdownTotal;
        return {
          ...prev,
          ...saved,
          countdownRunning: valid,
          countdownDeadline: valid ? (saved.countdownDeadline as number) : null,
          countdownPausedRemaining: pausedRem,
          hydrated: true,
        };
      });
    } else {
      set({ hydrated: true });
    }
  },

  patchState: (patch) =>
    set((s) => {
      const next = { ...extractBroadcastPayload(s), ...patch };
      persistBroadcast(next);
      return next;
    }),

  updatePlayer: (team, index, patch) =>
    set((s) => {
      const key = team === 'A' ? 'playersA' : 'playersB';
      const arr = [...s[key]];
      if (!arr[index]) return s;
      arr[index] = { ...arr[index], ...patch };
      const next = { ...extractBroadcastPayload(s), [key]: arr };
      persistBroadcast(next);
      return next;
    }),

  countdownStart: () =>
    set((s) => {
      const rem = s.countdownPausedRemaining > 0 ? s.countdownPausedRemaining : s.countdownTotal;
      const next: BroadcastState = {
        ...extractBroadcastPayload(s),
        countdownRunning: true,
        countdownDeadline: getServerNow() + rem * 1000,
      };
      persistBroadcast(next);
      return next;
    }),

  countdownPause: () =>
    set((s) => {
      if (!s.countdownRunning || !s.countdownDeadline) return s;
      const rem = Math.max(0, Math.ceil((s.countdownDeadline - getServerNow()) / 1000));
      const next: BroadcastState = {
        ...extractBroadcastPayload(s),
        countdownRunning: false,
        countdownDeadline: null,
        countdownPausedRemaining: rem,
      };
      persistBroadcast(next);
      return next;
    }),

  countdownReset: (seconds) =>
    set((s) => {
      const total = seconds !== undefined ? seconds : s.countdownTotal;
      const next: BroadcastState = {
        ...extractBroadcastPayload(s),
        countdownRunning: false,
        countdownDeadline: null,
        countdownTotal: total,
        countdownPausedRemaining: total,
      };
      persistBroadcast(next);
      return next;
    }),

  setCountdownTotal: (seconds) =>
    set((s) => {
      const next: BroadcastState = {
        ...extractBroadcastPayload(s),
        countdownTotal: seconds,
        countdownPausedRemaining: seconds,
      };
      persistBroadcast(next);
      return next;
    }),
}));
