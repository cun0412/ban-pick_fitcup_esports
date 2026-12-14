import { describe, expect, it } from 'vitest';
import { resolveSheetMatch, type SheetMatchItem } from '../../publicHub';
import type { Tournament } from '../types';

describe('resolveSheetMatch', () => {
  const tournament: Tournament = {
    id: 't1',
    name: 'FIT CUP S3',
    season: 'S3',
    logo: '',
    status: 'ongoing',
    startDate: '2026-11-22',
    endDate: '2027-01-07',
    rules: {} as any,
    stages: [],
    venues: [],
    players: [],
    draws: [],
    sponsors: [],
    version: 1,
    createdAt: '',
    updatedAt: '',
    teams: [
      { id: 'tm1', name: 'MFE', shortName: 'MFE', logo: '', color: '#2B82FF', status: 'approved', groupId: 'A' },
      { id: 'tm2', name: 'IT65A', shortName: 'IT65A', logo: '', color: '#FF4655', status: 'approved', groupId: 'A' },
    ],
    matches: [
      {
        id: 'm1',
        code: 'A5',
        stageId: 'st1',
        groupId: 'A',
        round: 1,
        homeTeamId: 'tm1',
        awayTeamId: 'tm2',
        status: 'finished',
        score: { home: 2, away: 5 },
        referees: { main: '', assistant1: '', assistant2: '', fourth: '' },
        events: [],
      },
    ],
  };

  it('tự động khớp cặp đội (kể cả khi đảo thứ tự Đội 1 / Đội 2) và đồng bộ tỉ số, trạng thái, bảng', () => {
    const sm: SheetMatchItem = {
      id: 'sm1',
      matchLabel: 'Trận 1',
      discipline: 'football',
      team1: 'IT65A',
      team1Status: 'Đã xác nhận',
      team2: 'MFE',
      team2Status: 'Đã xác nhận',
      matchDate: 'Chủ Nhật',
      matchTime: '13h30-17h30',
      status: 'Chờ BTC xác nhận',
      venueStatus: 'Đã hoàn thành',
      visible: true,
    };

    const resolved = resolveSheetMatch(sm, tournament);
    expect(resolved.linkedCode).toBe('A5');
    expect(resolved.score1).toBe(5);
    expect(resolved.score2).toBe(2);
    expect(resolved.status).toBe('Kết thúc');
    expect(resolved.groupName).toBe('Bảng A');
  });
});
