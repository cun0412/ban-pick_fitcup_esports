import { getEffectiveScore, isMatchCompleted } from './matchResult';
import type { LeagueRules, Match, Player, Team, TiebreakCriterion } from './types';

export type FormResult = 'W' | 'D' | 'L';

export interface StandingRow {
  rank: number;
  teamId: string;
  team: Team;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  fairPlayPoints: number;
  yellowCards: number;
  redCards: number;
  fouls: number;
  /** 5 trận gần nhất theo thứ tự thời gian (cũ -> mới) */
  form: FormResult[];
  /** Lý do phân hạng khi bằng điểm (hiển thị tooltip) */
  tiebreakReason: string | null;
}

interface RawStats {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  yellowCards: number;
  redCards: number;
  fouls: number;
  fairPlayPoints: number;
  form: FormResult[];
}

function emptyStats(teamId: string): RawStats {
  return {
    teamId,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    points: 0,
    yellowCards: 0,
    redCards: 0,
    fouls: 0,
    fairPlayPoints: 0,
    form: [],
  };
}

function sortMatchesChronologically(matches: readonly Match[]): Match[] {
  return [...matches].sort((a, b) => {
    const da = `${a.date ?? '9999-99-99'} ${a.time ?? '99:99'}`;
    const db = `${b.date ?? '9999-99-99'} ${b.time ?? '99:99'}`;
    if (da !== db) return da.localeCompare(db);
    return a.round - b.round || a.code.localeCompare(b.code);
  });
}

function computeStatsForSubset(
  teamIds: readonly string[],
  matches: readonly Match[],
  rules: LeagueRules
): Map<string, RawStats> {
  const allowed = new Set(teamIds);
  const map = new Map<string, RawStats>(teamIds.map((id) => [id, emptyStats(id)]));

  for (const m of sortMatchesChronologically(matches)) {
    if (!m.homeTeamId || !m.awayTeamId) continue;
    if (!allowed.has(m.homeTeamId) || !allowed.has(m.awayTeamId)) continue;
    if (!isMatchCompleted(m)) continue;

    const eff = getEffectiveScore(m, rules);
    if (!eff) continue;

    const home = map.get(m.homeTeamId)!;
    const away = map.get(m.awayTeamId)!;

    home.played += 1;
    away.played += 1;
    home.goalsFor += eff.home;
    home.goalsAgainst += eff.away;
    away.goalsFor += eff.away;
    away.goalsAgainst += eff.home;

    if (eff.home > eff.away) {
      home.won += 1;
      away.lost += 1;
      home.points += rules.pointsWin;
      away.points += rules.pointsLoss;
      home.form.push('W');
      away.form.push('L');
    } else if (eff.away > eff.home) {
      away.won += 1;
      home.lost += 1;
      away.points += rules.pointsWin;
      home.points += rules.pointsLoss;
      away.form.push('W');
      home.form.push('L');
    } else {
      home.drawn += 1;
      away.drawn += 1;
      home.points += rules.pointsDraw;
      away.points += rules.pointsDraw;
      home.form.push('D');
      away.form.push('D');
    }

    if (m.status === 'forfeit' && rules.forfeitPointsPenalty > 0) {
      if (m.forfeitWinner === 'home') {
        away.points -= rules.forfeitPointsPenalty;
      } else if (m.forfeitWinner === 'away') {
        home.points -= rules.forfeitPointsPenalty;
      }
    }

    for (const ev of m.events) {
      const target = map.get(ev.teamId);
      if (!target) continue;
      if (ev.type === 'yellow') {
        target.yellowCards += 1;
        target.fairPlayPoints += rules.fairPlay.yellow;
      } else if (ev.type === 'red') {
        target.redCards += 1;
        target.fairPlayPoints += rules.fairPlay.red;
      }
    }

    if (m.fouls) {
      home.fouls += Math.max(0, Number(m.fouls.home || 0));
      away.fouls += Math.max(0, Number(m.fouls.away || 0));
    }
  }

  map.forEach((st) => {
    if (st.form.length > 5) {
      st.form = st.form.slice(-5);
    }
  });

  return map;
}

function metricValue(st: RawStats, criterion: 'points' | 'goalDiff' | 'goalsFor' | 'fairPlay'): number {
  switch (criterion) {
    case 'points':
      return st.points;
    case 'goalDiff':
      return st.goalsFor - st.goalsAgainst;
    case 'goalsFor':
      return st.goalsFor;
    case 'fairPlay':
      // Ít thẻ phạt hơn xếp trên → dùng giá trị âm để sắp xếp giảm dần thống nhất
      return -st.fairPlayPoints;
  }
}

