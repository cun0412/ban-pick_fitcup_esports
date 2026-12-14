import { create } from 'zustand';
import { fetchAppConfig, saveAppConfig } from '../lib/api';

const DRAW_CONFIG_KEY = 'draw-state-v1';

export interface DrawTeam {
  id: string;
  name: string;
  logo: string;
}

export interface DrawGroup {
  id: string;
  name: string;
  slots: (DrawTeam | null)[];
}

export interface DrawHistoryItem {
  team: DrawTeam;
  groupIdx: number;
  slotIdx: number;
}

export interface DrawState {
  title: string;
  mode: 'groups' | 'matchups';
  poolTeams: DrawTeam[];
  groups: DrawGroup[];
  activeDrawTeam: DrawTeam | null;
  activeTargetLabel: string;
  isDrawing: boolean;
  history: DrawHistoryItem[];
}

function makeGroups(count: number, slotsPerGroup: number, mode: 'groups' | 'matchups'): DrawGroup[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `grp-${i + 1}`,
    name: mode === 'matchups' ? `Cặp đấu ${i + 1}` : `Bảng ${String.fromCharCode(65 + i)}`,
    slots: Array.from({ length: slotsPerGroup }, () => null),
  }));
}

const DEFAULT_TEAMS: DrawTeam[] = Array.from({ length: 8 }, (_, i) => ({
  id: `dt-${i + 1}`,
  name: `Đội ${i + 1}`,
  logo: '',
}));

export const DEFAULT_DRAW_STATE: DrawState = {
  title: 'BỐC THĂM CHIA BẢNG GIẢI ĐẤU',
  mode: 'groups',
  poolTeams: DEFAULT_TEAMS,
  groups: makeGroups(2, 4, 'groups'),
  activeDrawTeam: null,
  activeTargetLabel: '',
  isDrawing: false,
  history: [],
};

let saveTimer: number | null = null;
function persistDraw(s: DrawState) {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    saveAppConfig(DRAW_CONFIG_KEY, s);
  }, 300);
}

export function extractDrawPayload(s: DrawState): DrawState {
  return {
    title: s.title,
    mode: s.mode,
    poolTeams: s.poolTeams,
    groups: s.groups,
    activeDrawTeam: s.activeDrawTeam,
    activeTargetLabel: s.activeTargetLabel,
    isDrawing: s.isDrawing,
    history: s.history,
  };
}

function findNextEmptySlot(groups: DrawGroup[]): { groupIdx: number; slotIdx: number } | null {
  // Chia đều từng lượt (vòng tròn qua các bảng) để cân bằng
  const maxSlots = Math.max(0, ...groups.map((g) => g.slots.length));
  for (let s = 0; s < maxSlots; s++) {
    for (let g = 0; g < groups.length; g++) {
      if (s < groups[g].slots.length && groups[g].slots[s] === null) {
        return { groupIdx: g, slotIdx: s };
      }
    }
  }
  return null;
}

interface DrawActions {
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setTitle: (title: string) => void;
  configureLayout: (mode: 'groups' | 'matchups', groupCount: number, slotsPerGroup: number) => void;
  addTeam: (name: string, logo?: string) => void;
  updatePoolTeam: (id: string, patch: Partial<DrawTeam>) => void;
  removePoolTeam: (id: string) => void;
  importTeamsText: (raw: string) => void;
  setDrawing: (isDrawing: boolean, previewTeam?: DrawTeam | null, targetLabel?: string) => void;
  commitDraw: (teamId: string) => void;
  undoDraw: () => void;
  resetDraw: () => void;
}

