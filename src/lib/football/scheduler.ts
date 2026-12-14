import type {
  ExternalBlockedSlot,
  Match,
  Team,
  TeamAvailabilitySlot,
  TimeWindow,
  Venue,
} from './types';
import { makeId } from './rng';

export interface ScheduleConstraints {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  /** Các ngày được phép thi đấu trong tuần (0=CN..6=T7). Rỗng = mọi ngày */
  allowedWeekdays?: number[];
  /** Ngày loại trừ (thi, lễ) */
  excludedDates: string[];
  /** Khung giờ chung mỗi ngày khi sân không cấu hình riêng */
  dailyWindows: TimeWindow[];
  matchDurationMin: number;
  breakBetweenMatchesMin: number;
  maxMatchesPerDay: number;
  /** Số ngày nghỉ tối thiểu giữa hai trận của cùng 1 đội (0 = được đá cùng ngày, 1 = cách ít nhất 1 ngày) */
  minRestDays: number;
  /** Nếu true: đội chưa có khung giờ rảnh (availableSlots rỗng) sẽ KHÔNG được xếp lịch */
  requireTeamAvailability?: boolean;
}

export interface ScheduleSlot {
  date: string;
  time: string;
  venueId: string;
  startMin: number;
  endMin: number;
}

export interface AutoScheduleResult {
  matches: Match[];
  scheduledCount: number;
  unscheduledIds: string[];
  reasons: string[];
  suggestions: string[];
}

