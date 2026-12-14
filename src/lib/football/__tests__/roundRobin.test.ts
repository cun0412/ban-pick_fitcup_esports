import { describe, expect, it } from 'vitest';
import { generateRoundRobin, roundRobinMatchCount } from '../roundRobin';

describe('generateRoundRobin', () => {
  it('tạo đúng số trận và lịch hợp lệ cho N chẵn (4, 6, 8 đội)', () => {
    for (const n of [4, 6, 8]) {
      const teams = Array.from({ length: n }, (_, i) => `T${i + 1}`);
      const rounds = generateRoundRobin(teams, 1);
      expect(rounds).toHaveLength(n - 1);

      const allPairings = rounds.flatMap((r) => r.pairings);
      expect(allPairings).toHaveLength(roundRobinMatchCount(n, 1));

      // Không đội nào đá 2 trận trong cùng 1 lượt
      for (const r of rounds) {
        expect(r.bye).toBeNull();
        const seen = new Set<string>();
        for (const p of r.pairings) {
          expect(p.home).not.toBe(p.away);
          expect(seen.has(p.home)).toBe(false);
          expect(seen.has(p.away)).toBe(false);
          seen.add(p.home);
          seen.add(p.away);
        }
        expect(seen.size).toBe(n);
      }

      // Mỗi cặp gặp nhau đúng 1 lần
      const pairCount = new Map<string, number>();
      for (const p of allPairings) {
        const key = [p.home, p.away].sort().join('-');
        pairCount.set(key, (pairCount.get(key) ?? 0) + 1);
      }
      expect(pairCount.size).toBe((n * (n - 1)) / 2);
      pairCount.forEach((c) => expect(c).toBe(1));
    }
  });

  it('xử lý đúng N lẻ (5 đội) có đội nghỉ mỗi lượt', () => {
    const teams = ['A', 'B', 'C', 'D', 'E'];
    const rounds = generateRoundRobin(teams, 1);
    expect(rounds).toHaveLength(5);
    const byes = new Set<string>();
    const pairs = new Map<string, number>();

    for (const r of rounds) {
      expect(r.bye).not.toBeNull();
      byes.add(r.bye!);
      expect(r.pairings).toHaveLength(2);
      const active = new Set<string>([r.bye!]);
      for (const p of r.pairings) {
        active.add(p.home);
        active.add(p.away);
        const key = [p.home, p.away].sort().join('-');
        pairs.set(key, (pairs.get(key) ?? 0) + 1);
      }
      expect(active.size).toBe(5);
    }
    expect(byes.size).toBe(5);
    expect(pairs.size).toBe(10);
  });

  it('2 lượt đảo sân chính xác và mỗi cặp gặp 2 lần', () => {
    const teams = ['A', 'B', 'C', 'D'];
    const rounds = generateRoundRobin(teams, 2);
    expect(rounds).toHaveLength(6);
    const all = rounds.flatMap((r) => r.pairings);
    expect(all).toHaveLength(roundRobinMatchCount(4, 2));

    const directed = new Set(all.map((p) => `${p.home}->${p.away}`));
    expect(directed.size).toBe(12);
  });
});
