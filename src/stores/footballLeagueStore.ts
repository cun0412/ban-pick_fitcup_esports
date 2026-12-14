import { create } from 'zustand';
import {
  deleteFootballLeague,
  fetchFootballLeagues,
  saveFootballLeague,
  setActiveFootballLeague,
} from '../lib/api';
import {
  autoScheduleMatches,
  buildGroupsFromDraw,
  buildSampleTournament,
  buildStageMatches,
  calculateStandings,
  cloneTournamentForNewSeason,
  createEmptyTournament,
  drawGroups,
  generateKnockoutBracket,
  groupLetter,
  makeId,
  newSeed,
  propagateKnockout,
  rankBestAcrossGroups,
  type QualifierSlot,
  type ScheduleConstraints,
} from '../lib/football';
import type {
  DrawMode,
  HistoryEntry,
  LeagueRules,
  Match,
  Player,
  Stage,
  Team,
  Tournament,
  TournamentSummary,
} from '../lib/football/types';

interface FootballLeagueState {
  tournaments: TournamentSummary[];
  activeId: string | null;
  tournament: Tournament | null;
  history: HistoryEntry[];
  loading: boolean;
  saving: boolean;
  saveError: string | null;
  lastSavedAt: string | null;
  storage: 'postgres' | 'memory';
}

interface FootballLeagueActions {
  hydrate: (id?: string) => Promise<void>;
  createNewTournament: (name: string, season: string) => Promise<void>;
  loadSampleTournament: (teamCount: 8 | 12 | 16) => Promise<void>;
  cloneActiveTournament: (newName: string, newSeason: string) => Promise<void>;
  switchTournament: (id: string, makeActive?: boolean) => Promise<void>;
  removeTournament: (id: string) => Promise<void>;
  updateTournamentMeta: (patch: Partial<Tournament>) => void;
  updateRules: (patch: Partial<LeagueRules>) => void;
  updateStage: (stageId: string, patch: Partial<Stage>) => void;
  upsertTeam: (team: Team) => void;
  deleteTeam: (teamId: string) => void;
  upsertPlayer: (player: Player) => void;
  deletePlayer: (playerId: string) => void;
  clearTeamPlayers: (teamId: string) => void;
  runDrawForStage: (stageId: string, groupCount: number, mode: DrawMode, customSeed?: number) => void;
  toggleLockDraw: (stageId: string, locked: boolean) => void;
  applyManualGroups: (stageId: string, groups: Array<{ groupId: string; teamIds: string[] }>) => void;
  rebuildStageMatches: (stageId: string) => void;
  runAutoSchedule: (constraints: ScheduleConstraints, stageId?: string) => ReturnType<typeof autoScheduleMatches> | null;
  updateMatchSchedule: (matchId: string, patch: Partial<Match>) => void;
  saveMatchResult: (matchId: string, updated: Match, actor?: string) => { affectedCompletedMatches: Match[] };
  undoLastResult: () => void;
  confirmQualifiersAndBuildKnockout: (groupStageId: string, koStageId: string, customQualifiers?: QualifierSlot[]) => void;
  importTournamentJson: (t: Tournament) => Promise<void>;
}

let persistTimer: number | null = null;
let mutationVersion = 0;
let inFlightPersist = false;

function schedulePersist(get: () => FootballLeagueState & FootballLeagueActions, set: (p: Partial<FootballLeagueState>) => void) {
  mutationVersion += 1;
  if (persistTimer) clearTimeout(persistTimer);
  persistTimer = window.setTimeout(async () => {
    persistTimer = null;
    if (inFlightPersist) {
      // Đợi lần lưu đang chạy xong rồi lưu tiếp bản mới nhất
      schedulePersist(get, set);
      return;
    }
    const { tournament, history } = get();
    if (!tournament) return;
    const savedVersion = mutationVersion;
    inFlightPersist = true;
    set({ saving: true, saveError: null });
    try {
      const res = await saveFootballLeague(tournament, history);
      if (res.ok && res.tournament) {
        // Không ghi đè state tournament cục bộ bằng dữ liệu trả về cũ khi người dùng đang thao tác nhanh
        set({
          saving: false,
          saveError: null,
          lastSavedAt: res.tournament.updatedAt,
          storage: res.storage,
        });
      } else {
        set({ saving: false, saveError: res.error || 'Không thể lưu dữ liệu' });
      }
    } finally {
      inFlightPersist = false;
      if (mutationVersion !== savedVersion) {
        schedulePersist(get, set);
      }
    }
  }, 350);
}

