import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  GripVertical,
  MapPin,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card, Input } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import {
  detectMatchConflicts,
  enumerateDates,
  parseBlockedSlotsText,
  parseTeamAvailabilityText,
  suggestAvailableSlots,
  type MatchConflict,
  type ScheduleConstraints,
  type ScheduleSlot,
} from '../../lib/football';
import type { Match } from '../../lib/football/types';

const WEEKDAYS = [
  { v: 1, label: 'T2' },
  { v: 2, label: 'T3' },
  { v: 3, label: 'T4' },
  { v: 4, label: 'T5' },
  { v: 5, label: 'T6' },
  { v: 6, label: 'T7' },
  { v: 0, label: 'CN' },
];

export default function ScheduleTab() {
  const {
    tournament,
    updateTournamentMeta,
    upsertTeam,
    rebuildStageMatches,
    runAutoSchedule,
    updateMatchSchedule,
  } = useFootballLeagueStore();

  const firstGroupStage =
    tournament?.stages.find((s) => s.type === 'group' || s.type === 'league') ??
    tournament?.stages[0];

  const [selectedStageId, setSelectedStageId] = useState<string>(firstGroupStage?.id ?? '');
  const [viewMode, setViewMode] = useState<'date' | 'venue'>('date');
  const [filterGroup, setFilterGroup] = useState<string>('all');

  const [startDate, setStartDate] = useState(
    firstGroupStage?.dateRange?.from ?? '2026-11-29'
  );
  const [endDate, setEndDate] = useState(firstGroupStage?.dateRange?.to ?? '2026-12-15');
  const [excludedText, setExcludedText] = useState('');
  const [allowedWeekdays, setAllowedWeekdays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [windowStart, setWindowStart] = useState('14:00');
  const [windowEnd, setWindowEnd] = useState('21:30');
  const [breakMin, setBreakMin] = useState(15);
  const [maxPerDay, setMaxPerDay] = useState(6);
  const [minRestDays, setMinRestDays] = useState(1);

  const [scheduleFeedback, setScheduleFeedback] = useState<{
    scheduledCount: number;
    unscheduledCount: number;
    reasons: string[];
    suggestions: string[];
  } | null>(null);

  // Lịch bận sân giải khác & lịch rảnh theo đội
  const [showExternalPanel, setShowExternalPanel] = useState(false);
  const [blockedPaste, setBlockedPaste] = useState('');
  const [availTeamId, setAvailTeamId] = useState<string>('');
  const [availWeekIdx, setAvailWeekIdx] = useState<string>('all');
  const [availPaste, setAvailPaste] = useState('');
  const [availError, setAvailError] = useState<string | null>(null);
  const hasAnyTeamAvail = Boolean(
    tournament?.teams.some((t) => (t.availableSlots?.length ?? 0) > 0)
  );
  const [requireTeamAvailability, setRequireTeamAvailability] = useState<boolean>(hasAnyTeamAvail);

  useEffect(() => {
    if (hasAnyTeamAvail) setRequireTeamAvailability(true);
  }, [hasAnyTeamAvail]);

  useEffect(() => {
    const st = tournament?.stages.find((s) => s.id === selectedStageId);
    if (st?.dateRange?.from) setStartDate(st.dateRange.from);
    if (st?.dateRange?.to) setEndDate(st.dateRange.to);
  }, [selectedStageId, tournament?.id]);

  const weeks = useMemo(() => {
    const days = enumerateDates(startDate, endDate);
    const out: Array<{ idx: number; label: string; fromDate: string; toDate: string }> = [];
    for (let i = 0; i < days.length; i += 7) {
      const chunk = days.slice(i, i + 7);
      const idx = Math.floor(i / 7) + 1;
      out.push({
        idx,
        label: `Tuần ${idx} (${chunk[0]} → ${chunk[chunk.length - 1]})`,
        fromDate: chunk[0],
        toDate: chunk[chunk.length - 1],
      });
    }
    return out;
  }, [startDate, endDate]);

  // Kéo-thả & Hoãn trận
  const [draggingMatchId, setDraggingMatchId] = useState<string | null>(null);
  const [pendingMove, setPendingMove] = useState<{
    match: Match;
    conflicts: MatchConflict[];
  } | null>(null);
  const [suggestForMatch, setSuggestForMatch] = useState<{
    match: Match;
    slots: ScheduleSlot[];
  } | null>(null);

  const stageMatches = useMemo(() => {
    if (!tournament) return [];
    return tournament.matches
      .filter((m) => (!selectedStageId || m.stageId === selectedStageId))
      .filter((m) => (filterGroup === 'all' ? true : m.groupId === filterGroup))
      .sort((a, b) => {
        const da = `${a.date ?? '9999-99-99'} ${a.time ?? '99:99'}`;
        const db = `${b.date ?? '9999-99-99'} ${b.time ?? '99:99'}`;
        return da.localeCompare(db) || a.round - b.round || a.code.localeCompare(b.code);
      });
  }, [tournament, selectedStageId, filterGroup]);

  if (!tournament) return null;

  const teamById = new Map(tournament.teams.map((t) => [t.id, t]));
  const venueById = new Map(tournament.venues.map((v) => [v.id, v]));
  const activeAvailTeam =
    tournament.teams.find((t) => t.id === availTeamId) ?? tournament.teams[0] ?? null;

  const constraints: ScheduleConstraints = {
    startDate,
    endDate,
    allowedWeekdays,
    excludedDates: excludedText
      .split(/[\s,;]+/)
      .map((s) => s.trim())
      .filter(Boolean),
    dailyWindows: [{ start: windowStart, end: windowEnd }],
    matchDurationMin: tournament.rules.matchDurationMin || 50,
    breakBetweenMatchesMin: breakMin,
    maxMatchesPerDay: maxPerDay,
    minRestDays,
    requireTeamAvailability,
  };

  const handleAutoSchedule = () => {
    const res = runAutoSchedule(constraints, selectedStageId || undefined);
    if (res) {
      setScheduleFeedback({
        scheduledCount: res.scheduledCount,
        unscheduledCount: res.unscheduledIds.length,
        reasons: res.reasons,
        suggestions: res.suggestions,
      });
    }
  };

  const handleApplyMove = (match: Match, patch: Partial<Match>) => {
    const candidate: Match = { ...match, ...patch };
    const conflicts = detectMatchConflicts({
      match: candidate,
      allMatches: tournament.matches,
      teams: tournament.teams,
      venues: tournament.venues,
      externalBlockedSlots: tournament.externalBlockedSlots,
      constraints,
    });
    if (conflicts.length > 0) {
      setPendingMove({ match: candidate, conflicts });
    } else {
      updateMatchSchedule(match.id, patch);
    }
  };

  const handleAddBlockedSlots = () => {
    const parsed = parseBlockedSlotsText(blockedPaste, tournament.venues);
    if (parsed.length === 0) return;
    updateTournamentMeta({
      externalBlockedSlots: [...(tournament.externalBlockedSlots ?? []), ...parsed],
    });
    setBlockedPaste('');
  };

  const handleSaveTeamAvailability = () => {
    if (!activeAvailTeam) return;
    const weekObj =
      availWeekIdx === 'all'
        ? null
        : weeks.find((w) => String(w.idx) === availWeekIdx) ?? null;
    const parsed = parseTeamAvailabilityText(
      availPaste,
      weekObj ? { fromDate: weekObj.fromDate, toDate: weekObj.toDate } : null
    );
    if (parsed.length === 0) {
      setAvailError('Không đọc được dòng nào. Ví dụ đúng: "T7 14:00-21:00" hoặc "2026-12-03 18:00-21:00".');
      return;
    }
    setAvailError(null);
    const existing = activeAvailTeam.availableSlots ?? [];
    upsertTeam({ ...activeAvailTeam, availableSlots: [...existing, ...parsed] });
    setRequireTeamAvailability(true);
    setAvailPaste('');
  };

  const openPostponeSuggest = (m: Match) => {
    const slots = suggestAvailableSlots({
      match: m,
      allMatches: tournament.matches,
      teams: tournament.teams,
      venues: tournament.venues,
      externalBlockedSlots: tournament.externalBlockedSlots,
      constraints,
      limit: 6,
    });
    setSuggestForMatch({ match: m, slots });
  };

  // Nhóm trận để hiển thị theo Ngày hoặc theo Sân
  const groupedSections = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of stageMatches) {
      const key =
        viewMode === 'date'
          ? m.date || 'Chưa xếp ngày'
          : m.venueId
          ? venueById.get(m.venueId)?.name || 'Sân khác'
          : 'Chưa xếp sân';
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(m);
    }
    return Array.from(map.entries());
  }, [stageMatches, viewMode, venueById]);

  const unscheduledCount = stageMatches.filter((m) => !m.date || !m.time || !m.venueId).length;

  return (
    <div className="space-y-5">
      {/* 1. Cấu hình xếp lịch tự động */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-base uppercase tracking-wider text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-fc-primary" />
              Xếp lịch thi đấu & Ràng buộc
            </h2>
            <p className="text-xs text-fc-muted-fg mt-0.5">
              Chỉ xếp lại các trận <strong>Chưa đấu</strong>; kết quả đã nhập được giữ nguyên.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowExternalPanel((v) => !v)}
            >
              {showExternalPanel ? 'Ẩn lịch sân / đội rảnh' : 'Lịch sân giải khác & Giờ rảnh đội'}
            </Button>
            {selectedStageId && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => rebuildStageMatches(selectedStageId)}
                icon={<RefreshCw className="w-3.5 h-3.5" />}
              >
                Tạo lại cặp đấu
              </Button>
            )}
            <Button
              size="sm"
              variant="primary"
              onClick={handleAutoSchedule}
              icon={<Sparkles className="w-3.5 h-3.5" />}
            >
              Xếp lịch tự động
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-fc-muted-fg">
              Giai đoạn
            </label>
            <select
              value={selectedStageId}
              onChange={(e) => setSelectedStageId(e.target.value)}
              className="h-10 px-2.5 bg-fc-muted border border-white/12 rounded text-xs text-white"
            >
              {tournament.stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <Input label="Từ ngày" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <Input label="Đến ngày" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <Input label="Giờ mở sân" type="time" value={windowStart} onChange={(e) => setWindowStart(e.target.value)} />
          <Input label="Giờ đóng sân" type="time" value={windowEnd} onChange={(e) => setWindowEnd(e.target.value)} />
          <Input
            label="Nghỉ giữa trận (p)"
            type="number"
            min={0}
            value={breakMin}
            onChange={(e) => setBreakMin(Math.max(0, Number(e.target.value) || 0))}
          />
          <Input
            label="Nghỉ tối thiểu (ngày)"
            type="number"
            min={0}
            value={minRestDays}
            onChange={(e) => setMinRestDays(Math.max(0, Number(e.target.value) || 0))}
          />
        </div>

        <div className="flex flex-wrap items-center gap-4 pt-1">
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-fc-muted-fg mr-1">Ngày trong tuần:</span>
            {WEEKDAYS.map((w) => {
              const on = allowedWeekdays.includes(w.v);
              return (
                <button
                  key={w.v}
                  type="button"
                  onClick={() =>
                    setAllowedWeekdays((prev) =>
                      prev.includes(w.v) ? prev.filter((x) => x !== w.v) : [...prev, w.v]
                    )
                  }
                  className={`px-2 py-1 rounded text-xs font-semibold cursor-pointer ${
                    on ? 'bg-fc-primary text-black' : 'bg-fc-muted text-fc-muted-fg'
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-fc-muted-fg">Tối đa/ngày:</span>
            <input
              type="number"
              min={1}
              value={maxPerDay}
              onChange={(e) => setMaxPerDay(Math.max(1, Number(e.target.value) || 1))}
              className="w-16 h-8 px-2 bg-fc-muted border border-white/12 rounded text-white text-center"
            />
          </div>
          <div className="flex-1 min-w-[220px] flex items-center gap-2 text-xs">
            <span className="text-fc-muted-fg whitespace-nowrap">Ngày loại trừ:</span>
            <input
              placeholder="2026-12-05, 2026-12-06"
              value={excludedText}
              onChange={(e) => setExcludedText(e.target.value)}
              className="flex-1 h-8 px-2.5 bg-fc-muted border border-white/12 rounded text-white"
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-fc-fg cursor-pointer">
            <input
              type="checkbox"
              checked={requireTeamAvailability}
              onChange={(e) => setRequireTeamAvailability(e.target.checked)}
            />
            Chỉ xếp đội đã có lịch rảnh (đội chưa có lịch → không xếp)
          </label>
        </div>

        {/* Panel lịch bận giải khác + khung giờ rảnh theo đội */}
        {showExternalPanel && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-3 border-t border-white/10">
            <div className="p-3.5 rounded bg-fc-muted/50 border border-white/10 space-y-2.5">
              <div className="text-xs font-heading uppercase text-fc-primary-light">
                Lịch sân đã bị giải khác chiếm ({tournament.externalBlockedSlots?.length ?? 0})
              </div>
              <div className="text-[11px] text-fc-muted-fg">
                Dán mỗi dòng: <code>2026-12-02 | 14:00-16:00 | Sân 1 | Giải Khoa KT</code>
              </div>
              <textarea
                rows={3}
                value={blockedPaste}
                onChange={(e) => setBlockedPaste(e.target.value)}
                placeholder="2026-12-02 | 14:00-16:00 | Sân 1 | Trận giao hữu"
                className="w-full p-2 bg-fc-bg border border-white/12 rounded text-xs font-mono text-white"
              />
              <Button size="sm" variant="secondary" onClick={handleAddBlockedSlots} icon={<Plus className="w-3.5 h-3.5" />}>
                Thêm lịch bận sân
              </Button>
              {(tournament.externalBlockedSlots?.length ?? 0) > 0 && (
                <div className="max-h-28 overflow-y-auto space-y-1 text-[11px]">
                  {tournament.externalBlockedSlots!.map((b) => (
                    <div key={b.id} className="flex items-center justify-between px-2 py-1 rounded bg-black/30">
                      <span>
                        {b.date} · {b.start}–{b.end} · {venueById.get(b.venueId)?.name} ({b.note})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateTournamentMeta({
                            externalBlockedSlots: tournament.externalBlockedSlots!.filter(
                              (x) => x.id !== b.id
                            ),
                          })
                        }
                        className="text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-3.5 rounded bg-fc-muted/50 border border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-heading uppercase text-fc-blue">
                  Khung giờ rảnh chung theo đội / tuần
                </span>
                <div className="flex items-center gap-1.5">
                  <select
                    value={activeAvailTeam?.id ?? ''}
                    onChange={(e) => setAvailTeamId(e.target.value)}
                    className="h-7 px-2 bg-fc-bg border border-white/15 rounded text-xs text-white"
                  >
                    {tournament.teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.availableSlots?.length ?? 0})
                      </option>
                    ))}
                  </select>
                  <select
                    value={availWeekIdx}
                    onChange={(e) => setAvailWeekIdx(e.target.value)}
                    className="h-7 px-2 bg-fc-bg border border-white/15 rounded text-xs text-white"
                  >
                    <option value="all">Mọi tuần</option>
                    {weeks.map((w) => (
                      <option key={w.idx} value={String(w.idx)}>
                        {w.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="text-[11px] text-fc-muted-fg">
                Dán mỗi dòng: <code>T7 14:00-21:00</code> (áp cho tuần đang chọn) hoặc <code>2026-12-03 18:00-21:00</code>.
              </div>
              <textarea
                rows={3}
                value={availPaste}
                onChange={(e) => setAvailPaste(e.target.value)}
                placeholder={'T7 14:00-21:00\nCN 08:00-18:00'}
                className="w-full p-2 bg-fc-bg border border-white/12 rounded text-xs font-mono text-white"
              />
              <div className="flex items-center gap-2">
                <Button size="sm" variant="blue" onClick={handleSaveTeamAvailability}>
                  Thêm khung giờ rảnh
                </Button>
                {activeAvailTeam?.availableSlots?.length ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => upsertTeam({ ...activeAvailTeam, availableSlots: [] })}
                  >
                    Xoá hết
                  </Button>
                ) : null}
              </div>
              {availError && <div className="text-[11px] text-amber-300">{availError}</div>}
              {(activeAvailTeam?.availableSlots?.length ?? 0) > 0 && (
                <div className="max-h-28 overflow-y-auto space-y-1 text-[11px]">
                  {activeAvailTeam!.availableSlots!.map((av, idx) => (
                    <div key={idx} className="flex items-center justify-between px-2 py-1 rounded bg-black/30">
                      <span>
                        {av.date
                          ? av.date
                          : `${WEEKDAYS.find((w) => w.v === av.weekday)?.label ?? 'Thứ'}${
                              av.fromDate ? ` (${av.fromDate}..${av.toDate})` : ' (mọi tuần)'
                            }`}{' '}
                        · {av.start}–{av.end}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          upsertTeam({
                            ...activeAvailTeam!,
                            availableSlots: activeAvailTeam!.availableSlots!.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {scheduleFeedback && (
          <div
            className={`p-3 rounded border text-xs space-y-1 ${
              scheduleFeedback.unscheduledCount === 0
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-200'
            }`}
          >
            <div>
              Đã xếp <strong>{scheduleFeedback.scheduledCount}</strong> trận.{' '}
              {scheduleFeedback.unscheduledCount > 0 &&
                `Chưa xếp được ${scheduleFeedback.unscheduledCount} trận.`}
            </div>
            {scheduleFeedback.reasons.map((r, i) => (
              <div key={i}>• {r}</div>
            ))}
            {scheduleFeedback.suggestions.map((s, i) => (
              <div key={i} className="text-fc-primary-light">
                → Gợi ý: {s}
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* 2. Thanh điều khiển xem & kéo-thả */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant={viewMode === 'date' ? 'primary' : 'secondary'}
            onClick={() => setViewMode('date')}
          >
            Xem theo ngày
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'venue' ? 'primary' : 'secondary'}
            onClick={() => setViewMode('venue')}
          >
            Xem theo sân
          </Button>
          <Badge variant={unscheduledCount > 0 ? 'warning' : 'success'}>
            {stageMatches.length - unscheduledCount}/{stageMatches.length} trận đã có lịch
          </Badge>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="text-fc-muted-fg">Lọc bảng:</span>
          <select
            value={filterGroup}
            onChange={(e) => setFilterGroup(e.target.value)}
            className="h-8 px-2.5 bg-fc-muted border border-white/12 rounded text-white"
          >
            <option value="all">Tất cả</option>
            {Array.from(new Set(tournament.matches.map((m) => m.groupId).filter(Boolean))).map(
              (gid) => (
                <option key={gid!} value={gid!}>
                  Bảng {gid}
                </option>
              )
            )}
          </select>
        </div>
      </div>

      {/* 3. Danh sách nhóm lịch (hỗ trợ kéo-thả giữa các ngày/sân) */}
      <div className="space-y-4">
        {groupedSections.map(([sectionTitle, list]) => (
          <Card
            key={sectionTitle}
            className="p-4 space-y-3"
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (!draggingMatchId) return;
              const dragged = tournament.matches.find((x) => x.id === draggingMatchId);
              setDraggingMatchId(null);
              if (!dragged) return;
              if (viewMode === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(sectionTitle)) {
                handleApplyMove(dragged, { date: sectionTitle });
              } else if (viewMode === 'venue') {
                const targetVenue = tournament.venues.find((v) => v.name === sectionTitle);
                if (targetVenue) handleApplyMove(dragged, { venueId: targetVenue.id });
              }
            }}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="font-heading text-sm uppercase tracking-wider text-fc-primary-light flex items-center gap-2">
                {viewMode === 'date' ? <Calendar className="w-4 h-4" /> : <MapPin className="w-4 h-4" />}
                {sectionTitle}
              </h3>
              <span className="text-xs text-fc-muted-fg">{list.length} trận (kéo-thả trận vào đây để đổi)</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {list.map((m) => {
                const home = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
                const away = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
                const conflicts = detectMatchConflicts({
                  match: m,
                  allMatches: tournament.matches,
                  teams: tournament.teams,
                  venues: tournament.venues,
                  externalBlockedSlots: tournament.externalBlockedSlots,
                  constraints,
                });

                return (
                  <div
                    key={m.id}
                    draggable
                    onDragStart={() => setDraggingMatchId(m.id)}
                    className={`p-3 rounded border space-y-2.5 bg-fc-muted/50 cursor-grab active:cursor-grabbing ${
                      conflicts.length > 0 ? 'border-amber-500/60' : 'border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="w-4 h-4 text-fc-muted-fg shrink-0" />
                        <Badge variant="neutral">{m.code}</Badge>
                        <span className="text-xs font-semibold text-white truncate">
                          {home?.name ?? 'TBD'} vs {away?.name ?? 'TBD'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => openPostponeSuggest(m)}
                        className="text-[11px] text-fc-primary-light hover:underline shrink-0 cursor-pointer"
                      >
                        Hoãn / Gợi ý giờ
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs">
                      <input
                        type="date"
                        value={m.date || ''}
                        onChange={(e) => handleApplyMove(m, { date: e.target.value || null })}
                        className="h-8 px-2 bg-fc-bg border border-white/10 rounded text-white"
                      />
                      <input
                        type="time"
                        value={m.time || ''}
                        onChange={(e) => handleApplyMove(m, { time: e.target.value || null })}
                        className="h-8 px-2 bg-fc-bg border border-white/10 rounded text-white"
                      />
                      <select
                        value={m.venueId || ''}
                        onChange={(e) => handleApplyMove(m, { venueId: e.target.value || null })}
                        className="h-8 px-2 bg-fc-bg border border-white/10 rounded text-white"
                      >
                        <option value="">-- Sân --</option>
                        {tournament.venues.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {conflicts.length > 0 && (
                      <div className="text-[11px] text-amber-300 flex items-start gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{conflicts.map((c) => c.message).join(' · ')}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>

      {/* Modal cảnh báo xung đột trước khi lưu */}
      {pendingMove && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <Card className="max-w-md w-full p-5 space-y-4 border-amber-500/50">
            <div className="flex items-center gap-2 text-amber-400 font-heading text-base uppercase">
              <AlertTriangle className="w-5 h-5" /> Phát hiện xung đột lịch đấu
            </div>
            <div className="space-y-1.5 text-xs text-fc-fg">
              {pendingMove.conflicts.map((c, i) => (
                <div key={i} className="p-2 rounded bg-amber-500/10 border border-amber-500/20">
                  • {c.message}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button size="sm" variant="secondary" onClick={() => setPendingMove(null)}>
                Huỷ thay đổi
              </Button>
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  updateMatchSchedule(pendingMove.match.id, {
                    date: pendingMove.match.date,
                    time: pendingMove.match.time,
                    venueId: pendingMove.match.venueId,
                  });
                  setPendingMove(null);
                }}
              >
                Vẫn lưu lịch này
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* Modal gợi ý khung giờ trống khi hoãn trận */}
      {suggestForMatch && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <Card className="max-w-lg w-full p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="font-heading text-base text-white uppercase flex items-center gap-2">
                <Clock className="w-4 h-4 text-fc-primary" />
                Gợi ý khung trống cho trận {suggestForMatch.match.code}
              </div>
              <Button size="sm" variant="ghost" onClick={() => setSuggestForMatch(null)}>
                Đóng
              </Button>
            </div>
            {suggestForMatch.slots.length === 0 ? (
              <div className="text-xs text-amber-300">
                Không còn khung trống hợp lệ trong khoảng ngày hiện tại. Hãy nới rộng ngày thi đấu hoặc giảm ngày nghỉ tối thiểu.
              </div>
            ) : (
              <div className="space-y-2">
                {suggestForMatch.slots.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      updateMatchSchedule(suggestForMatch.match.id, {
                        date: s.date,
                        time: s.time,
                        venueId: s.venueId,
                        status: 'scheduled',
                      });
                      setSuggestForMatch(null);
                    }}
                    className="w-full p-3 rounded bg-fc-muted hover:bg-fc-elevated border border-white/10 hover:border-fc-primary text-left flex items-center justify-between text-xs cursor-pointer"
                  >
                    <span className="font-semibold text-white">
                      {s.date} · {s.time}
                    </span>
                    <span className="text-fc-muted-fg">{venueById.get(s.venueId)?.name}</span>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