const CRITERION_LABEL: Record<TiebreakCriterion | 'points', string> = {
  points: 'Điểm số',
  h2h: 'Đối đầu trực tiếp',
  goalDiff: 'Hiệu số bàn thắng',
  goalsFor: 'Số bàn thắng',
  fairPlay: 'Điểm Fair Play',
  drawLot: 'Hạt giống / Bốc thăm',
};

/**
 * Chia nhóm các đội đang bằng nhau theo các tiêu chí phân hạng.
 * Hỗ trợ đệ quy đối đầu trực tiếp (H2H) khi có >= 3 đội bằng điểm.
 */
function resolveTiedGroup(
  groupIds: string[],
  fullStats: Map<string, RawStats>,
  relevantMatches: readonly Match[],
  teamsById: Map<string, Team>,
  rules: LeagueRules,
  criteria: TiebreakCriterion[],
  criterionIdx: number,
  inH2H: boolean,
  reasons: Map<string, string[]>
): string[] {
  if (groupIds.length <= 1) return groupIds;

  if (criterionIdx >= criteria.length) {
    // Tiêu chí cuối cùng ổn định: seed (nhỏ hơn xếp trên) rồi tên đội
    return [...groupIds].sort((a, b) => {
      const ta = teamsById.get(a);
      const tb = teamsById.get(b);
      const sa = ta?.seed ?? 9999;
      const sb = tb?.seed ?? 9999;
      if (sa !== sb) return sa - sb;
      return (ta?.name ?? a).localeCompare(tb?.name ?? b, 'vi');
    });
  }

  const crit = criteria[criterionIdx];

  if (crit === 'h2h') {
    if (inH2H) {
      return resolveTiedGroup(
        groupIds,
        fullStats,
        relevantMatches,
        teamsById,
        rules,
        criteria,
        criterionIdx + 1,
        true,
        reasons
      );
    }

    // Tính bảng con chỉ gồm các trận giữa các đội đang bằng nhau
    const h2hStats = computeStatsForSubset(groupIds, relevantMatches, rules);
    const h2hCriteria: Array<'points' | 'goalDiff' | 'goalsFor'> = [
      'points',
      'goalDiff',
      'goalsFor',
    ];

    const splitByH2H = (subIds: string[], subIdx: number): string[] => {
      if (subIds.length <= 1) return subIds;
      if (subIdx >= h2hCriteria.length) {
        // Nếu vẫn bằng nhau trong nhóm con (và ít hơn nhóm ban đầu), áp dụng đệ quy H2H hoặc tiếp tục tiêu chí tổng
        if (subIds.length < groupIds.length) {
          return resolveTiedGroup(
            subIds,
            fullStats,
            relevantMatches,
            teamsById,
            rules,
            criteria,
            criterionIdx,
            false,
            reasons
          );
        }
        return resolveTiedGroup(
          subIds,
          fullStats,
          relevantMatches,
          teamsById,
          rules,
          criteria,
          criterionIdx + 1,
          false,
          reasons
        );
      }

      const key = h2hCriteria[subIdx];
      const buckets = new Map<number, string[]>();
      for (const id of subIds) {
        const val = metricValue(h2hStats.get(id)!, key);
        if (!buckets.has(val)) buckets.set(val, []);
        buckets.get(val)!.push(id);
      }

      const sortedVals = Array.from(buckets.keys()).sort((a, b) => b - a);
      if (sortedVals.length > 1) {
        for (const id of subIds) {
          const st = h2hStats.get(id)!;
          const valStr =
            key === 'points'
              ? `${st.points}đ`
              : key === 'goalDiff'
              ? `HS ${st.goalsFor - st.goalsAgainst >= 0 ? '+' : ''}${st.goalsFor - st.goalsAgainst}`
              : `${st.goalsFor} BT`;
          reasons.get(id)?.push(`Đối đầu (${CRITERION_LABEL[key]}: ${valStr})`);
        }
      }

      return sortedVals.flatMap((v) => splitByH2H(buckets.get(v)!, subIdx + 1));
    };

    return splitByH2H(groupIds, 0);
  }

  if (crit === 'drawLot') {
    const sorted = [...groupIds].sort((a, b) => {
      const ta = teamsById.get(a);
      const tb = teamsById.get(b);
      const sa = ta?.seed ?? 9999;
      const sb = tb?.seed ?? 9999;
      if (sa !== sb) return sa - sb;
      return (ta?.name ?? a).localeCompare(tb?.name ?? b, 'vi');
    });
    for (const id of sorted) {
      reasons.get(id)?.push(CRITERION_LABEL.drawLot);
    }
    return sorted;
  }

  if (crit === 'fairPlay') {
    // Hệ số Fair Play: ưu tiên ít thẻ đỏ -> ít thẻ vàng -> ít số lỗi
    const keyOf = (st: RawStats) => `${st.redCards}|${st.yellowCards}|${st.fouls}`;
    const buckets = new Map<string, string[]>();
    for (const id of groupIds) {
      const k = keyOf(fullStats.get(id)!);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k)!.push(id);
    }
    const sortedKeys = Array.from(buckets.keys()).sort((ka, kb) => {
      const [ra, ya, fa] = ka.split('|').map(Number);
      const [rb, yb, fb] = kb.split('|').map(Number);
      if (ra !== rb) return ra - rb;
      if (ya !== yb) return ya - yb;
      return fa - fb;
    });
    if (sortedKeys.length > 1) {
      for (const id of groupIds) {
        const st = fullStats.get(id)!;
        reasons.get(id)?.push(
          `${CRITERION_LABEL.fairPlay} (${st.redCards} Đỏ · ${st.yellowCards} Vàng · ${st.fouls} Lỗi)`
        );
      }
    }
    return sortedKeys.flatMap((k) =>
      resolveTiedGroup(
        buckets.get(k)!,
        fullStats,
        relevantMatches,
        teamsById,
        rules,
        criteria,
        criterionIdx + 1,
        inH2H,
        reasons
      )
    );
  }

  // Các tiêu chí số học trên toàn bộ bảng: goalDiff, goalsFor
  const buckets = new Map<number, string[]>();
  for (const id of groupIds) {
    const val = metricValue(fullStats.get(id)!, crit);
    if (!buckets.has(val)) buckets.set(val, []);
    buckets.get(val)!.push(id);
  }
  const sortedVals = Array.from(buckets.keys()).sort((a, b) => b - a);
  if (sortedVals.length > 1) {
    for (const id of groupIds) {
      const st = fullStats.get(id)!;
      const detail =
        crit === 'goalDiff'
          ? `${st.goalsFor - st.goalsAgainst >= 0 ? '+' : ''}${st.goalsFor - st.goalsAgainst}`
          : crit === 'goalsFor'
          ? `${st.goalsFor} bàn`
          : `${st.fairPlayPoints} điểm phạt`;
      reasons.get(id)?.push(`${CRITERION_LABEL[crit]} (${detail})`);
    }
  }

  return sortedVals.flatMap((v) =>
    resolveTiedGroup(
      buckets.get(v)!,
      fullStats,
      relevantMatches,
      teamsById,
      rules,
      criteria,
      criterionIdx + 1,
      inH2H,
      reasons
    )
  );
}