export const useDrawStore = create<DrawState & DrawActions>((set) => ({
  ...DEFAULT_DRAW_STATE,
  hydrated: false,

  hydrate: async () => {
    const saved = await fetchAppConfig<Partial<DrawState>>(DRAW_CONFIG_KEY);
    if (saved) {
      set((prev) => ({
        ...prev,
        ...saved,
        isDrawing: false,
        hydrated: true,
      }));
    } else {
      set({ hydrated: true });
    }
  },

  setTitle: (title) =>
    set((s) => {
      const next = { ...extractDrawPayload(s), title };
      persistDraw(next);
      return next;
    }),

  configureLayout: (mode, groupCount, slotsPerGroup) =>
    set((s) => {
      const returnedTeams: DrawTeam[] = [];
      for (const g of s.groups) {
        for (const sl of g.slots) {
          if (sl) returnedTeams.push(sl);
        }
      }
      const next: DrawState = {
        ...extractDrawPayload(s),
        mode,
        groups: makeGroups(groupCount, slotsPerGroup, mode),
        poolTeams: [...s.poolTeams, ...returnedTeams],
        activeDrawTeam: null,
        activeTargetLabel: '',
        isDrawing: false,
        history: [],
      };
      persistDraw(next);
      return next;
    }),

  addTeam: (name, logo = '') =>
    set((s) => {
      const trimmed = name.trim();
      if (!trimmed) return s;
      const next: DrawState = {
        ...extractDrawPayload(s),
        poolTeams: [
          ...s.poolTeams,
          { id: Math.random().toString(36).slice(2, 9), name: trimmed, logo },
        ],
      };
      persistDraw(next);
      return next;
    }),

  updatePoolTeam: (id, patch) =>
    set((s) => {
      const next: DrawState = {
        ...extractDrawPayload(s),
        poolTeams: s.poolTeams.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      };
      persistDraw(next);
      return next;
    }),

  removePoolTeam: (id) =>
    set((s) => {
      const next: DrawState = {
        ...extractDrawPayload(s),
        poolTeams: s.poolTeams.filter((t) => t.id !== id),
      };
      persistDraw(next);
      return next;
    }),

  importTeamsText: (raw) =>
    set((s) => {
      const names = raw
        .split('\n')
        .map((x) => x.trim())
        .filter(Boolean);
      if (names.length === 0) return s;
      const teams: DrawTeam[] = names.map((name, i) => ({
        id: `dt-${Date.now()}-${i}`,
        name,
        logo: '',
      }));
      const next: DrawState = {
        ...extractDrawPayload(s),
        poolTeams: teams,
        groups: makeGroups(
          s.groups.length,
          s.groups[0]?.slots.length || 4,
          s.mode
        ),
        activeDrawTeam: null,
        activeTargetLabel: '',
        isDrawing: false,
        history: [],
      };
      persistDraw(next);
      return next;
    }),

  setDrawing: (isDrawing, previewTeam = null, targetLabel = '') =>
    set((s) => ({
      ...extractDrawPayload(s),
      isDrawing,
      activeDrawTeam: previewTeam ?? s.activeDrawTeam,
      activeTargetLabel: targetLabel || s.activeTargetLabel,
    })),

  commitDraw: (teamId) =>
    set((s) => {
      const team = s.poolTeams.find((t) => t.id === teamId);
      const target = findNextEmptySlot(s.groups);
      if (!team || !target) {
        return { ...extractDrawPayload(s), isDrawing: false };
      }
      const nextGroups = s.groups.map((g, gi) =>
        gi === target.groupIdx
          ? {
              ...g,
              slots: g.slots.map((sl, si) => (si === target.slotIdx ? team : sl)),
            }
          : g
      );
      const targetGroup = nextGroups[target.groupIdx];
      const next: DrawState = {
        ...extractDrawPayload(s),
        poolTeams: s.poolTeams.filter((t) => t.id !== teamId),
        groups: nextGroups,
        activeDrawTeam: team,
        activeTargetLabel: `${targetGroup.name} · Vị trí ${target.slotIdx + 1}`,
        isDrawing: false,
        history: [
          ...s.history,
          { team, groupIdx: target.groupIdx, slotIdx: target.slotIdx },
        ],
      };
      persistDraw(next);
      return next;
    }),

  undoDraw: () =>
    set((s) => {
      if (s.history.length === 0) return s;
      const last = s.history[s.history.length - 1];
      const nextGroups = s.groups.map((g, gi) =>
        gi === last.groupIdx
          ? {
              ...g,
              slots: g.slots.map((sl, si) => (si === last.slotIdx ? null : sl)),
            }
          : g
      );
      const prevHist = s.history.slice(0, -1);
      const prevActive = prevHist[prevHist.length - 1];
      const next: DrawState = {
        ...extractDrawPayload(s),
        poolTeams: [...s.poolTeams, last.team],
        groups: nextGroups,
        activeDrawTeam: prevActive ? prevActive.team : null,
        activeTargetLabel: prevActive
          ? `${nextGroups[prevActive.groupIdx]?.name} · Vị trí ${prevActive.slotIdx + 1}`
          : '',
        isDrawing: false,
        history: prevHist,
      };
      persistDraw(next);
      return next;
    }),

  resetDraw: () =>
    set((s) => {
      const returned: DrawTeam[] = [];
      for (const g of s.groups) {
        for (const sl of g.slots) {
          if (sl) returned.push(sl);
        }
      }
      const next: DrawState = {
        ...extractDrawPayload(s),
        poolTeams: [...s.poolTeams, ...returned],
        groups: makeGroups(
          s.groups.length,
          s.groups[0]?.slots.length || 4,
          s.mode
        ),
        activeDrawTeam: null,
        activeTargetLabel: '',
        isDrawing: false,
        history: [],
      };
      persistDraw(next);
      return next;
    }),
}));
