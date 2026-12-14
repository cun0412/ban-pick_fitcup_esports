import { groupLetter } from './groups';
import { EMPTY_REFEREES } from './matchResult';
import { generateRoundRobin } from './roundRobin';
import { makeId } from './rng';
import type {
  Group,
  LeagueRules,
  Match,
  Player,
  PlayerPosition,
  Stage,
  Team,
  Tournament,
  Venue,
} from './types';

export const DEFAULT_LEAGUE_RULES: LeagueRules = {
  pointsWin: 3,
  pointsDraw: 1,
  pointsLoss: 0,
  forfeitScore: { winner: 3, loser: 0 },
  forfeitPointsPenalty: 0,
  tiebreakers: ['h2h', 'goalDiff', 'goalsFor', 'fairPlay', 'drawLot'],
  fairPlay: { yellow: 1, red: 3 },
  minPlayers: 7,
  maxPlayers: 16,
  suspension: {
    yellowThreshold: 2,
    yellowBanMatches: 1,
    redBanMatches: 1,
    resetYellowsAfterGroup: true,
  },
  matchDurationMin: 50,
};

export function createEmptyTournament(name = 'FIT CUP S3', season = '2026'): Tournament {
  const now = new Date().toISOString();
  const groupStageId = makeId('stg_');
  const koStageId = makeId('stg_');
  const venueId = makeId('ven_');

  return {
    id: makeId('trn_'),
    name,
    season,
    logo: '',
    status: 'draft',
    startDate: '2026-11-22',
    endDate: '2027-01-07',
    rules: { ...DEFAULT_LEAGUE_RULES },
    stages: [
      {
        id: groupStageId,
        type: 'group',
        name: 'Vòng bảng',
        order: 1,
        nextStageId: koStageId,
        groupConfig: {
          groupCount: 3,
          legs: 1,
          advancePerGroup: 2,
          bestExtra: { rank: 3, count: 2 },
        },
        groups: [],
        drawLocked: false,
        qualifiersConfirmed: false,
        dateRange: { from: '2026-11-29', to: '2026-12-15' },
      },
      {
        id: koStageId,
        type: 'knockout',
        name: 'Vòng loại trực tiếp',
        order: 2,
        nextStageId: null,
        knockoutConfig: { thirdPlace: true, avoidSameGroup: true },
        groups: [],
        drawLocked: false,
        qualifiersConfirmed: false,
        dateRange: { from: '2026-12-18', to: '2027-01-07' },
      },
    ],
    teams: [],
    players: [],
    venues: [
      {
        id: venueId,
        name: 'Sân 1 - Khu liên hợp thể thao',
        note: 'Sân 7 người',
        availability: [{ from: '2026-11-22', to: '2027-01-07' }],
        dailyWindows: [
          { start: '14:00', end: '18:00' },
          { start: '18:30', end: '21:30' },
        ],
      },
    ],
    matches: [],
    draws: [],
    sponsors: [],
    livestreamUrl: '',
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}

const SAMPLE_TEAM_TEMPLATES: Array<{
  name: string;
  shortName: string;
  color: string;
  avoidTag: string;
}> = [
  { name: 'FIT K65 United', shortName: 'F65', color: '#2B82FF', avoidTag: 'K65' },
  { name: 'Cyber K66 FC', shortName: 'C66', color: '#FF343F', avoidTag: 'K66' },
  { name: 'AI Warriors', shortName: 'AIW', color: '#FF8C00', avoidTag: 'AI' },
  { name: 'SE Eagles', shortName: 'SEE', color: '#22C55E', avoidTag: 'SE' },
  { name: 'Data Phoenix', shortName: 'DPH', color: '#06B6D4', avoidTag: 'DS' },
  { name: 'Cloud Strikers', shortName: 'CLS', color: '#EAB308', avoidTag: 'K65' },
  { name: 'Net Titans', shortName: 'NTT', color: '#3B82F6', avoidTag: 'K66' },
  { name: 'DevOps Rangers', shortName: 'DOR', color: '#EF4444', avoidTag: 'SE' },
  { name: 'Algo Panthers', shortName: 'ALP', color: '#10B981', avoidTag: 'AI' },
  { name: 'Byte Spartans', shortName: 'BSP', color: '#F97316', avoidTag: 'K67' },
  { name: 'Kernel Wolves', shortName: 'KNW', color: '#6366F1', avoidTag: 'K67' },
  { name: 'Stack Legends', shortName: 'STL', color: '#EC4899', avoidTag: 'DS' },
  { name: 'Logic Sharks', shortName: 'LGS', color: '#14B8A6', avoidTag: 'K68' },
  { name: 'Pixel Lions', shortName: 'PXL', color: '#F59E0B', avoidTag: 'K68' },
  { name: 'Rust Rovers', shortName: 'RSR', color: '#DC2626', avoidTag: 'SE' },
  { name: 'Go Gophers', shortName: 'GOG', color: '#0EA5E9', avoidTag: 'AI' },
];

const LAST_NAMES = ['Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Vũ', 'Đặng', 'Bùi'];
const FIRST_NAMES = ['Minh Anh', 'Gia Bảo', 'Tuấn Kiệt', 'Đức Huy', 'Quang Hải', 'Hoàng Nam', 'Thanh Tùng', 'Văn Quyết'];
const POSITIONS: PlayerPosition[] = ['GK', 'DF', 'DF', 'MF', 'MF', 'FW', 'FW', 'MF'];

/** Sinh dữ liệu mẫu (8, 12 hoặc 16 đội) kèm 8 cầu thủ/đội để thử nhanh toàn bộ luồng */
export function buildSampleTournament(teamCount: 8 | 12 | 16 = 12): Tournament {
  const base = createEmptyTournament('FIT CUP S3', '2026');
  const groupCount = teamCount === 8 ? 2 : teamCount === 12 ? 3 : 4;

  const teams: Team[] = SAMPLE_TEAM_TEMPLATES.slice(0, teamCount).map((tpl, idx) => ({
    id: makeId('tm_'),
    name: tpl.name,
    shortName: tpl.shortName,
    logo: '',
    color: tpl.color,
    seed: idx + 1,
    pot: Math.floor(idx / groupCount) + 1,
    avoidTag: tpl.avoidTag,
    groupId: null,
    status: 'approved',
    contactName: `Đội trưởng ${tpl.shortName}`,
    contactPhone: `0901${String(100000 + idx * 1234).slice(0, 6)}`,
    busyDates: [],
  }));

  const players: Player[] = [];
  teams.forEach((team, tIdx) => {
    for (let p = 0; p < 8; p++) {
      const ln = LAST_NAMES[(tIdx + p) % LAST_NAMES.length];
      const fn = FIRST_NAMES[(tIdx * 3 + p) % FIRST_NAMES.length];
      players.push({
        id: makeId('pl_'),
        teamId: team.id,
        fullName: `${ln} ${fn}`,
        shirtNumber: p === 0 ? 1 : p + 4,
        position: POSITIONS[p],
        photo: '',
        isCaptain: p === 0,
        studentId: `1124${String(1000 + tIdx * 10 + p)}`,
        className: `CNTT-${(tIdx % 4) + 1}`,
        phone: `098${String(1000000 + tIdx * 100 + p)}`,
      });
    }
  });

  const venues: Venue[] = [
    ...base.venues,
    {
      id: makeId('ven_'),
      name: 'Sân 2 - Khu liên hợp thể thao',
      note: 'Sân 7 người',
      availability: [{ from: '2026-11-22', to: '2027-01-07' }],
      dailyWindows: [
        { start: '14:00', end: '18:00' },
        { start: '18:30', end: '21:30' },
      ],
    },
  ];

  const groupStage = base.stages[0];
  groupStage.groupConfig = {
    groupCount,
    legs: 1,
    advancePerGroup: 2,
    bestExtra: teamCount === 12 ? { rank: 3, count: 2 } : null,
  };

  return {
    ...base,
    status: 'ongoing',
    teams,
    players,
    venues,
  };
}

/** Sinh danh sách Match vòng tròn cho một Stage dựa trên `stage.groups` (hoặc toàn bộ đội nếu là league) */
export function buildStageMatches(stage: Stage, allTeams: readonly Team[]): Match[] {
  const matches: Match[] = [];
  if (stage.type === 'group') {
    const legs = stage.groupConfig?.legs ?? 1;
    stage.groups.forEach((g: Group) => {
      const rounds = generateRoundRobin(g.teamIds, legs);
      let idx = 0;
      for (const rd of rounds) {
        for (const pair of rd.pairings) {
          idx += 1;
          matches.push({
            id: makeId('m_'),
            stageId: stage.id,
            groupId: g.id,
            round: rd.round,
            code: `${g.id}${idx}`,
            homeTeamId: pair.home,
            awayTeamId: pair.away,
            homeSource: { type: 'team', teamId: pair.home },
            awaySource: { type: 'team', teamId: pair.away },
            date: null,
            time: null,
            venueId: null,
            referees: { ...EMPTY_REFEREES },
            status: 'scheduled',
            score: { home: null, away: null },
            extraTime: null,
            penalties: null,
            forfeitWinner: null,
            events: [],
            mvpPlayerId: null,
            reportId: null,
          });
        }
      }
    });
    return matches;
  }

  if (stage.type === 'league') {
    const legs = stage.leagueConfig?.legs ?? 1;
    const ids = allTeams.filter((t) => t.status === 'approved').map((t) => t.id);
    const rounds = generateRoundRobin(ids, legs);
    let idx = 0;
    for (const rd of rounds) {
      for (const pair of rd.pairings) {
        idx += 1;
        matches.push({
          id: makeId('m_'),
          stageId: stage.id,
          groupId: null,
          round: rd.round,
          code: `V${rd.round}-${idx}`,
          homeTeamId: pair.home,
          awayTeamId: pair.away,
          homeSource: { type: 'team', teamId: pair.home },
          awaySource: { type: 'team', teamId: pair.away },
          date: null,
          time: null,
          venueId: null,
          referees: { ...EMPTY_REFEREES },
          status: 'scheduled',
          score: { home: null, away: null },
          extraTime: null,
          penalties: null,
          forfeitWinner: null,
          events: [],
          mvpPlayerId: null,
          reportId: null,
        });
      }
    }
    return matches;
  }

  return matches;
}

/** Tạo nhóm từ danh sách mảng `teamIds[]` */
export function buildGroupsFromDraw(groupTeamIds: string[][]): Group[] {
  return groupTeamIds.map((teamIds, i) => {
    const letter = groupLetter(i);
    return {
      id: letter,
      name: `Bảng ${letter}`,
      teamIds,
    };
  });
}

/** Nhân bản giải đấu sang mùa mới (giữ đội, cầu thủ, sân, luật; xoá lịch & kết quả) */
export function cloneTournamentForNewSeason(
  source: Tournament,
  newName: string,
  newSeason: string
): Tournament {
  const now = new Date().toISOString();
  const stageIdMap = new Map<string, string>();
  source.stages.forEach((s) => stageIdMap.set(s.id, makeId('stg_')));

  return {
    ...source,
    id: makeId('trn_'),
    name: newName,
    season: newSeason,
    status: 'draft',
    stages: source.stages.map((s) => ({
      ...s,
      id: stageIdMap.get(s.id)!,
      nextStageId: s.nextStageId ? stageIdMap.get(s.nextStageId) ?? null : null,
      groups: [],
      drawLocked: false,
      qualifiersConfirmed: false,
    })),
    teams: source.teams.map((t) => ({ ...t, groupId: null })),
    matches: [],
    draws: [],
    version: 1,
    createdAt: now,
    updatedAt: now,
  };
}