/**
 * Tính bảng xếp hạng cho một danh sách đội (một bảng hoặc toàn giải vòng tròn).
 * Luôn tính lại từ `matches`, không lưu cứng.
 */
export function calculateStandings(params: {
  teamIds: readonly string[];
  teams: readonly Team[];
  matches: readonly Match[];
  rules: LeagueRules;
  stageId?: string;
  groupId?: string | null;
}): StandingRow[] {
  const { teamIds, teams, matches, rules, stageId, groupId } = params;
  if (teamIds.length === 0) return [];

  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const filteredMatches = matches.filter((m) => {
    if (stageId && m.stageId !== stageId) return false;
    if (groupId !== undefined && groupId !== null && m.groupId !== groupId) return false;
    return true;
  });

  const stats = computeStatsForSubset(teamIds, filteredMatches, rules);
  const reasons = new Map<string, string[]>(teamIds.map((id) => [id, []]));

  // Bước 1: Gom nhóm theo Điểm số
  const pointBuckets = new Map<number, string[]>();
  for (const id of teamIds) {
    const pts = stats.get(id)!.points;
    if (!pointBuckets.has(pts)) pointBuckets.set(pts, []);
    pointBuckets.get(pts)!.push(id);
  }
  const sortedPoints = Array.from(pointBuckets.keys()).sort((a, b) => b - a);

  const orderedIds = sortedPoints.flatMap((pts) => {
    const bucket = pointBuckets.get(pts)!;
    if (bucket.length <= 1) return bucket;
    return resolveTiedGroup(
      bucket,
      stats,
      filteredMatches,
      teamsById,
      rules,
      rules.tiebreakers,
      0,
      false,
      reasons
    );
  });

  return orderedIds.map((id, idx) => {
    const st = stats.get(id)!;
    const team = teamsById.get(id) ?? {
      id,
      name: id,
      shortName: id.slice(0, 3).toUpperCase(),
      logo: '',
      color: '#2B82FF',
      status: 'approved',
    };
    const rList = reasons.get(id) ?? [];
    return {
      rank: idx + 1,
      teamId: id,
      team,
      played: st.played,
      won: st.won,
      drawn: st.drawn,
      lost: st.lost,
      goalsFor: st.goalsFor,
      goalsAgainst: st.goalsAgainst,
      goalDiff: st.goalsFor - st.goalsAgainst,
      points: st.points,
      fairPlayPoints: st.fairPlayPoints,
      yellowCards: st.yellowCards,
      redCards: st.redCards,
      fouls: st.fouls,
      form: st.form,
      tiebreakReason: rList.length > 0 ? rList.join(' → ') : null,
    };
  });
}

