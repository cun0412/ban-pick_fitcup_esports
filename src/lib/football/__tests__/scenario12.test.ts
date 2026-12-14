import { describe, expect, it } from 'vitest';
import {
  autoScheduleMatches,
  buildGroupsFromDraw,
  buildSampleTournament,
  buildStageMatches,
  calculateStandings,
  drawGroups,
  generateKnockoutBracket,
  getWinnerTeamId,
  propagateKnockout,
  rankBestAcrossGroups,
  type QualifierSlot,
} from '../index';

describe('Kịch bản nghiệm thu Bước 1–4 (12 đội · 3 bảng · Tứ kết -> Chung kết)', () => {
  it('chạy trọn vẹn từ nạp mẫu 12 đội → bốc thăm → xếp lịch → vòng bảng (3 đội bằng điểm) → 8 đội tứ kết → chung kết', () => {
    const trn = buildSampleTournament(12);
    const groupStage = trn.stages[0];
    const koStage = trn.stages[1];

    // 1. Bốc thăm 12 đội vào 3 bảng với seed cố định
    const drawRes = drawGroups({
      teams: trn.teams.map((t) => ({ id: t.id, pot: t.pot, avoidTag: t.avoidTag })),
      groupCount: 3,
      mode: 'pots',
      seed: 20261207,
    });
    expect(drawRes.groups.map((g) => g.length)).toEqual([4, 4, 4]);
    groupStage.groups = buildGroupsFromDraw(drawRes.groups);
    groupStage.drawLocked = true;

    // 2. Tạo cặp đấu & xếp lịch trong 2026-11-29 .. 2026-12-15
    const groupMatches = buildStageMatches(groupStage, trn.teams);
    expect(groupMatches).toHaveLength(18);
    const sched = autoScheduleMatches({
      matches: groupMatches,
      teams: trn.teams,
      venues: trn.venues,
      constraints: {
        startDate: '2026-11-29',
        endDate: '2026-12-15',
        excludedDates: [],
        dailyWindows: [
          { start: '14:00', end: '18:00' },
          { start: '18:30', end: '21:30' },
        ],
        matchDurationMin: 50,
        breakBetweenMatchesMin: 15,
        maxMatchesPerDay: 6,
        minRestDays: 1,
      },
    });
    expect(sched.unscheduledIds).toHaveLength(0);

    // 3. Nhập kết quả giả lập toàn bộ 18 trận, tạo ca bằng điểm 3 đội ở Bảng A
    const [a0, a1, a2, a3] = groupStage.groups[0].teamIds;
    const finishedGroupMatches = sched.matches.map((m) => {
      if (m.groupId === 'A') {
        const pair = [m.homeTeamId, m.awayTeamId];
        // a0 thắng a1 3-0; a1 thắng a2 2-1; a2 thắng a0 1-0; cả 3 thắng a3
        let sh = 1;
        let sa = 0;
        if (pair.includes(a0) && pair.includes(a1)) {
          sh = m.homeTeamId === a0 ? 3 : 0;
          sa = m.homeTeamId === a0 ? 0 : 3;
        } else if (pair.includes(a1) && pair.includes(a2)) {
          sh = m.homeTeamId === a1 ? 2 : 1;
          sa = m.homeTeamId === a1 ? 1 : 2;
        } else if (pair.includes(a2) && pair.includes(a0)) {
          sh = m.homeTeamId === a2 ? 1 : 0;
          sa = m.homeTeamId === a2 ? 0 : 1;
        } else if (pair.includes(a3)) {
          sh = m.homeTeamId === a3 ? 0 : 2;
          sa = m.homeTeamId === a3 ? 2 : 0;
        }
        return { ...m, status: 'finished' as const, score: { home: sh, away: sa } };
      }
      // Bảng B, C: đội seed nhỏ hơn trong trận thắng 2-1
      const idxH = trn.teams.findIndex((t) => t.id === m.homeTeamId);
      const idxA = trn.teams.findIndex((t) => t.id === m.awayTeamId);
      return {
        ...m,
        status: 'finished' as const,
        score: idxH < idxA ? { home: 2, away: 1 } : { home: 1, away: 2 },
      };
    });

    const groupStandings = groupStage.groups.map((g) => ({
      groupId: g.id,
      rows: calculateStandings({
        teamIds: g.teamIds,
        teams: trn.teams,
        matches: finishedGroupMatches,
        rules: trn.rules,
        stageId: groupStage.id,
        groupId: g.id,
      }),
    }));

    // Kiểm tra ca 3 đội bằng 6 điểm ở Bảng A → thứ tự H2H: a0 (+2), a2 (0), a1 (-2), a3 (0đ)
    expect(groupStandings[0].rows.map((r) => r.teamId)).toEqual([a0, a2, a1, a3]);

    // 4. Chọn 8 đội đi tiếp (Nhất, Nhì mỗi bảng + 2 đội hạng 3 xuất sắc nhất)
    const qualifiers: QualifierSlot[] = [];
    for (const rank of [1, 2]) {
      for (const gs of groupStandings) {
        const row = gs.rows.find((r) => r.rank === rank)!;
        qualifiers.push({
          label: `${rank === 1 ? 'Nhất' : 'Nhì'} bảng ${gs.groupId}`,
          teamId: row.teamId,
          groupId: gs.groupId,
          source: { type: 'groupRank', stageId: groupStage.id, groupId: gs.groupId, rank },
        });
      }
    }
    const bestThirds = rankBestAcrossGroups(groupStandings, 3).slice(0, 2);
    bestThirds.forEach((row, idx) => {
      qualifiers.push({
        label: `Hạng 3 xuất sắc #${idx + 1}`,
        teamId: row.teamId,
        groupId: row.groupId,
        source: { type: 'bestRanked', stageId: groupStage.id, rank: 3, index: idx + 1 },
      });
    });
    expect(qualifiers).toHaveLength(8);

    // 5. Sinh nhánh Tứ kết (4 TK + 2 BK + 1 CK + 1 HB = 8 trận) & đẩy kết quả đến Chung kết
    let koMatches = generateKnockoutBracket({
      stageId: koStage.id,
      qualifiers,
      thirdPlace: true,
      avoidSameGroup: true,
    });
    expect(koMatches).toHaveLength(8);

    // Nhập Tứ kết
    koMatches = koMatches.map((m) =>
      m.round === 1 ? { ...m, status: 'finished', score: { home: 2, away: 0 } } : m
    );
    koMatches = propagateKnockout(koMatches, trn.rules).matches;

    // Nhập Bán kết
    koMatches = koMatches.map((m) =>
      m.round === 2 ? { ...m, status: 'finished', score: { home: 1, away: 1 }, penalties: { home: 4, away: 3 } } : m
    );
    koMatches = propagateKnockout(koMatches, trn.rules).matches;

    // Nhập Chung kết & Hạng 3
    koMatches = koMatches.map((m) =>
      m.round === 3 ? { ...m, status: 'finished', score: { home: 3, away: 1 } } : m
    );
    const finalMatch = koMatches.find((m) => m.code === 'CK')!;
    expect(finalMatch.homeTeamId).not.toBeNull();
    expect(finalMatch.awayTeamId).not.toBeNull();
    expect(getWinnerTeamId(finalMatch, trn.rules)).toBe(finalMatch.homeTeamId);
  });
});
