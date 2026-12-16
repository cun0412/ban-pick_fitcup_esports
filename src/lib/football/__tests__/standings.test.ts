import { describe, expect, it } from 'vitest';
import { DEFAULT_LEAGUE_RULES } from '../defaults';
import { EMPTY_REFEREES } from '../matchResult';
import { calculatePlayerSuspensions, calculateStandings } from '../standings';
import type { Match, Player, Team } from '../types';

function makeTeam(id: string, name = id): Team {
  return { id, name, shortName: id, logo: '', color: '#2B82FF', status: 'approved' };
}

function makeMatch(
  id: string,
  home: string,
  away: string,
  sh: number,
  sa: number,
  extra?: Partial<Match>
): Match {
  return {
    id,
    stageId: 's1',
    groupId: 'A',
    round: 1,
    code: id,
    homeTeamId: home,
    awayTeamId: away,
    date: '2026-12-01',
    time: '15:00',
    venueId: 'v1',
    referees: { ...EMPTY_REFEREES },
    status: 'finished',
    score: { home: sh, away: sa },
    events: [],
    ...extra,
  };
}

describe('calculateStandings & suspensions', () => {
  it('phân hạng 2 đội bằng điểm dựa theo đối đầu trực tiếp', () => {
    const teams = [makeTeam('A'), makeTeam('B'), makeTeam('C'), makeTeam('D')];
    const matches = [
      // B thắng A 1-0, nhưng A thắng C 5-0 và thắng D 1-0 (A=6đ), B thắng C 1-0 và thua D 0-1 (B=6đ)
      // Cả A và B đều 6 điểm; A hơn HS tổng (+5 vs 0) nhưng B xếp trên nhờ thắng đối đầu trực tiếp!
      makeMatch('m1', 'B', 'A', 1, 0),
      makeMatch('m2', 'A', 'C', 5, 0),
      makeMatch('m3', 'A', 'D', 1, 0),
      makeMatch('m4', 'B', 'C', 1, 0),
      makeMatch('m5', 'D', 'B', 1, 0),
    ];
    const rows = calculateStandings({
      teamIds: ['A', 'B', 'C', 'D'],
      teams,
      matches,
      rules: DEFAULT_LEAGUE_RULES,
    });
    expect(rows.slice(0, 2).map((r) => r.teamId)).toEqual(['B', 'A']);
    expect(rows[0].tiebreakReason).toContain('Đối đầu');
  });

  it('xử lý đúng 3 đội bằng điểm theo đối đầu vòng tròn (H2H mini-table)', () => {
    const teams = [makeTeam('A'), makeTeam('B'), makeTeam('C'), makeTeam('D')];
    const matches = [
      // A, B, C thắng vòng tròn lẫn nhau (cùng 6 điểm tổng sau khi thắng D):
      // A thắng B 3-0, B thắng C 2-1, C thắng A 1-0 → H2H: A (+2), C (0), B (-2)
      makeMatch('m1', 'A', 'B', 3, 0),
      makeMatch('m2', 'B', 'C', 2, 1),
      makeMatch('m3', 'C', 'A', 1, 0),
      // D thua cả 3 nhưng để lọt khác nhau khiến tổng HS của B cao nhất nếu không xét H2H
      makeMatch('m4', 'A', 'D', 1, 0),
      makeMatch('m5', 'B', 'D', 6, 0),
      makeMatch('m6', 'C', 'D', 2, 0),
    ];
    const rows = calculateStandings({
      teamIds: ['A', 'B', 'C', 'D'],
      teams,
      matches,
      rules: DEFAULT_LEAGUE_RULES,
    });
    expect(rows.map((r) => r.teamId)).toEqual(['A', 'C', 'B', 'D']);
  });

  it('phân hạng theo Fair Play khi điểm, đối đầu, hiệu số và bàn thắng bằng nhau', () => {
    const teams = [makeTeam('A'), makeTeam('B')];
    const matches = [
      makeMatch('m1', 'A', 'B', 1, 1, {
        events: [
          { id: 'e1', type: 'yellow', teamId: 'A', playerId: 'p1', minute: 10 },
          { id: 'e2', type: 'yellow', teamId: 'A', playerId: 'p2', minute: 20 },
        ],
      }),
    ];
    const rows = calculateStandings({
      teamIds: ['A', 'B'],
      teams,
      matches,
      rules: DEFAULT_LEAGUE_RULES,
    });
    expect(rows.map((r) => r.teamId)).toEqual(['B', 'A']);
    expect(rows[0].tiebreakReason).toContain('Fair Play');
  });

  it('tính xử thua (forfeit) đúng tỉ số luật', () => {
    const teams = [makeTeam('A'), makeTeam('B')];
    const matches = [
      makeMatch('m1', 'A', 'B', 0, 0, { status: 'forfeit', forfeitWinner: 'away' }),
    ];
    const rows = calculateStandings({
      teamIds: ['A', 'B'],
      teams,
      matches,
      rules: DEFAULT_LEAGUE_RULES,
    });
    expect(rows[0].teamId).toBe('B');
    expect(rows[0].points).toBe(3);
    expect(rows[0].goalsFor).toBe(3);
    expect(rows[1].goalsAgainst).toBe(3);
  });

  it('tính treo giò khi tích luỹ đủ 2 thẻ vàng và xoá sau khi qua trận kế', () => {
    const players: Player[] = [
      { id: 'p1', teamId: 'A', fullName: 'Nguyễn A', shirtNumber: 10, position: 'FW', photo: '', isCaptain: true },
    ];
    const matches: Match[] = [
      makeMatch('m1', 'A', 'B', 1, 0, {
        date: '2026-12-01',
        events: [{ id: 'e1', type: 'yellow', teamId: 'A', playerId: 'p1', minute: 12 }],
      }),
      makeMatch('m2', 'A', 'C', 2, 0, {
        date: '2026-12-03',
        events: [{ id: 'e2', type: 'yellow', teamId: 'A', playerId: 'p1', minute: 40 }],
      }),
    ];
    const stageTypes = new Map([['s1', 'group']]);
    const susp = calculatePlayerSuspensions({
      players,
      matches,
      stageTypesById: stageTypes,
      rules: DEFAULT_LEAGUE_RULES,
    });
    expect(susp.get('p1')?.isSuspended).toBe(true);
    expect(susp.get('p1')?.suspendedMatchesLeft).toBe(1);
  });

  it('xét Fair Play theo thứ tự: ít thẻ đỏ -> ít thẻ vàng -> ít số lỗi', () => {
    const teams = [makeTeam('A'), makeTeam('B'), makeTeam('C')];
    const matches: Match[] = [
      makeMatch('m1', 'A', 'B', 1, 1, {
        fouls: { home: 2, away: 5 },
        events: [
          { id: 'y1', type: 'yellow', teamId: 'A', minute: 10 },
          { id: 'y2', type: 'yellow', teamId: 'B', minute: 20 },
        ],
      }),
      makeMatch('m2', 'B', 'C', 1, 1, {
        fouls: { home: 0, away: 1 },
      }),
      makeMatch('m3', 'A', 'C', 1, 1, {
        fouls: { home: 1, away: 1 },
        events: [{ id: 'r1', type: 'red', teamId: 'C', minute: 30 }],
      }),
    ];
    const rows = calculateStandings({
      teamIds: ['A', 'B', 'C'],
      teams,
      matches,
      rules: DEFAULT_LEAGUE_RULES,
    });
    // C có 1 thẻ đỏ nên xếp cuối; A và B đều 0 đỏ 1 vàng -> A ít lỗi hơn (3 < 5) nên A xếp trên B
    expect(rows.map((r) => r.teamId)).toEqual(['A', 'B', 'C']);
  });
});