export const useFootballLeagueStore = create<FootballLeagueState & FootballLeagueActions>((set, get) => ({
  tournaments: [],
  activeId: null,
  tournament: null,
  history: [],
  loading: false,
  saving: false,
  saveError: null,
  lastSavedAt: null,
  storage: 'memory',

  hydrate: async (id) => {
    set({ loading: true });
    const res = await fetchFootballLeagues(id);
    set({
      tournaments: res.tournaments,
      activeId: res.activeId,
      tournament: res.tournament,
      history: res.history,
      storage: res.storage,
      loading: false,
    });
  },

  createNewTournament: async (name, season) => {
    const trn = createEmptyTournament(name, season);
    set({ saving: true, saveError: null });
    const res = await saveFootballLeague(trn, [], true);
    if (res.ok && res.tournament) {
      await get().hydrate(res.tournament.id);
    }
    set({ saving: false });
  },

  loadSampleTournament: async (teamCount) => {
    const trn = buildSampleTournament(teamCount);
    set({ saving: true, saveError: null });
    const res = await saveFootballLeague(trn, [], true);
    if (res.ok && res.tournament) {
      await get().hydrate(res.tournament.id);
    }
    set({ saving: false });
  },

  cloneActiveTournament: async (newName, newSeason) => {
    const cur = get().tournament;
    if (!cur) return;
    const cloned = cloneTournamentForNewSeason(cur, newName, newSeason);
    set({ saving: true });
    const res = await saveFootballLeague(cloned, [], true);
    if (res.ok && res.tournament) {
      await get().hydrate(res.tournament.id);
    }
    set({ saving: false });
  },

  switchTournament: async (id, makeActive = true) => {
    if (makeActive) await setActiveFootballLeague(id);
    await get().hydrate(id);
  },

  removeTournament: async (id) => {
    await deleteFootballLeague(id);
    await get().hydrate();
  },

  updateTournamentMeta: (patch) => {
    const cur = get().tournament;
    if (!cur) return;
    set({ tournament: { ...cur, ...patch } });
    schedulePersist(get, set);
  },

  updateRules: (patch) => {
    const cur = get().tournament;
    if (!cur) return;
    set({ tournament: { ...cur, rules: { ...cur.rules, ...patch } } });
    schedulePersist(get, set);
  },

  updateStage: (stageId, patch) => {
    const cur = get().tournament;
    if (!cur) return;
    set({
      tournament: {
        ...cur,
        stages: cur.stages.map((s) => (s.id === stageId ? { ...s, ...patch } : s)),
      },
    });
    schedulePersist(get, set);
  },

  upsertTeam: (team) => {
    const cur = get().tournament;
    if (!cur) return;
    const exists = cur.teams.some((t) => t.id === team.id);
    const teams = exists
      ? cur.teams.map((t) => (t.id === team.id ? team : t))
      : [...cur.teams, team];
    set({ tournament: { ...cur, teams } });
    schedulePersist(get, set);
  },

  deleteTeam: (teamId) => {
    const cur = get().tournament;
    if (!cur) return;
    set({
      tournament: {
        ...cur,
        teams: cur.teams.filter((t) => t.id !== teamId),
        players: cur.players.filter((p) => p.teamId !== teamId),
      },
    });
    schedulePersist(get, set);
  },

  upsertPlayer: (player) => {
    const cur = get().tournament;
    if (!cur) return;
    const exists = cur.players.some((p) => p.id === player.id);
    const players = exists
      ? cur.players.map((p) => (p.id === player.id ? player : p))
      : [...cur.players, player];
    set({ tournament: { ...cur, players } });
    schedulePersist(get, set);
  },

  deletePlayer: (playerId) => {
    const cur = get().tournament;
    if (!cur) return;
    set({
      tournament: {
        ...cur,
        players: cur.players.filter((p) => p.id !== playerId),
      },
    });
    schedulePersist(get, set);
  },

  clearTeamPlayers: (teamId) => {
    const cur = get().tournament;
    if (!cur) return;
    set({
      tournament: {
        ...cur,
        players: cur.players.filter((p) => p.teamId !== teamId),
      },
    });
    schedulePersist(get, set);
  },

  runDrawForStage: (stageId, groupCount, mode, customSeed) => {
    const cur = get().tournament;
    if (!cur) return;
    const stage = cur.stages.find((s) => s.id === stageId);
    if (!stage || stage.drawLocked) return;

    const approved = cur.teams.filter((t) => t.status === 'approved');
    const seed = customSeed ?? newSeed();
    const res = drawGroups({
      teams: approved.map((t) => ({ id: t.id, pot: t.pot, avoidTag: t.avoidTag })),
      groupCount,
      mode,
      seed,
    });

    const groups = buildGroupsFromDraw(res.groups);
    const teamGroupMap = new Map<string, string>();
    groups.forEach((g) => g.teamIds.forEach((tid) => teamGroupMap.set(tid, g.id)));

    const drawRecord = {
      id: makeId('drw_'),
      stageId,
      seed: res.seed,
      mode,
      createdAt: new Date().toISOString(),
      locked: false,
      groups: groups.map((g) => ({ groupId: g.id, teamIds: g.teamIds })),
      steps: res.steps.map((st) => ({ teamId: st.teamId, groupId: groupLetter(st.groupIndex) })),
      warnings: res.warnings,
    };

    const updatedStage: Stage = {
      ...stage,
      groups,
      groupConfig: stage.groupConfig ? { ...stage.groupConfig, groupCount } : undefined,
    };
    const stageMatches = buildStageMatches(updatedStage, approved);
    const otherMatches = cur.matches.filter((m) => m.stageId !== stageId);

    set({
      tournament: {
        ...cur,
        teams: cur.teams.map((t) => ({ ...t, groupId: teamGroupMap.get(t.id) ?? null })),
        stages: cur.stages.map((s) => (s.id === stageId ? updatedStage : s)),
        matches: [...otherMatches, ...stageMatches],
        draws: [drawRecord, ...cur.draws],
      },
    });
    schedulePersist(get, set);
  },

  toggleLockDraw: (stageId, locked) => {
    const cur = get().tournament;
    if (!cur) return;
    set({
      tournament: {
        ...cur,
        stages: cur.stages.map((s) => (s.id === stageId ? { ...s, drawLocked: locked } : s)),
      },
    });
    schedulePersist(get, set);
  },

  applyManualGroups: (stageId, rawGroups) => {
    const cur = get().tournament;
    if (!cur) return;
    const stage = cur.stages.find((s) => s.id === stageId);
    if (!stage) return;

    const groups = rawGroups.map((g) => ({
      id: g.groupId,
      name: `Bảng ${g.groupId}`,
      teamIds: g.teamIds,
    }));
    const teamGroupMap = new Map<string, string>();
    groups.forEach((g) => g.teamIds.forEach((tid) => teamGroupMap.set(tid, g.id)));

    const updatedStage: Stage = { ...stage, groups };
    const stageMatches = buildStageMatches(updatedStage, cur.teams);
    const otherMatches = cur.matches.filter((m) => m.stageId !== stageId);

    set({
      tournament: {
        ...cur,
        teams: cur.teams.map((t) => ({ ...t, groupId: teamGroupMap.get(t.id) ?? null })),
        stages: cur.stages.map((s) => (s.id === stageId ? updatedStage : s)),
        matches: [...otherMatches, ...stageMatches],
      },
    });
    schedulePersist(get, set);
  },

  rebuildStageMatches: (stageId) => {
    const cur = get().tournament;
    if (!cur) return;
    const stage = cur.stages.find((s) => s.id === stageId);
    if (!stage) return;
    const generated = buildStageMatches(stage, cur.teams);
    const otherMatches = cur.matches.filter((m) => m.stageId !== stageId);
    set({ tournament: { ...cur, matches: [...otherMatches, ...generated] } });
    schedulePersist(get, set);
  },

  runAutoSchedule: (constraints, stageId) => {
    const cur = get().tournament;
    if (!cur) return null;
    const res = autoScheduleMatches({
      matches: cur.matches,
      teams: cur.teams,
      venues: cur.venues,
      externalBlockedSlots: cur.externalBlockedSlots,
      constraints,
      stageId,
    });
    set({ tournament: { ...cur, matches: res.matches } });
    schedulePersist(get, set);
    return res;
  },

  updateMatchSchedule: (matchId, patch) => {
    const cur = get().tournament;
    if (!cur) return;
    set({
      tournament: {
        ...cur,
        matches: cur.matches.map((m) => (m.id === matchId ? { ...m, ...patch } : m)),
      },
    });
    schedulePersist(get, set);
  },

  saveMatchResult: (matchId, updated, actor = 'BTC') => {
    const cur = get().tournament;
    if (!cur) return { affectedCompletedMatches: [] };
    const before = cur.matches.find((m) => m.id === matchId) ?? null;
    const nextList = cur.matches.map((m) => (m.id === matchId ? updated : m));
    const prop = propagateKnockout(nextList, cur.rules);

    const entry: HistoryEntry = {
      id: makeId('his_'),
      at: new Date().toISOString(),
      actor,
      action: `Cập nhật trận ${updated.code}`,
      matchId,
      before,
      after: updated,
    };

    set({
      tournament: { ...cur, matches: prop.matches },
      history: [entry, ...get().history].slice(0, 100),
    });
    schedulePersist(get, set);
    return { affectedCompletedMatches: prop.affectedCompletedMatches };
  },

  undoLastResult: () => {
    const { tournament, history } = get();
    if (!tournament) return;
    const idx = history.findIndex((h) => !h.undone && h.matchId && h.before);
    if (idx === -1) return;
    const target = history[idx];
    const restored = tournament.matches.map((m) =>
      m.id === target.matchId ? target.before! : m
    );
    const prop = propagateKnockout(restored, tournament.rules);
    const nextHistory = history.map((h, i) => (i === idx ? { ...h, undone: true } : h));
    set({
      tournament: { ...tournament, matches: prop.matches },
      history: nextHistory,
    });
    schedulePersist(get, set);
  },

  confirmQualifiersAndBuildKnockout: (groupStageId, koStageId, customQualifiers) => {
    const cur = get().tournament;
    if (!cur) return;
    const gStage = cur.stages.find((s) => s.id === groupStageId);
    const kStage = cur.stages.find((s) => s.id === koStageId);
    if (!gStage || !kStage) return;

    let qualifiers: QualifierSlot[] = customQualifiers ?? [];
    if (!customQualifiers) {
      const adv = gStage.groupConfig?.advancePerGroup ?? 2;
      const groupStandings = gStage.groups.map((g) => ({
        groupId: g.id,
        rows: calculateStandings({
          teamIds: g.teamIds,
          teams: cur.teams,
          matches: cur.matches,
          rules: cur.rules,
          stageId: gStage.id,
          groupId: g.id,
        }),
      }));

      // Lấy các đội nhất/nhì từng bảng theo thứ tự hạt giống
      for (let rank = 1; rank <= adv; rank++) {
        for (const gs of groupStandings) {
          const row = gs.rows.find((r) => r.rank === rank);
          if (row) {
            qualifiers.push({
              label: `${rank === 1 ? 'Nhất' : 'Nhì'} bảng ${gs.groupId}`,
              teamId: row.teamId,
              groupId: gs.groupId,
              source: { type: 'groupRank', stageId: gStage.id, groupId: gs.groupId, rank },
            });
          }
        }
      }

      if (gStage.groupConfig?.bestExtra) {
        const { rank, count } = gStage.groupConfig.bestExtra;
        const best = rankBestAcrossGroups(groupStandings, rank).slice(0, count);
        best.forEach((row, idx) => {
          qualifiers.push({
            label: `Hạng ${rank} xuất sắc #${idx + 1}`,
            teamId: row.teamId,
            groupId: row.groupId,
            source: { type: 'bestRanked', stageId: gStage.id, rank, index: idx + 1 },
          });
        });
      }
    }

    const koMatches = generateKnockoutBracket({
      stageId: kStage.id,
      qualifiers,
      thirdPlace: kStage.knockoutConfig?.thirdPlace ?? false,
      avoidSameGroup: kStage.knockoutConfig?.avoidSameGroup ?? true,
    });

    const otherMatches = cur.matches.filter((m) => m.stageId !== kStage.id);
    set({
      tournament: {
        ...cur,
        stages: cur.stages.map((s) =>
          s.id === gStage.id ? { ...s, qualifiersConfirmed: true } : s
        ),
        matches: [...otherMatches, ...koMatches],
      },
    });
    schedulePersist(get, set);
  },

  importTournamentJson: async (t) => {
    set({ saving: true });
    const res = await saveFootballLeague(t, [], true);
    if (res.ok && res.tournament) {
      await get().hydrate(res.tournament.id);
    }
    set({ saving: false });
  },
}));
