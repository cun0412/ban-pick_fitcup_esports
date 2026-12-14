import { EMPTY_REFEREES, getLoserTeamId, getWinnerTeamId, isMatchCompleted } from './matchResult';
import { makeId } from './rng';
import type { LeagueRules, Match, TeamSource } from './types';

export interface QualifierSlot {
  label: string;
  source: TeamSource;
  teamId?: string | null;
  groupId?: string | null;
}

/** Thứ tự hạt giống chuẩn cho nhánh 2^k (ví dụ 8: [0,7,3,4,1,6,2,5]) */
function standardSeedOrder(bracketSize: number): number[] {
  let order = [0, 1];
  while (order.length < bracketSize) {
    const nextSize = order.length * 2;
    const next: number[] = [];
    for (const s of order) {
      next.push(s, nextSize - 1 - s);
    }
    order = next;
  }
  return order;
}

function roundCodePrefix(teamsInRound: number): string {
  if (teamsInRound === 2) return 'CK';
  if (teamsInRound === 4) return 'BK';
  if (teamsInRound === 8) return 'TK';
  return `V${teamsInRound}`;
}

export function formatTeamSource(
  source?: TeamSource | null,
  matches?: readonly Match[]
): string {
  if (!source) return 'Chờ xác định';
  const resolveCode = (id: string) => matches?.find((m) => m.id === id)?.code ?? id;
  switch (source.type) {
    case 'team':
      return 'Đội chỉ định';
    case 'groupRank':
      return `${source.rank === 1 ? 'Nhất' : source.rank === 2 ? 'Nhì' : `Hạng ${source.rank}`} bảng ${source.groupId}`;
    case 'bestRanked':
      return `Hạng ${source.rank} xuất sắc #${source.index}`;
    case 'matchWinner':
      return `Thắng ${resolveCode(source.matchId)}`;
    case 'matchLoser':
      return `Thua ${resolveCode(source.matchId)}`;
  }
}

/**
 * Sắp xếp lại thứ tự slot vòng đầu để ghép cặp chéo bảng và tránh hai đội cùng bảng gặp nhau.
 * Với 8 đội (2 bảng / 4 bảng), đảm bảo cặp (2i, 2i+1) khác `groupId` nếu có thể.
 */
function arrangeCrossGroupSlots(
  slots: Array<QualifierSlot | null>,
  avoidSameGroup: boolean
): Array<QualifierSlot | null> {
  if (!avoidSameGroup) return slots;
  const arr = [...slots];
  for (let i = 0; i < arr.length; i += 2) {
    const a = arr[i];
    const b = arr[i + 1];
    if (!a || !b || !a.groupId || a.groupId !== b.groupId) continue;
    // Tìm đối thủ gần nhất ở cặp khác để hoán đổi sao cho cả hai cặp đều khác bảng
    for (let j = 0; j < arr.length; j += 2) {
      if (j === i) continue;
      const c = arr[j];
      const d = arr[j + 1];
      if (!d || (c && c.groupId === b.groupId)) continue;
      if (a.groupId !== d.groupId) {
        arr[i + 1] = d;
        arr[j + 1] = b;
        break;
      }
    }
  }
  return arr;
}

/**
 * Sinh toàn bộ nhánh đấu loại trực tiếp từ danh sách đội đi tiếp (4, 6, 8, 12, 16...).
 * - Khi N không phải lũy thừa của 2: tự thêm bye cho các hạt giống cao nhất (đội được bye tự đẩy sang vòng 2).
 * - Tùy chọn trận tranh hạng ba (thua 2 trận bán kết).
 */
