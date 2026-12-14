import { describe, expect, it } from 'vitest';
import { DEFAULT_LEAGUE_RULES } from '../defaults';
import { generateKnockoutBracket, propagateKnockout } from '../knockout';
import type { QualifierSlot } from '../knockout';

function makeQualifiers(n: number): QualifierSlot[] {
  return Array.from({ length: n }, (_, i) => ({
    label: `Đội ${i + 1}`,
    teamId: `T${i + 1}`,
    groupId: i % 2 === 0 ? 'A' : 'B',
    source: { type: 'team', teamId: `T${i + 1}` },
  }));
}

describe('generateKnockoutBracket & propagateKnockout', () => {
  it('tạo đúng số trận cho 4, 6, 8, 12, 16 đội (có bye khi không phải 2^k)', () => {
    expect(generateKnockoutBracket({ stageId: 'ko', qualifiers: makeQualifiers(4) })).toHaveLength(3);
    // 6 đội: bracket 8 → 2 trận vòng 1 (2 bye) + 2 BK + 1 CK = 5 trận
    expect(generateKnockoutBracket({ stageId: 'ko', qualifiers: makeQualifiers(6) })).toHaveLength(5);
    expect(generateKnockoutBracket({ stageId: 'ko', qualifiers: makeQualifiers(8) })).toHaveLength(7);
    // 12 đội: bracket 16 → 4 trận vòng 1 + 4 TK + 2 BK + 1 CK = 11 trận
    expect(generateKnockoutBracket({ stageId: 'ko', qualifiers: makeQualifiers(12) })).toHaveLength(11);
    expect(generateKnockoutBracket({ stageId: 'ko', qualifiers: makeQualifiers(16), thirdPlace: true })).toHaveLength(16);
  });

  it('đẩy đội thắng & thua sang bán kết/chung kết/tranh hạng 3 và cảnh báo khi sửa kết quả cũ', () => {
    const matches = generateKnockoutBracket({
      stageId: 'ko',
      qualifiers: makeQualifiers(4),
      thirdPlace: true,
    });
    const bk1 = matches.find((m) => m.code === 'BK1')!;
    const bk2 = matches.find((m) => m.code === 'BK2')!;

    bk1.status = 'finished';
    bk1.score = { home: 2, away: 1 };
    bk2.status = 'finished';
    bk2.score = { home: 0, away: 3 };

    const p1 = propagateKnockout(matches, DEFAULT_LEAGUE_RULES);
    const ck = p1.matches.find((m) => m.code === 'CK')!;
    const hb = p1.matches.find((m) => m.code === 'HB')!;
    expect(ck.homeTeamId).toBe(bk1.homeTeamId);
    expect(ck.awayTeamId).toBe(bk2.awayTeamId);
    expect(hb.homeTeamId).toBe(bk1.awayTeamId);
    expect(hb.awayTeamId).toBe(bk2.homeTeamId);

    // Nhập kết quả Chung kết rồi sửa lại BK1 → phải cập nhật CK và cảnh báo
    ck.status = 'finished';
    ck.score = { home: 1, away: 0 };
    const bk1Edited = p1.matches.find((m) => m.code === 'BK1')!;
    bk1Edited.score = { home: 1, away: 2 };

    const p2 = propagateKnockout(p1.matches, DEFAULT_LEAGUE_RULES);
    expect(p2.affectedCompletedMatches.map((m) => m.code)).toContain('CK');
    expect(p2.matches.find((m) => m.code === 'CK')!.homeTeamId).toBe(bk1.awayTeamId);
  });
});