/**
 * So sánh các đội cùng xếp hạng `rank` giữa nhiều bảng khác nhau (ví dụ chọn 2 đội nhì/ba xuất sắc nhất).
 * Nếu các bảng có số đội khác nhau, chuẩn hoá theo điểm trung bình/trận (PPG) trước, sau đó hiệu số, bàn thắng, fair play.
 */
export function rankBestAcrossGroups(
  groupStandings: Array<{ groupId: string; rows: StandingRow[] }>,
  targetRank: number
): Array<StandingRow & { groupId: string }> {
  const candidates: Array<StandingRow & { groupId: string }> = [];
  for (const g of groupStandings) {
    const row = g.rows.find((r) => r.rank === targetRank);
    if (row) candidates.push({ ...row, groupId: g.groupId });
  }

  return candidates.sort((a, b) => {
    const ppgA = a.played > 0 ? a.points / a.played : 0;
    const ppgB = b.played > 0 ? b.points / b.played : 0;
    if (Math.abs(ppgB - ppgA) > 1e-6) return ppgB - ppgA;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    if (a.redCards !== b.redCards) return a.redCards - b.redCards;
    if (a.yellowCards !== b.yellowCards) return a.yellowCards - b.yellowCards;
    if (a.fouls !== b.fouls) return a.fouls - b.fouls;
    return a.team.name.localeCompare(b.team.name, 'vi');
  });
}

export interface PlayerDisciplineSummary {
  playerId: string;
  teamId: string;
  yellowTotal: number;
  redTotal: number;
  /** Số trận bị treo giò còn lại (tính từ lịch sử giải) */
  suspendedMatchesLeft: number;
  isSuspended: boolean;
  reason: string | null;
}

/**
 * Tính thẻ phạt & tình trạng treo giò của cầu thủ từ danh sách trận đã đấu.
 * Theo thứ tự thời gian: tích luỹ thẻ vàng (reset sau vòng bảng nếu luật bật), thẻ đỏ treo `redBanMatches` trận.
 */
export function calculatePlayerSuspensions(params: {
  players: readonly Player[];
  matches: readonly Match[];
  stageTypesById: Map<string, string>;
  rules: LeagueRules;
}): Map<string, PlayerDisciplineSummary> {
  const { players, matches, stageTypesById, rules } = params;
  const susp = rules.suspension;

  const state = new Map<
    string,
    {
      teamId: string;
      yellowTotal: number;
      redTotal: number;
      yellowCycle: number;
      banLeft: number;
      reason: string | null;
    }
  >(
    players.map((p) => [
      p.id,
      {
        teamId: p.teamId,
        yellowTotal: 0,
        redTotal: 0,
        yellowCycle: 0,
        banLeft: 0,
        reason: null,
      },
    ])
  );

  const ordered = sortMatchesChronologically(matches);
  let passedGroupStage = false;

  for (const m of ordered) {
    const stType = stageTypesById.get(m.stageId);
    if (stType === 'knockout' && !passedGroupStage && susp.resetYellowsAfterGroup) {
      passedGroupStage = true;
      state.forEach((s) => {
        s.yellowCycle = 0;
      });
    }

    if (!isMatchCompleted(m)) continue;

    // Trận đã diễn ra của đội → giảm 1 trận treo giò cho cầu thủ của 2 đội (trừ người bị thẻ trong chính trận này)
    const penalizedInMatch = new Set<string>();
    for (const ev of m.events) {
      if ((ev.type === 'yellow' || ev.type === 'red') && ev.playerId) {
        penalizedInMatch.add(ev.playerId);
      }
    }

    state.forEach((s, pid) => {
      if (
        (s.teamId === m.homeTeamId || s.teamId === m.awayTeamId) &&
        s.banLeft > 0 &&
        !penalizedInMatch.has(pid)
      ) {
        s.banLeft = Math.max(0, s.banLeft - 1);
        if (s.banLeft === 0) s.reason = null;
      }
    });

    for (const ev of m.events) {
      if (!ev.playerId) continue;
      const s = state.get(ev.playerId);
      if (!s) continue;
      if (ev.type === 'yellow') {
        s.yellowTotal += 1;
        s.yellowCycle += 1;
        if (susp.yellowThreshold > 0 && s.yellowCycle >= susp.yellowThreshold) {
          s.yellowCycle = 0;
          s.banLeft += susp.yellowBanMatches;
          s.reason = `Đủ ${susp.yellowThreshold} thẻ vàng`;
        }
      } else if (ev.type === 'red') {
        s.redTotal += 1;
        s.banLeft += susp.redBanMatches;
        s.reason = 'Thẻ đỏ trực tiếp';
      }
    }
  }

  const out = new Map<string, PlayerDisciplineSummary>();
  state.forEach((s, pid) => {
    out.set(pid, {
      playerId: pid,
      teamId: s.teamId,
      yellowTotal: s.yellowTotal,
      redTotal: s.redTotal,
      suspendedMatchesLeft: s.banLeft,
      isSuspended: s.banLeft > 0,
      reason: s.reason,
    });
  });
  return out;
}

