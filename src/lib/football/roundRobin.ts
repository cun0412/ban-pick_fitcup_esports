export interface RoundRobinPairing {
  home: string;
  away: string;
}

export interface RoundRobinRound {
  round: number;
  pairings: RoundRobinPairing[];
  /** Đội nghỉ ở lượt này (số đội lẻ) */
  bye: string | null;
}

/**
 * Lịch vòng tròn theo phương pháp xoay vòng (circle method).
 * - N lẻ: thêm một "đội nghỉ", mỗi lượt có đúng 1 đội nghỉ.
 * - legs = 2: lượt về lặp lại lượt đi và đảo sân.
 * - Cân bằng sân nhà/sân khách: mỗi cặp chọn đội đang có ít trận sân nhà hơn.
 */
export function generateRoundRobin(teamIds: readonly string[], legs: 1 | 2 = 1): RoundRobinRound[] {
  const ids = [...teamIds];
  if (ids.length < 2) return [];

  let rot: Array<string | null> = ids.length % 2 === 1 ? [...ids, null] : [...ids];
  const n = rot.length;
  const homeCount = new Map<string, number>(ids.map((id) => [id, 0]));
  const firstLeg: RoundRobinRound[] = [];

  for (let r = 0; r < n - 1; r++) {
    const pairings: RoundRobinPairing[] = [];
    let bye: string | null = null;
    for (let i = 0; i < n / 2; i++) {
      const a = rot[i];
      const b = rot[n - 1 - i];
      if (a === null || b === null) {
        bye = a ?? b;
        continue;
      }
      const ha = homeCount.get(a)!;
      const hb = homeCount.get(b)!;
      const home = ha < hb ? a : hb < ha ? b : (r + i) % 2 === 0 ? a : b;
      const away = home === a ? b : a;
      homeCount.set(home, homeCount.get(home)! + 1);
      pairings.push({ home, away });
    }
    firstLeg.push({ round: r + 1, pairings, bye });
    rot = [rot[0], rot[n - 1], ...rot.slice(1, n - 1)];
  }

  if (legs === 1) return firstLeg;

  const secondLeg = firstLeg.map((rd) => ({
    round: rd.round + firstLeg.length,
    pairings: rd.pairings.map((p) => ({ home: p.away, away: p.home })),
    bye: rd.bye,
  }));
  return [...firstLeg, ...secondLeg];
}

/** Số trận của vòng tròn N đội, L lượt */
export function roundRobinMatchCount(teamCount: number, legs: 1 | 2 = 1): number {
  return ((teamCount * (teamCount - 1)) / 2) * legs;
}
