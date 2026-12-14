import type { LeagueRules, Match, MatchSide, Referees } from './types';

export const EMPTY_REFEREES: Referees = { main: '', assistant1: '', assistant2: '', fourth: '' };

export function isMatchCompleted(m: Match): boolean {
  if (m.status === 'forfeit') return Boolean(m.forfeitWinner);
  return m.status === 'finished' && m.score.home !== null && m.score.away !== null;
}

/** Tỉ số dùng để tính bảng (hiệp chính + hiệp phụ; xử thua dùng tỉ số luật) */
export function getEffectiveScore(
  m: Match,
  rules: Pick<LeagueRules, 'forfeitScore'>
): { home: number; away: number } | null {
  if (!isMatchCompleted(m)) return null;
  if (m.status === 'forfeit') {
    const w = rules.forfeitScore.winner;
    const l = rules.forfeitScore.loser;
    return m.forfeitWinner === 'home' ? { home: w, away: l } : { home: l, away: w };
  }
  return {
    home: (m.score.home ?? 0) + (m.extraTime?.home ?? 0),
    away: (m.score.away ?? 0) + (m.extraTime?.away ?? 0),
  };
}

/** Bên thắng: dựa trên tỉ số (gồm hiệp phụ), sau đó luân lưu. 'draw' nếu vẫn hoà. */
export function getMatchWinnerSide(
  m: Match,
  rules: Pick<LeagueRules, 'forfeitScore'>
): MatchSide | 'draw' | null {
  if (!isMatchCompleted(m)) return null;
  if (m.status === 'forfeit') return m.forfeitWinner ?? null;
  const eff = getEffectiveScore(m, rules)!;
  if (eff.home > eff.away) return 'home';
  if (eff.away > eff.home) return 'away';
  const ph = m.penalties?.home;
  const pa = m.penalties?.away;
  if (ph !== null && ph !== undefined && pa !== null && pa !== undefined && ph !== pa) {
    return ph > pa ? 'home' : 'away';
  }
  return 'draw';
}

export function getWinnerTeamId(m: Match, rules: Pick<LeagueRules, 'forfeitScore'>): string | null {
  const side = getMatchWinnerSide(m, rules);
  if (side === 'home') return m.homeTeamId;
  if (side === 'away') return m.awayTeamId;
  return null;
}

export function getLoserTeamId(m: Match, rules: Pick<LeagueRules, 'forfeitScore'>): string | null {
  const side = getMatchWinnerSide(m, rules);
  if (side === 'home') return m.awayTeamId;
  if (side === 'away') return m.homeTeamId;
  return null;
}

/** Kiểm tra kết quả trận loại trực tiếp có xác định được đội thắng hay chưa */
export function validateKnockoutResult(
  m: Match,
  rules: Pick<LeagueRules, 'forfeitScore'>
): string | null {
  if (!isMatchCompleted(m)) return null;
  if (getMatchWinnerSide(m, rules) === 'draw') {
    return 'Trận loại trực tiếp đang hoà sau hiệp chính: cần nhập hiệp phụ hoặc đá luân lưu để xác định đội thắng.';
  }
  return null;
}

/** Đưa trận về trạng thái Chưa đấu (giữ đội, lịch, sân, trọng tài) */
export function resetMatchResult(m: Match): Match {
  return {
    ...m,
    status: 'scheduled',
    score: { home: null, away: null },
    extraTime: null,
    penalties: null,
    forfeitWinner: null,
    events: [],
    mvpPlayerId: null,
  };
}