export interface TopScorerRow {
  playerId: string;
  player: Player;
  team: Team | undefined;
  goals: number;
  penaltyGoals: number;
}

export interface TournamentStats {
  topScorers: TopScorerRow[];
  bestAttack: StandingRow[];
  bestDefense: StandingRow[];
  fairPlayRanking: StandingRow[];
  mvpCounts: Array<{ playerId: string; player: Player; team: Team | undefined; count: number }>;
}

export function calculateTournamentStats(params: {
  teams: readonly Team[];
  players: readonly Player[];
  matches: readonly Match[];
  rules: LeagueRules;
}): TournamentStats {
  const { teams, players, matches, rules } = params;
  const playersById = new Map(players.map((p) => [p.id, p]));
  const teamsById = new Map(teams.map((t) => [t.id, t]));

  const goalMap = new Map<string, { goals: number; penaltyGoals: number }>();
  const mvpMap = new Map<string, number>();

  for (const m of matches) {
    if (!isMatchCompleted(m)) continue;
    if (m.mvpPlayerId) {
      mvpMap.set(m.mvpPlayerId, (mvpMap.get(m.mvpPlayerId) ?? 0) + 1);
    }
    for (const ev of m.events) {
      if ((ev.type === 'goal' || ev.type === 'penaltyGoal') && ev.playerId) {
        const cur = goalMap.get(ev.playerId) ?? { goals: 0, penaltyGoals: 0 };
        cur.goals += 1;
        if (ev.type === 'penaltyGoal') cur.penaltyGoals += 1;
        goalMap.set(ev.playerId, cur);
      }
    }
  }

  const topScorers: TopScorerRow[] = [];
  goalMap.forEach((v, pid) => {
    const player = playersById.get(pid);
    if (!player) return;
    topScorers.push({
      playerId: pid,
      player,
      team: teamsById.get(player.teamId),
      goals: v.goals,
      penaltyGoals: v.penaltyGoals,
    });
  });
  topScorers.sort((a, b) => b.goals - a.goals || a.penaltyGoals - b.penaltyGoals);

  const overallRows = calculateStandings({
    teamIds: teams.map((t) => t.id),
    teams,
    matches,
    rules,
  });

  const bestAttack = [...overallRows].sort((a, b) => b.goalsFor - a.goalsFor || b.goalDiff - a.goalDiff);
  const bestDefense = [...overallRows]
    .filter((r) => r.played > 0)
    .sort((a, b) => a.goalsAgainst - b.goalsAgainst || b.played - a.played);
  const fairPlayRanking = [...overallRows].sort(
    (a, b) =>
      a.redCards - b.redCards ||
      a.yellowCards - b.yellowCards ||
      a.fouls - b.fouls ||
      a.fairPlayPoints - b.fairPlayPoints
  );

  const mvpCounts: TournamentStats['mvpCounts'] = [];
  mvpMap.forEach((count, pid) => {
    const player = playersById.get(pid);
    if (!player) return;
    mvpCounts.push({ playerId: pid, player, team: teamsById.get(player.teamId), count });
  });
  mvpCounts.sort((a, b) => b.count - a.count);

  return { topScorers, bestAttack, bestDefense, fairPlayRanking, mvpCounts };
}