export function generateKnockoutBracket(params: {
  stageId: string;
  qualifiers: QualifierSlot[];
  thirdPlace?: boolean;
  avoidSameGroup?: boolean;
}): Match[] {
  const { stageId, qualifiers, thirdPlace = false, avoidSameGroup = true } = params;
  const n = qualifiers.length;
  if (n < 2) return [];

  let bracketSize = 2;
  while (bracketSize < n) bracketSize *= 2;

  const seedOrder = standardSeedOrder(bracketSize);
  const rawSlots: Array<QualifierSlot | null> = seedOrder.map((seedIdx) =>
    seedIdx < n ? qualifiers[seedIdx] : null
  );
  const slots = arrangeCrossGroupSlots(rawSlots, avoidSameGroup);

  const totalRounds = Math.log2(bracketSize);
  const allMatches: Match[] = [];
  // Lưu danh sách node vòng trước: mỗi phần tử là matchId hoặc team/source được bye thẳng
  type RoundEntry =
    | { kind: 'match'; match: Match }
    | { kind: 'bye'; slot: QualifierSlot };

  let prevEntries: RoundEntry[] = [];

  // Vòng 1
  const r1Teams = bracketSize;
  const r1Prefix = roundCodePrefix(r1Teams);
  let r1Count = 0;

  for (let i = 0; i < bracketSize; i += 2) {
    const a = slots[i];
    const b = slots[i + 1];
    if (a && !b) {
      prevEntries.push({ kind: 'bye', slot: a });
      continue;
    }
    if (!a && b) {
      prevEntries.push({ kind: 'bye', slot: b });
      continue;
    }
    if (!a && !b) continue;

    r1Count += 1;
    const m: Match = {
      id: makeId('ko_'),
      stageId,
      groupId: null,
      round: 1,
      code: r1Teams === 2 ? 'CK' : `${r1Prefix}${r1Count}`,
      homeTeamId: a!.teamId ?? null,
      awayTeamId: b!.teamId ?? null,
      homeSource: a!.source,
      awaySource: b!.source,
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
      bracketPosition: i / 2,
    };
    allMatches.push(m);
    prevEntries.push({ kind: 'match', match: m });
  }

  // Các vòng tiếp theo (2 .. totalRounds)
  let semiMatches: Match[] =
    r1Teams === 4
      ? prevEntries
          .filter((e): e is { kind: 'match'; match: Match } => e.kind === 'match')
          .map((e) => e.match)
      : [];
  for (let r = 2; r <= totalRounds; r++) {
    const teamsInRound = bracketSize / Math.pow(2, r - 1);
    const prefix = roundCodePrefix(teamsInRound);
    const currentEntries: RoundEntry[] = [];

    for (let i = 0; i < prevEntries.length; i += 2) {
      const left = prevEntries[i];
      const right = prevEntries[i + 1];
      const idx = i / 2 + 1;
      const code = teamsInRound === 2 ? 'CK' : `${prefix}${idx}`;

      const homeTeamId = left.kind === 'bye' ? left.slot.teamId ?? null : null;
      const awayTeamId = right.kind === 'bye' ? right.slot.teamId ?? null : null;
      const homeSource: TeamSource =
        left.kind === 'bye'
          ? left.slot.source
          : { type: 'matchWinner', matchId: left.match.id };
      const awaySource: TeamSource =
        right.kind === 'bye'
          ? right.slot.source
          : { type: 'matchWinner', matchId: right.match.id };

      const m: Match = {
        id: makeId('ko_'),
        stageId,
        groupId: null,
        round: r,
        code,
        homeTeamId,
        awayTeamId,
        homeSource,
        awaySource,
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
        bracketPosition: i / 2,
      };
      allMatches.push(m);
      currentEntries.push({ kind: 'match', match: m });
    }

    if (teamsInRound === 4) {
      semiMatches = currentEntries
        .filter((e): e is { kind: 'match'; match: Match } => e.kind === 'match')
        .map((e) => e.match);
    }
    prevEntries = currentEntries;
  }

  // Trận tranh hạng ba nếu bật và có 2 trận bán kết
  if (thirdPlace && semiMatches.length === 2) {
    allMatches.push({
      id: makeId('ko_'),
      stageId,
      groupId: null,
      round: totalRounds,
      code: 'HB',
      homeTeamId: null,
      awayTeamId: null,
      homeSource: { type: 'matchLoser', matchId: semiMatches[0].id },
      awaySource: { type: 'matchLoser', matchId: semiMatches[1].id },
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
      bracketPosition: 1,
      isThirdPlace: true,
    });
  }

  return allMatches;
}

export interface BracketPropagationResult {
  matches: Match[];
  /** Các trận phía sau đã có kết quả nhưng đội tham gia bị thay đổi do sửa kết quả trận trước */
  affectedCompletedMatches: Match[];
}

/**
 * Đẩy đội thắng / đội thua qua toàn bộ nhánh đấu dựa trên `homeSource` & `awaySource`.
 * Khi sửa kết quả trận cũ, tự cập nhật đội ở các trận kế tiếp và báo nếu trận kế tiếp đã có kết quả.
 */
export function propagateKnockout(
  matches: readonly Match[],
  rules: Pick<LeagueRules, 'forfeitScore'>
): BracketPropagationResult {
  const byId = new Map<string, Match>(matches.map((m) => [m.id, { ...m }]));
  const ordered = [...byId.values()].sort((a, b) => a.round - b.round);
  const affectedCompletedMatches: Match[] = [];

  const resolveSource = (source: TeamSource | null | undefined, current: string | null): string | null => {
    if (!source) return current;
    if (source.type === 'team') return source.teamId;
    if (source.type === 'matchWinner') {
      const parent = byId.get(source.matchId);
      return parent ? getWinnerTeamId(parent, rules) : null;
    }
    if (source.type === 'matchLoser') {
      const parent = byId.get(source.matchId);
      return parent ? getLoserTeamId(parent, rules) : null;
    }
    return current;
  };

  for (const m of ordered) {
    const nextHome = resolveSource(m.homeSource, m.homeTeamId);
    const nextAway = resolveSource(m.awaySource, m.awayTeamId);
    const changed = nextHome !== m.homeTeamId || nextAway !== m.awayTeamId;
    if (changed && isMatchCompleted(m)) {
      affectedCompletedMatches.push(m);
    }
    m.homeTeamId = nextHome;
    m.awayTeamId = nextAway;
  }

  return {
    matches: matches.map((orig) => byId.get(orig.id)!),
    affectedCompletedMatches,
  };
}