export interface MatchConflict {
  type:
    | 'teamOverlap'
    | 'venueOverlap'
    | 'minRest'
    | 'excludedDate'
    | 'teamBusy'
    | 'teamUnavailable'
    | 'venueUnavailable'
    | 'venueBlocked';
  message: string;
  otherMatchId?: string;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function minutesToTime(min: number): string {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function enumerateDates(from: string, to: string): string[] {
  const out: string[] = [];
  if (!from || !to || from > to) return out;
  const cur = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  let guard = 0;
  while (cur <= end && guard++ < 400) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}

export function daysBetween(d1: string, d2: string): number {
  const t1 = Date.parse(`${d1}T00:00:00Z`);
  const t2 = Date.parse(`${d2}T00:00:00Z`);
  return Math.round(Math.abs(t2 - t1) / 86400000);
}

function isVenueAvailableOnDate(venue: Venue, date: string): boolean {
  if (!venue.availability || venue.availability.length === 0) return true;
  return venue.availability.some((r) => date >= r.from && date <= r.to);
}

function isTeamAvailableAtSlot(
  team: Team | null | undefined,
  date: string,
  startMin: number,
  endMin: number,
  requireAvailability = false
): boolean {
  const slots = team?.availableSlots;
  if (!slots || slots.length === 0) return !requireAvailability;
  const wd = new Date(`${date}T00:00:00Z`).getUTCDay();
  return slots.some((av) => {
    if (av.fromDate && date < av.fromDate) return false;
    if (av.toDate && date > av.toDate) return false;
    const matchDay = av.date ? av.date === date : av.weekday === wd;
    if (!matchDay) return false;
    return startMin >= timeToMinutes(av.start) && endMin <= timeToMinutes(av.end);
  });
}

function findExternalBlock(
  blocked: readonly ExternalBlockedSlot[] | undefined,
  venueId: string | null | undefined,
  date: string,
  startMin: number,
  endMin: number
): ExternalBlockedSlot | null {
  if (!blocked || blocked.length === 0 || !venueId) return null;
  return (
    blocked.find((b) => {
      if (b.venueId !== venueId || b.date !== date) return false;
      const bStart = timeToMinutes(b.start);
      const bEnd = timeToMinutes(b.end);
      return !(endMin <= bStart || startMin >= bEnd);
    }) ?? null
  );
}

function buildVenueSlots(
  venues: readonly Venue[],
  constraints: ScheduleConstraints
): ScheduleSlot[] {
  const excluded = new Set(constraints.excludedDates);
  const allowedDays =
    constraints.allowedWeekdays && constraints.allowedWeekdays.length > 0
      ? new Set(constraints.allowedWeekdays)
      : null;
  const step = Math.max(15, constraints.matchDurationMin + constraints.breakBetweenMatchesMin);
  const slots: ScheduleSlot[] = [];

  for (const date of enumerateDates(constraints.startDate, constraints.endDate)) {
    if (excluded.has(date)) continue;
    if (allowedDays) {
      const wd = new Date(`${date}T00:00:00Z`).getUTCDay();
      if (!allowedDays.has(wd)) continue;
    }

    for (const v of venues) {
      if (!isVenueAvailableOnDate(v, date)) continue;
      const windows = v.dailyWindows.length > 0 ? v.dailyWindows : constraints.dailyWindows;
      for (const w of windows) {
        const wStart = timeToMinutes(w.start);
        const wEnd = timeToMinutes(w.end);
        for (let t = wStart; t + constraints.matchDurationMin <= wEnd; t += step) {
          slots.push({
            date,
            time: minutesToTime(t),
            venueId: v.id,
            startMin: t,
            endMin: t + constraints.matchDurationMin,
          });
        }
      }
    }
  }

  slots.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.startMin - b.startMin ||
      a.venueId.localeCompare(b.venueId)
  );
  return slots;
}

/**
 * Tự động gán ngày/giờ/sân cho các trận CHƯA ĐẤU (giữ nguyên trận đã có kết quả).
 */
export function autoScheduleMatches(params: {
  matches: readonly Match[];
  teams: readonly Team[];
  venues: readonly Venue[];
  constraints: ScheduleConstraints;
  /** Khung giờ sân bị giải khác chiếm */
  externalBlockedSlots?: readonly ExternalBlockedSlot[];
  /** Chỉ xếp lại các trận chưa đấu thuộc stageId này (rỗng = mọi trận chưa đấu) */
  stageId?: string;
}): AutoScheduleResult {
  const { matches, teams, venues, constraints, externalBlockedSlots, stageId } = params;
  const teamsById = new Map(teams.map((t) => [t.id, t]));
  const slots = buildVenueSlots(venues, constraints);

  const isTarget = (m: Match) =>
    (!stageId || m.stageId === stageId) && m.status === 'scheduled';

  const requireAvail = Boolean(constraints.requireTeamAvailability);

  // Đếm số khung giờ hợp lệ ban đầu của từng trận để ưu tiên xếp trận bị ràng buộc chặt nhất trước (MRV)
  const countCandidateSlots = (m: Match): number => {
    const h = m.homeTeamId ? teamsById.get(m.homeTeamId) : null;
    const a = m.awayTeamId ? teamsById.get(m.awayTeamId) : null;
    const busy = new Set([...(h?.busyDates ?? []), ...(a?.busyDates ?? [])]);
    let cnt = 0;
    for (const s of slots) {
      if (busy.has(s.date)) continue;
      if (findExternalBlock(externalBlockedSlots, s.venueId, s.date, s.startMin, s.endMin)) continue;
      if (
        !isTeamAvailableAtSlot(h, s.date, s.startMin, s.endMin, requireAvail) ||
        !isTeamAvailableAtSlot(a, s.date, s.startMin, s.endMin, requireAvail)
      ) {
        continue;
      }
      cnt += 1;
    }
    return cnt;
  };

  // Giữ lịch của các trận đã đấu / đang đấu / xử thua để tránh trùng
  const fixedMatches = matches.filter((m) => !isTarget(m) && m.date && m.time && m.venueId);
  const targetMatches = matches
    .filter(isTarget)
    .map((m) => ({ m, cand: countCandidateSlots(m) }))
    .sort((a, b) => a.m.round - b.m.round || a.cand - b.cand || a.m.code.localeCompare(b.m.code))
    .map((x) => x.m);

  const dayCount = new Map<string, number>();
  const usedVenueSlot = new Set<string>();
  const teamDates = new Map<string, Set<string>>();
  const teamSlotTimes = new Map<string, Array<{ date: string; start: number; end: number }>>();

  const recordSlot = (m: Match, date: string, startMin: number, endMin: number, venueId: string) => {
    dayCount.set(date, (dayCount.get(date) ?? 0) + 1);
    usedVenueSlot.add(`${date}|${venueId}|${startMin}`);
    for (const tid of [m.homeTeamId, m.awayTeamId]) {
      if (!tid) continue;
      if (!teamDates.has(tid)) teamDates.set(tid, new Set());
      teamDates.get(tid)!.add(date);
      if (!teamSlotTimes.has(tid)) teamSlotTimes.set(tid, []);
      teamSlotTimes.get(tid)!.push({ date, start: startMin, end: endMin });
    }
  };

  for (const fm of fixedMatches) {
    const startMin = timeToMinutes(fm.time!);
    recordSlot(fm, fm.date!, startMin, startMin + constraints.matchDurationMin, fm.venueId!);
  }

  const assignedById = new Map<string, Match>();
  const unscheduledIds: string[] = [];

  for (const m of targetMatches) {
    const homeTeam = m.homeTeamId ? teamsById.get(m.homeTeamId) : null;
    const awayTeam = m.awayTeamId ? teamsById.get(m.awayTeamId) : null;
    const busySet = new Set([
      ...(homeTeam?.busyDates ?? []),
      ...(awayTeam?.busyDates ?? []),
    ]);

    let chosen: ScheduleSlot | null = null;
    for (const slot of slots) {
      if (usedVenueSlot.has(`${slot.date}|${slot.venueId}|${slot.startMin}`)) continue;
      if ((dayCount.get(slot.date) ?? 0) >= constraints.maxMatchesPerDay) continue;
      if (busySet.has(slot.date)) continue;
      if (findExternalBlock(externalBlockedSlots, slot.venueId, slot.date, slot.startMin, slot.endMin)) {
        continue;
      }
      if (
        !isTeamAvailableAtSlot(homeTeam, slot.date, slot.startMin, slot.endMin, requireAvail) ||
        !isTeamAvailableAtSlot(awayTeam, slot.date, slot.startMin, slot.endMin, requireAvail)
      ) {
        continue;
      }

      let conflict = false;
      for (const tid of [m.homeTeamId, m.awayTeamId]) {
        if (!tid) continue;
        const times = teamSlotTimes.get(tid) ?? [];
        if (
          times.some(
            (t) => t.date === slot.date && !(slot.endMin <= t.start || slot.startMin >= t.end)
          )
        ) {
          conflict = true;
          break;
        }
        if (constraints.minRestDays > 0) {
          const dates = teamDates.get(tid);
          if (dates) {
            for (const d of dates) {
              if (daysBetween(d, slot.date) < constraints.minRestDays) {
                conflict = true;
                break;
              }
            }
          }
        }
        if (conflict) break;
      }

      if (!conflict) {
        chosen = slot;
        break;
      }
    }

    if (chosen) {
      recordSlot(m, chosen.date, chosen.startMin, chosen.endMin, chosen.venueId);
      assignedById.set(m.id, {
        ...m,
        date: chosen.date,
        time: chosen.time,
        venueId: chosen.venueId,
      });
    } else {
      unscheduledIds.push(m.id);
      assignedById.set(m.id, { ...m, date: null, time: null, venueId: null });
    }
  }

  const reasons: string[] = [];
  const suggestions: string[] = [];
  if (unscheduledIds.length > 0) {
    reasons.push(
      `Còn ${unscheduledIds.length}/${targetMatches.length} trận chưa đủ khung giờ trống phù hợp.`
    );
    if (requireAvail) {
      const missingTeams = new Set<string>();
      for (const uid of unscheduledIds) {
        const um = targetMatches.find((m) => m.id === uid);
        for (const tid of [um?.homeTeamId, um?.awayTeamId]) {
          if (!tid) continue;
          const tm = teamsById.get(tid);
          if (tm && (!tm.availableSlots || tm.availableSlots.length === 0)) {
            missingTeams.add(tm.name);
          }
        }
      }
      if (missingTeams.size > 0) {
        reasons.push(`Các đội chưa có lịch rảnh: ${Array.from(missingTeams).join(', ')}.`);
      }
    }
    if (slots.length < targetMatches.length) {
      suggestions.push('Mở rộng khoảng ngày thi đấu, thêm khung giờ mỗi ngày hoặc bổ sung sân.');
    }
    if (constraints.minRestDays >= 2) {
      suggestions.push('Giảm khoảng nghỉ tối thiểu giữa 2 trận xuống 1 ngày.');
    }
    if (constraints.maxMatchesPerDay < 4) {
      suggestions.push('Tăng số trận tối đa mỗi ngày.');
    }
  }

  return {
    matches: matches.map((orig) => assignedById.get(orig.id) ?? orig),
    scheduledCount: targetMatches.length - unscheduledIds.length,
    unscheduledIds,
    reasons,
    suggestions,
  };
}

/** Kiểm tra xung đột cho một trận cụ thể khi BTC kéo-thả hoặc chỉnh tay ngày/giờ/sân */
export function detectMatchConflicts(params: {
  match: Match;
  allMatches: readonly Match[];
  teams: readonly Team[];
  venues: readonly Venue[];
  externalBlockedSlots?: readonly ExternalBlockedSlot[];
  constraints: Pick<
    ScheduleConstraints,
    'excludedDates' | 'matchDurationMin' | 'minRestDays' | 'requireTeamAvailability'
  >;
}): MatchConflict[] {
  const { match, allMatches, teams, venues, externalBlockedSlots, constraints } = params;
  const conflicts: MatchConflict[] = [];
  if (!match.date || !match.time) return conflicts;

  const start = timeToMinutes(match.time);
  const end = start + constraints.matchDurationMin;

  if (constraints.excludedDates.includes(match.date)) {
    conflicts.push({
      type: 'excludedDate',
      message: `Ngày ${match.date} nằm trong danh sách ngày loại trừ.`,
    });
  }

  if (match.venueId) {
    const venue = venues.find((v) => v.id === match.venueId);
    if (venue && !isVenueAvailableOnDate(venue, match.date)) {
      conflicts.push({
        type: 'venueUnavailable',
        message: `Sân "${venue.name}" không khả dụng vào ngày ${match.date}.`,
      });
    }
    const ext = findExternalBlock(externalBlockedSlots, match.venueId, match.date, start, end);
    if (ext) {
      conflicts.push({
        type: 'venueBlocked',
        message: `Sân đang có lịch giải khác (${ext.start}–${ext.end}${ext.note ? `: ${ext.note}` : ''}).`,
      });
    }
  }

  for (const tid of [match.homeTeamId, match.awayTeamId]) {
    if (!tid) continue;
    const team = teams.find((t) => t.id === tid);
    if (team?.busyDates?.includes(match.date)) {
      conflicts.push({
        type: 'teamBusy',
        message: `Đội ${team.name} đã báo bận ngày ${match.date}.`,
      });
    }
    if (team && !isTeamAvailableAtSlot(team, match.date, start, end, Boolean(constraints.requireTeamAvailability))) {
      conflicts.push({
        type: 'teamUnavailable',
        message:
          !team.availableSlots || team.availableSlots.length === 0
            ? `Đội ${team.name} chưa có lịch rảnh.`
            : `Khung ${match.time} ngày ${match.date} ngoài lịch rảnh của đội ${team.name}.`,
      });
    }
  }

  for (const other of allMatches) {
    if (other.id === match.id || !other.date || !other.time) continue;
    const oStart = timeToMinutes(other.time);
    const oEnd = oStart + constraints.matchDurationMin;
    const timeOverlap = other.date === match.date && !(end <= oStart || start >= oEnd);

    if (timeOverlap && match.venueId && other.venueId === match.venueId) {
      conflicts.push({
        type: 'venueOverlap',
        message: `Trùng sân với trận ${other.code} (${other.date} ${other.time}).`,
        otherMatchId: other.id,
      });
    }

    const sharedTeam = [match.homeTeamId, match.awayTeamId].find(
      (id) => id && (id === other.homeTeamId || id === other.awayTeamId)
    );
    if (sharedTeam) {
      if (timeOverlap) {
        const tName = teams.find((t) => t.id === sharedTeam)?.name ?? sharedTeam;
        conflicts.push({
          type: 'teamOverlap',
          message: `Đội ${tName} bị trùng giờ với trận ${other.code}.`,
          otherMatchId: other.id,
        });
      } else if (
        constraints.minRestDays > 0 &&
        daysBetween(other.date, match.date) < constraints.minRestDays
      ) {
        const tName = teams.find((t) => t.id === sharedTeam)?.name ?? sharedTeam;
        conflicts.push({
          type: 'minRest',
          message: `Đội ${tName} chưa đủ ${constraints.minRestDays} ngày nghỉ so với trận ${other.code} (${other.date}).`,
          otherMatchId: other.id,
        });
      }
    }
  }

  return conflicts;
}

/** Tìm tối đa `limit` khung giờ trống hợp lệ để gợi ý khi hoãn trận */
export function suggestAvailableSlots(params: {
  match: Match;
  allMatches: readonly Match[];
  teams: readonly Team[];
  venues: readonly Venue[];
  externalBlockedSlots?: readonly ExternalBlockedSlot[];
  constraints: ScheduleConstraints;
  limit?: number;
}): ScheduleSlot[] {
  const { match, allMatches, teams, venues, externalBlockedSlots, constraints, limit = 5 } = params;
  const slots = buildVenueSlots(venues, constraints);
  const found: ScheduleSlot[] = [];
  for (const s of slots) {
    const candidate: Match = { ...match, date: s.date, time: s.time, venueId: s.venueId };
    const conflicts = detectMatchConflicts({
      match: candidate,
      allMatches,
      teams,
      venues,
      externalBlockedSlots,
      constraints,
    });
    if (conflicts.length === 0) {
      found.push(s);
      if (found.length >= limit) break;
    }
  }
  return found;
}

const WEEKDAY_MAP: Record<string, number> = {
  CN: 0,
  T2: 1,
  T3: 2,
  T4: 3,
  T5: 4,
  T6: 5,
  T7: 6,
};

function normTimeStr(raw: string): string {
  const m = raw.trim().match(/^(\d{1,2})[:hH](\d{2})$/);
  if (!m) return raw.trim();
  return `${m[1].padStart(2, '0')}:${m[2]}`;
}

/**
 * Đọc danh sách khung giờ rảnh của đội từ văn bản dán nhanh:
 *   "2026-12-02 14:00-18:00", "02/12/2026 14:00-18:00", "T7 14:00-21:00", "Thứ 7: 14h00-21h00", "CN 08:00-11:30"
 */
export function parseTeamAvailabilityText(
  text: string,
  weekRange?: { fromDate: string; toDate: string } | null
): TeamAvailabilitySlot[] {
  const out: TeamAvailabilitySlot[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;

    // 1. YYYY-MM-DD
    const mIso = line.match(
      /^(\d{4}-\d{2}-\d{2})[\s,:;\t]+(\d{1,2}[:hH]\d{2})\s*[-–]\s*(\d{1,2}[:hH]\d{2})$/
    );
    if (mIso) {
      out.push({ date: mIso[1], start: normTimeStr(mIso[2]), end: normTimeStr(mIso[3]) });
      continue;
    }

    // 2. DD/MM/YYYY hoặc DD-MM-YYYY
    const mDmy = line.match(
      /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})[\s,:;\t]+(\d{1,2}[:hH]\d{2})\s*[-–]\s*(\d{1,2}[:hH]\d{2})$/
    );
    if (mDmy) {
      const iso = `${mDmy[3]}-${mDmy[2].padStart(2, '0')}-${mDmy[1].padStart(2, '0')}`;
      out.push({ date: iso, start: normTimeStr(mDmy[4]), end: normTimeStr(mDmy[5]) });
      continue;
    }

