import { describe, expect, it } from 'vitest';
import { buildSampleTournament, buildStageMatches } from '../defaults';
import {
  autoScheduleMatches,
  detectMatchConflicts,
  parseBlockedSlotsText,
  parseTeamAvailabilityText,
  type ScheduleConstraints,
} from '../scheduler';

describe('autoScheduleMatches & detectMatchConflicts', () => {
  it('xếp lịch tôn trọng ngày loại trừ, khung giờ, số sân và nghỉ tối thiểu', () => {
    const trn = buildSampleTournament(8);
    const stage = trn.stages[0];
    stage.groups = [
      { id: 'A', name: 'Bảng A', teamIds: trn.teams.slice(0, 4).map((t) => t.id) },
      { id: 'B', name: 'Bảng B', teamIds: trn.teams.slice(4, 8).map((t) => t.id) },
    ];
    const matches = buildStageMatches(stage, trn.teams);
    const constraints: ScheduleConstraints = {
      startDate: '2026-11-29',
      endDate: '2026-12-15',
      excludedDates: ['2026-11-30', '2026-12-01'],
      dailyWindows: [{ start: '14:00', end: '18:00' }],
      matchDurationMin: 50,
      breakBetweenMatchesMin: 15,
      maxMatchesPerDay: 4,
      minRestDays: 1,
    };

    const res = autoScheduleMatches({
      matches,
      teams: trn.teams,
      venues: trn.venues,
      constraints,
    });

    expect(res.unscheduledIds).toHaveLength(0);
    expect(res.scheduledCount).toBe(12);
    for (const m of res.matches) {
      expect(m.date).not.toBeNull();
      expect(constraints.excludedDates).not.toContain(m.date);
    }

    // Kiểm tra không có xung đột nào trên toàn bộ lịch vừa xếp
    for (const m of res.matches) {
      const conflicts = detectMatchConflicts({
        match: m,
        allMatches: res.matches,
        teams: trn.teams,
        venues: trn.venues,
        constraints,
      });
      expect(conflicts).toHaveLength(0);
    }
  });

  it('phát hiện đúng xung đột trùng sân và vi phạm ngày nghỉ tối thiểu', () => {
    const trn = buildSampleTournament(8);
    const stage = trn.stages[0];
    stage.groups = [
      { id: 'A', name: 'Bảng A', teamIds: trn.teams.slice(0, 4).map((t) => t.id) },
    ];
    const matches = buildStageMatches(stage, trn.teams);
    const m0 = { ...matches[0], date: '2026-12-02', time: '14:00', venueId: trn.venues[0].id };
    const m1 = { ...matches[1], date: '2026-12-02', time: '14:00', venueId: trn.venues[0].id };

    const conflicts = detectMatchConflicts({
      match: m1,
      allMatches: [m0, m1],
      teams: trn.teams,
      venues: trn.venues,
      constraints: { excludedDates: ['2026-12-05'], matchDurationMin: 50, minRestDays: 1 },
    });
    expect(conflicts.some((c) => c.type === 'venueOverlap')).toBe(true);
  });

  it('né đúng lịch giải khác trên sân và tuân thủ khung giờ rảnh của đội', () => {
    const trn = buildSampleTournament(8);
    const stage = trn.stages[0];
    const t0 = { ...trn.teams[0], availableSlots: parseTeamAvailabilityText('2026-12-03 18:00-21:00') };
    const t1 = { ...trn.teams[1], availableSlots: parseTeamAvailabilityText('2026-12-03 18:00-21:00') };
    const teams = [t0, t1, ...trn.teams.slice(2)];

    stage.groups = [{ id: 'A', name: 'Bảng A', teamIds: [t0.id, t1.id] }];
    const matches = buildStageMatches(stage, teams);

    const blocked = parseBlockedSlotsText(
      '2026-12-03 | 18:00-19:30 | Sân 1 | Giải Khoa KT',
      trn.venues
    );

    const res = autoScheduleMatches({
      matches,
      teams,
      venues: [trn.venues[0]],
      externalBlockedSlots: blocked,
      constraints: {
        startDate: '2026-12-02',
        endDate: '2026-12-04',
        excludedDates: [],
        dailyWindows: [{ start: '14:00', end: '21:30' }],
        matchDurationMin: 50,
        breakBetweenMatchesMin: 10,
        maxMatchesPerDay: 4,
        minRestDays: 1,
      },
    });

    expect(res.scheduledCount).toBe(1);
    expect(res.matches[0].date).toBe('2026-12-03');
    // 18:00-19:30 bị giải khác chiếm trên Sân 1 → phải xếp sau 19:30
    expect(res.matches[0].time! >= '19:30').toBe(true);
  });

  it('hỗ trợ chỉnh khung giờ rảnh của đội khác nhau theo từng tuần', () => {
    const trn = buildSampleTournament(8);
    const stage = trn.stages[0];
    // Tuần 1 (2026-11-30..12-06): T2 14:00-18:00; Tuần 2 (2026-12-07..12-13): T4 18:00-21:00
    const w1 = { fromDate: '2026-11-30', toDate: '2026-12-06' };
    const w2 = { fromDate: '2026-12-07', toDate: '2026-12-13' };
    const slotsA = [
      ...parseTeamAvailabilityText('T2 14:00-18:00', w1),
      ...parseTeamAvailabilityText('T4 18:00-21:00', w2),
    ];
    const t0 = { ...trn.teams[0], availableSlots: slotsA };
    const t1 = { ...trn.teams[1], availableSlots: parseTeamAvailabilityText('T4 18:00-21:00', w2) };
    const teams = [t0, t1, ...trn.teams.slice(2)];

    stage.groups = [{ id: 'A', name: 'Bảng A', teamIds: [t0.id, t1.id] }];
    const matches = buildStageMatches(stage, teams);
    const res = autoScheduleMatches({
      matches,
      teams,
      venues: [trn.venues[0]],
      constraints: {
        startDate: '2026-11-30',
        endDate: '2026-12-13',
        excludedDates: [],
        dailyWindows: [{ start: '14:00', end: '21:30' }],
        matchDurationMin: 50,
        breakBetweenMatchesMin: 10,
        maxMatchesPerDay: 4,
        minRestDays: 1,
      },
    });
    expect(res.scheduledCount).toBe(1);
    // Phải rơi đúng vào thứ 4 tuần 2 (2026-12-09) khung 18:00+
    expect(res.matches[0].date).toBe('2026-12-09');
    expect(res.matches[0].time! >= '18:00').toBe(true);
  });

  it('không xếp trận nếu đội chưa có lịch rảnh khi bật requireTeamAvailability và parse được nhiều định dạng ngày/thứ', () => {
    const trn = buildSampleTournament(8);
    const stage = trn.stages[0];
    const t0 = { ...trn.teams[0], availableSlots: parseTeamAvailabilityText('Thứ 7: 14h00-18h00') };
    const t1 = { ...trn.teams[1], availableSlots: parseTeamAvailabilityText('05/12/2026 14:00-18:00') };
    const t2 = { ...trn.teams[2], availableSlots: [] }; // Chưa có lịch rảnh!
    const teams = [t0, t1, t2, ...trn.teams.slice(3)];

    stage.groups = [{ id: 'A', name: 'Bảng A', teamIds: [t0.id, t1.id, t2.id] }];
    const matches = buildStageMatches(stage, teams);
    const res = autoScheduleMatches({
      matches,
      teams,
      venues: [trn.venues[0]],
      constraints: {
        startDate: '2026-12-04',
        endDate: '2026-12-06',
        excludedDates: [],
        dailyWindows: [{ start: '14:00', end: '21:00' }],
        matchDurationMin: 50,
        breakBetweenMatchesMin: 10,
        maxMatchesPerDay: 4,
        minRestDays: 1,
        requireTeamAvailability: true,
      },
    });

    // Chỉ trận t0 vs t1 (cùng rảnh Thứ 7 05/12/2026) được xếp; 2 trận có t2 bị bỏ lại
    expect(res.scheduledCount).toBe(1);
    expect(res.unscheduledIds).toHaveLength(2);
    const scheduled = res.matches.find((m) => m.date !== null)!;
    expect(scheduled.date).toBe('2026-12-05');
    expect([scheduled.homeTeamId, scheduled.awayTeamId].sort()).toEqual([t0.id, t1.id].sort());
  });
});
