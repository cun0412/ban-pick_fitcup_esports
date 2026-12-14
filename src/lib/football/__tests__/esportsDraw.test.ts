import { describe, expect, it } from 'vitest';
import { generateEsportsDraw, parseEsportsPresetText } from '../../esportsDraw';

describe('esportsDraw', () => {
  it('tạo đủ cặp đấu vòng tròn 1 lượt và 2 lượt', () => {
    const r1 = generateEsportsDraw({
      teamNames: ['Team A', 'Team B', 'Team C', 'Team D'],
      format: 'round-robin-1',
    });
    expect(r1.matches).toHaveLength(6);

    const r2 = generateEsportsDraw({
      teamNames: ['Team A', 'Team B', 'Team C', 'Team D'],
      format: 'round-robin-2',
    });
    expect(r2.matches).toHaveLength(12);
  });

  it('chia bảng và tạo cặp đấu vòng tròn theo từng bảng', () => {
    const res = generateEsportsDraw({
      teamNames: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'],
      format: 'groups-rr',
      groupCount: 2,
    });
    expect(res.groups).toHaveLength(2);
    expect(res.groups[0].teams).toHaveLength(3);
    expect(res.groups[1].teams).toHaveLength(3);
    expect(res.matches).toHaveLength(6); // mỗi bảng 3 đội -> 3 trận
  });

  it('tạo nhánh loại trực tiếp và tự xử lý BYE khi số đội lẻ', () => {
    const res = generateEsportsDraw({
      teamNames: ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'],
      format: 'knockout',
    });
    expect(res.matches).toHaveLength(4);
    expect(res.matches.some((m) => m.team2 === 'BYE')).toBe(true);
  });

  it('nhập sẵn bảng đấu và cặp đấu từ text/Excel', () => {
    const fromGroups = parseEsportsPresetText('Bảng A: A1, A2, A3\nBảng B: B1, B2, B3');
    expect(fromGroups.groups).toHaveLength(2);
    expect(fromGroups.matches).toHaveLength(6);

    const fromPairs = parseEsportsPresetText('5 Cái Tôi vs Ham Esport\nTrận 2\tCS66\tATTT66\tBO3');
    expect(fromPairs.matches).toHaveLength(2);
    expect(fromPairs.matches[0].team1).toBe('5 Cái Tôi');
    expect(fromPairs.matches[1].team2).toBe('ATTT66');
  });
});

import { computeEsportsStandings } from '../../esportsDraw';

describe('computeEsportsStandings', () => {
  it('tính điểm, hiệu số và xếp hạng đúng cho Valorant / Liên Quân', () => {
    const groups = computeEsportsStandings({
      teamNames: ['Team A', 'Team B', 'Team C'],
      matches: [
        { groupName: 'Bảng A', team1: 'Team A', team2: 'Team B', score1: 2, score2: 0, status: 'Kết thúc' },
        { groupName: 'Bảng A', team1: 'Team B', team2: 'Team C', score1: 2, score2: 1, status: 'Kết thúc' },
        { groupName: 'Bảng A', team1: 'Team A', team2: 'Team C', score1: null, score2: null, status: 'Đã xác nhận' },
      ],
    });
    expect(groups).toHaveLength(1);
    expect(groups[0].rows[0].teamName).toBe('Team A');
    expect(groups[0].rows[0].points).toBe(3);
    expect(groups[0].rows[0].diff).toBe(2);
    expect(groups[0].rows[1].teamName).toBe('Team B');
    expect(groups[0].rows[1].points).toBe(3);
    expect(groups[0].rows[1].diff).toBe(-1);
  });

  it('hỗ trợ tùy chỉnh điểm thắng/hòa/thua của BTC', () => {
    const groups = computeEsportsStandings({
      teamNames: ['A', 'B'],
      matches: [
        { team1: 'A', team2: 'B', score1: 2, score2: 1, status: 'Kết thúc' },
      ],
      scoring: { win: 1, draw: 0, loss: 0 },
    });
    expect(groups[0].rows[0].points).toBe(1);
    expect(groups[0].rows[1].points).toBe(0);
  });
});