    // 3. T2..T7 / Thứ 2..Thứ 7 / CN / Chủ nhật
    const mWd = line.match(
      /^(CN|Chủ\s*nhật|Chu\s*nhat|Thứ\s*[2-7]|Thu\s*[2-7]|T[2-7])[\s,:;\t]+(\d{1,2}[:hH]\d{2})\s*[-–]\s*(\d{1,2}[:hH]\d{2})$/i
    );
    if (mWd) {
      const token = mWd[1].toUpperCase().replace(/\s+/g, '');
      const wd =
        token.includes('CHỦNHẬT') || token.includes('CHUNHAT') || token === 'CN'
          ? 0
          : WEEKDAY_MAP[`T${token.slice(-1)}`];
      if (wd !== undefined) {
        out.push({
          weekday: wd,
          start: normTimeStr(mWd[2]),
          end: normTimeStr(mWd[3]),
          ...(weekRange ? { fromDate: weekRange.fromDate, toDate: weekRange.toDate } : {}),
        });
      }
    }
  }
  return out;
}

/**
 * Đọc lịch bận sân của giải khác từ văn bản/Excel:
 *   "2026-12-02 | 14:00-16:00 | Sân 1 | Giải Khoa KT"
 */
export function parseBlockedSlotsText(
  text: string,
  venues: readonly Venue[],
  fallbackVenueId?: string
): ExternalBlockedSlot[] {
  const out: ExternalBlockedSlot[] = [];
  const defaultVenue = fallbackVenueId || venues[0]?.id || '';
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const parts = line.split(/\t|\||;|,/).map((s) => s.trim());
    const date = parts[0]?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
    const timeMatch = parts[1]?.match(/(\d{1,2}:\d{2})\s*[-–]\s*(\d{1,2}:\d{2})/);
    if (!date || !timeMatch) continue;
    const venueHint = (parts[2] || '').toLowerCase();
    const matchedVenue =
      venues.find((v) => v.name.toLowerCase().includes(venueHint))?.id ?? defaultVenue;
    if (!matchedVenue) continue;
    out.push({
      id: makeId('blk_'),
      venueId: matchedVenue,
      date,
      start: timeMatch[1].padStart(5, '0'),
      end: timeMatch[2].padStart(5, '0'),
      note: parts[3] || 'Giải khác',
    });
  }
  return out;
}
