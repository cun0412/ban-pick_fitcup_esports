import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  History,
  Plus,
  RotateCcw,
  Trash2,
  Undo2,
} from 'lucide-react';
import { Badge, Button, Card } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import {
  calculatePlayerSuspensions,
  formatTeamSource,
  makeId,
  resetMatchResult,
  validateKnockoutResult,
} from '../../lib/football';
import type { Match, MatchEvent, MatchEventType, MatchStatus } from '../../lib/football/types';

const STATUS_LABEL: Record<MatchStatus, string> = {
  scheduled: 'Chưa đấu',
  live: 'Đang đấu',
  finished: 'Kết thúc',
  postponed: 'Hoãn',
  forfeit: 'Xử thua',
};

const EVENT_LABEL: Record<MatchEventType, string> = {
  goal: 'Bàn thắng',
  penaltyGoal: 'Phạt đền (P)',
  ownGoal: 'Phản lưới (OG)',
  yellow: 'Thẻ vàng',
  red: 'Thẻ đỏ',
  sub: 'Thay người',
};

export default function ResultsTab() {
  const { tournament, history, saveMatchResult, undoLastResult } = useFootballLeagueStore();

  const [filterStage, setFilterStage] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [quickMode, setQuickMode] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);

  const [draft, setDraft] = useState<Match | null>(null);
  const [evType, setEvType] = useState<MatchEventType>('goal');
  const [evTeamId, setEvTeamId] = useState<string>('');
  const [evPlayerId, setEvPlayerId] = useState<string>('');
  const [evMinute, setEvMinute] = useState<string>('15');

  const stageTypesById = useMemo(() => {
    const map = new Map<string, string>();
    tournament?.stages.forEach((s) => map.set(s.id, s.type));
    return map;
  }, [tournament]);

  const filteredMatches = useMemo(() => {
    if (!tournament) return [];
    return tournament.matches
      .filter((m) => (filterStage === 'all' ? true : m.stageId === filterStage))
      .filter((m) => (filterStatus === 'all' ? true : m.status === filterStatus))
      .sort((a, b) => a.round - b.round || a.code.localeCompare(b.code));
  }, [tournament, filterStage, filterStatus]);

  const activeMatch = useMemo(() => {
    if (!tournament) return null;
    return (
      tournament.matches.find((m) => m.id === selectedMatchId) ??
      filteredMatches[0] ??
      null
    );
  }, [tournament, selectedMatchId, filteredMatches]);

  useEffect(() => {
    if (activeMatch) {
      setDraft({ ...activeMatch, events: [...activeMatch.events] });
      setEvTeamId(activeMatch.homeTeamId || activeMatch.awayTeamId || '');
      setEvPlayerId('');
    } else {
      setDraft(null);
    }
  }, [activeMatch?.id, activeMatch?.score.home, activeMatch?.score.away, activeMatch?.status]);

  const suspensions = useMemo(() => {
    if (!tournament) return new Map();
    return calculatePlayerSuspensions({
      players: tournament.players,
      matches: tournament.matches.filter((m) => m.id !== activeMatch?.id),
      stageTypesById,
      rules: tournament.rules,
    });
  }, [tournament, activeMatch?.id, stageTypesById]);

  if (!tournament) return null;

  const teamById = new Map(tournament.teams.map((t) => [t.id, t]));
  const playerById = new Map(tournament.players.map((p) => [p.id, p]));
  const canUndo = history.some((h) => !h.undone && h.matchId && h.before);

  const handleSave = (statusOverride?: MatchStatus) => {
    if (!draft) return;
    const next: Match = {
      ...draft,
      status: statusOverride ?? draft.status,
    };
    const isKo = stageTypesById.get(next.stageId) === 'knockout';
    if (isKo && next.status === 'finished') {
      const koErr = validateKnockoutResult(next, tournament.rules);
      if (koErr) {
        setNotice({ type: 'warn', text: koErr });
        return;
      }
    }

    setDraft(next);
    const res = saveMatchResult(next.id, next);
    if (res.affectedCompletedMatches.length > 0) {
      setNotice({
        type: 'warn',
        text: `Đã lưu ${next.code}. Lưu ý: ${res.affectedCompletedMatches.map((m) => m.code).join(', ')} phía sau đã có kết quả và đã được cập nhật đội mới.`,
      });
    } else {
      setNotice({ type: 'ok', text: `Đã lưu kết quả trận ${next.code} & cập nhật bảng/nhánh.` });
    }
  };

  const handleResetMatch = () => {
    if (!draft) return;
    const reset = resetMatchResult(draft);
    setDraft(reset);
    saveMatchResult(reset.id, reset, 'BTC (Huỷ kết quả)');
    setNotice({ type: 'ok', text: `Đã đưa trận ${reset.code} về trạng thái Chưa đấu.` });
  };

  const handleAddEvent = () => {
    if (!draft || !evTeamId) return;
    const ev: MatchEvent = {
      id: makeId('ev_'),
      type: evType,
      teamId: evTeamId,
      playerId: evPlayerId || null,
      minute: evMinute ? Number(evMinute) : null,
    };
    const nextEvents = [...draft.events, ev];
    let nextScore = { ...draft.score };
    if (evType === 'goal' || evType === 'penaltyGoal' || evType === 'ownGoal') {
      if (evTeamId === draft.homeTeamId) {
        nextScore.home = (nextScore.home ?? 0) + 1;
      } else if (evTeamId === draft.awayTeamId) {
        nextScore.away = (nextScore.away ?? 0) + 1;
      }
    }
    setDraft({ ...draft, events: nextEvents, score: nextScore });
  };

  const homePlayers = draft?.homeTeamId
    ? tournament.players.filter((p) => p.teamId === draft.homeTeamId)
    : [];
  const awayPlayers = draft?.awayTeamId
    ? tournament.players.filter((p) => p.teamId === draft.awayTeamId)
    : [];
  const evTeamPlayers =
    evTeamId === draft?.homeTeamId ? homePlayers : evTeamId === draft?.awayTeamId ? awayPlayers : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filterStage}
            onChange={(e) => setFilterStage(e.target.value)}
            className="h-9 px-2.5 bg-fc-muted border border-white/15 rounded text-xs text-white"
          >
            <option value="all">Tất cả giai đoạn</option>
            {tournament.stages.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="h-9 px-2.5 bg-fc-muted border border-white/15 rounded text-xs text-white"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="scheduled">Chưa đấu</option>
            <option value="live">Đang đấu</option>
            <option value="finished">Kết thúc</option>
            <option value="postponed">Hoãn</option>
            <option value="forfeit">Xử thua</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            disabled={!canUndo}
            onClick={undoLastResult}
            icon={<Undo2 className="w-3.5 h-3.5" />}
          >
            Undo kết quả gần nhất
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setShowHistory((v) => !v)}
            icon={<History className="w-3.5 h-3.5" />}
          >
            Lịch sử ({history.length})
          </Button>
        </div>
      </div>

      {showHistory && (
        <Card className="p-4 space-y-2 max-h-52 overflow-y-auto">
          <div className="text-xs font-heading uppercase text-fc-muted-fg">
            Lịch sử thay đổi kết quả
          </div>
          {history.length === 0 ? (
            <div className="text-xs text-fc-muted-fg">Chưa có thay đổi nào.</div>
          ) : (
            history.slice(0, 20).map((h) => (
              <div
                key={h.id}
                className={`text-xs px-3 py-1.5 rounded bg-fc-muted/50 flex items-center justify-between gap-2 ${
                  h.undone ? 'opacity-45 line-through' : ''
                }`}
              >
                <span>
                  <strong className="text-fc-primary">{h.action}</strong> ({h.actor}) —{' '}
                  {h.before?.score.home ?? '-'}:{h.before?.score.away ?? '-'} →{' '}
                  {h.after?.score.home ?? '-'}:{h.after?.score.away ?? '-'}
                </span>
                <span className="text-fc-muted-fg">{new Date(h.at).toLocaleString('vi-VN')}</span>
              </div>
            ))
          )}
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Danh sách trận */}
        <Card className="lg:col-span-5 p-3 space-y-1.5 max-h-[640px] overflow-y-auto">
          {filteredMatches.map((m) => {
            const h = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
            const a = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
            const selected = activeMatch?.id === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMatchId(m.id)}
                className={`w-full text-left p-2.5 rounded border transition flex items-center justify-between gap-2 cursor-pointer ${
                  selected
                    ? 'bg-fc-primary/15 border-fc-primary'
                    : 'bg-fc-muted/40 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px] text-fc-muted-fg">
                    <span className="font-heading font-bold text-fc-primary-light">{m.code}</span>
                    {m.date && <span>· {m.date} {m.time}</span>}
                  </div>
                  <div className="text-xs font-semibold text-white truncate mt-0.5">
                    {h?.name ?? formatTeamSource(m.homeSource, tournament.matches)} vs{' '}
                    {a?.name ?? formatTeamSource(m.awaySource, tournament.matches)}
                  </div>
                </div>
                <div className="text-right shrink-0 space-y-0.5">
                  <div className="font-heading text-sm text-white tabular-nums">
                    {m.score.home ?? '-'} : {m.score.away ?? '-'}
                  </div>
                  <Badge
                    variant={
                      m.status === 'finished'
                        ? 'success'
                        : m.status === 'live'
                        ? 'red'
                        : m.status === 'forfeit'
                        ? 'warning'
                        : 'neutral'
                    }
                  >
                    {STATUS_LABEL[m.status]}
                  </Badge>
                </div>
              </button>
            );
          })}
        </Card>

        {/* Form nhập kết quả */}
        <div className="lg:col-span-7">
          {draft ? (
            <Card className="p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <div className="text-xs text-fc-primary font-heading uppercase">
                    Trận {draft.code} {draft.groupId ? `· Bảng ${draft.groupId}` : ''}
                  </div>
                  <h3 className="font-heading text-lg text-white">
                    {teamById.get(draft.homeTeamId || '')?.name ??
                      formatTeamSource(draft.homeSource, tournament.matches)}{' '}
                    vs{' '}
                    {teamById.get(draft.awayTeamId || '')?.name ??
                      formatTeamSource(draft.awaySource, tournament.matches)}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-fc-muted-fg inline-flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={quickMode}
                      onChange={(e) => setQuickMode(e.target.checked)}
                    />
                    Chỉ nhập tỉ số nhanh
                  </label>
                  <Link to={`/football?matchId=${draft.id}&tournamentId=${tournament.id}`}>
                    <Button size="sm" variant="secondary" icon={<FileText className="w-3.5 h-3.5" />}>
                      Lập biên bản
                    </Button>
                  </Link>
                </div>
              </div>

              {notice && (
                <div
                  className={`p-2.5 rounded border text-xs flex items-center gap-2 ${
                    notice.type === 'ok'
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                      : 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                  }`}
                >
                  {notice.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0" />
                  )}
                  <span>{notice.text}</span>
                </div>
              )}

              {/* Tỉ số & Trạng thái */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center bg-fc-muted/50 p-4 rounded border border-white/10">
                <div className="text-center space-y-1">
                  <div className="text-xs font-semibold text-fc-blue truncate">
                    {teamById.get(draft.homeTeamId || '')?.name ?? 'Đội nhà'}
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={draft.score.home ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        score: {
                          ...draft.score,
                          home: e.target.value === '' ? null : Number(e.target.value),
                        },
                      })
                    }
                    className="w-20 h-12 text-center font-heading text-2xl bg-fc-bg border border-white/20 rounded text-white"
                  />
                </div>

                <div className="text-center space-y-2">
                  <select
                    value={draft.status}
                    onChange={(e) => setDraft({ ...draft, status: e.target.value as MatchStatus })}
                    className="h-9 px-2.5 bg-fc-bg border border-white/15 rounded text-xs text-white"
                  >
                    <option value="scheduled">Chưa đấu</option>
                    <option value="live">Đang đấu</option>
                    <option value="finished">Kết thúc</option>
                    <option value="postponed">Hoãn</option>
                    <option value="forfeit">Xử thua / Bỏ cuộc</option>
                  </select>
                  {draft.status === 'forfeit' && (
                    <select
                      value={draft.forfeitWinner || ''}
                      onChange={(e) =>
                        setDraft({ ...draft, forfeitWinner: (e.target.value || null) as any })
                      }
                      className="w-full h-8 px-2 bg-fc-bg border border-amber-500/40 rounded text-xs text-amber-200"
                    >
                      <option value="">-- Chọn đội thắng xử thua --</option>
                      <option value="home">Đội nhà thắng ({tournament.rules.forfeitScore.winner}-{tournament.rules.forfeitScore.loser})</option>
                      <option value="away">Đội khách thắng ({tournament.rules.forfeitScore.loser}-{tournament.rules.forfeitScore.winner})</option>
                    </select>
                  )}
                </div>

                <div className="text-center space-y-1">
                  <div className="text-xs font-semibold text-fc-red truncate">
                    {teamById.get(draft.awayTeamId || '')?.name ?? 'Đội khách'}
                  </div>
                  <input
                    type="number"
                    min={0}
                    value={draft.score.away ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        score: {
                          ...draft.score,
                          away: e.target.value === '' ? null : Number(e.target.value),
                        },
                      })
                    }
                    className="w-20 h-12 text-center font-heading text-2xl bg-fc-bg border border-white/20 rounded text-white"
                  />
                </div>
              </div>

              {/* Hiệp phụ & Luân lưu cho loại trực tiếp */}
              {stageTypesById.get(draft.stageId) === 'knockout' && (
                <div className="grid grid-cols-2 gap-3 text-xs bg-fc-muted/30 p-3 rounded border border-white/10">
                  <div className="space-y-1">
                    <div className="text-fc-muted-fg uppercase text-[11px]">Hiệp phụ (nếu có)</div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        placeholder="Nhà"
                        value={draft.extraTime?.home ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            extraTime: {
                              home: e.target.value === '' ? null : Number(e.target.value),
                              away: draft.extraTime?.away ?? null,
                            },
                          })
                        }
                        className="w-16 h-8 px-2 bg-fc-bg border border-white/15 rounded text-center text-white"
                      />
                      <span>-</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="Khách"
                        value={draft.extraTime?.away ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            extraTime: {
                              home: draft.extraTime?.home ?? null,
                              away: e.target.value === '' ? null : Number(e.target.value),
                            },
                          })
                        }
                        className="w-16 h-8 px-2 bg-fc-bg border border-white/15 rounded text-center text-white"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="text-fc-muted-fg uppercase text-[11px]">Luân lưu (nếu hoà)</div>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        placeholder="Nhà"
                        value={draft.penalties?.home ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            penalties: {
                              home: e.target.value === '' ? null : Number(e.target.value),
                              away: draft.penalties?.away ?? null,
                            },
                          })
                        }
                        className="w-16 h-8 px-2 bg-fc-bg border border-white/15 rounded text-center text-white"
                      />
                      <span>-</span>
                      <input
                        type="number"
                        min={0}
                        placeholder="Khách"
                        value={draft.penalties?.away ?? ''}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            penalties: {
                              home: draft.penalties?.home ?? null,
                              away: e.target.value === '' ? null : Number(e.target.value),
                            },
                          })
                        }
                        className="w-16 h-8 px-2 bg-fc-bg border border-white/15 rounded text-center text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Chi tiết sự kiện & MVP */}
              {!quickMode && (
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="text-xs font-heading uppercase text-white">
                    Sự kiện trận đấu (Bàn thắng / Thẻ phạt)
                  </div>
                  <div className="grid grid-cols-12 gap-2 text-xs">
                    <select
                      value={evType}
                      onChange={(e) => setEvType(e.target.value as MatchEventType)}
                      className="col-span-3 h-9 px-2 bg-fc-muted border border-white/15 rounded text-white"
                    >
                      {Object.entries(EVENT_LABEL).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <select
                      value={evTeamId}
                      onChange={(e) => {
                        setEvTeamId(e.target.value);
                        setEvPlayerId('');
                      }}
                      className="col-span-3 h-9 px-2 bg-fc-muted border border-white/15 rounded text-white"
                    >
                      {draft.homeTeamId && (
                        <option value={draft.homeTeamId}>
                          {teamById.get(draft.homeTeamId)?.shortName ?? 'Nhà'}
                        </option>
                      )}
                      {draft.awayTeamId && (
                        <option value={draft.awayTeamId}>
                          {teamById.get(draft.awayTeamId)?.shortName ?? 'Khách'}
                        </option>
                      )}
                    </select>
                    <select
                      value={evPlayerId}
                      onChange={(e) => setEvPlayerId(e.target.value)}
                      className="col-span-3 h-9 px-2 bg-fc-muted border border-white/15 rounded text-white"
                    >
                      <option value="">-- Cầu thủ --</option>
                      {evTeamPlayers.map((p) => {
                        const s = suspensions.get(p.id);
                        return (
                          <option key={p.id} value={p.id}>
                            #{p.shirtNumber} {p.fullName}
                            {s?.isSuspended ? ' (TREO GIÒ)' : ''}
                          </option>
                        );
                      })}
                    </select>
                    <input
                      type="number"
                      min={1}
                      placeholder="Phút"
                      value={evMinute}
                      onChange={(e) => setEvMinute(e.target.value)}
                      className="col-span-1 h-9 px-1 bg-fc-muted border border-white/15 rounded text-center text-white"
                    />
                    <Button size="sm" className="col-span-2 h-9 px-2" onClick={handleAddEvent}>
                      <Plus className="w-4 h-4" />
                    </Button>
                  </div>

                  {evPlayerId && suspensions.get(evPlayerId)?.isSuspended && (
                    <div className="text-xs text-amber-300 flex items-center gap-1.5">
                      <AlertTriangle className="w-4 h-4" />
                      Cảnh báo: Cầu thủ này đang bị treo giò ({suspensions.get(evPlayerId)?.reason}).
                    </div>
                  )}

                  {draft.events.length > 0 && (
                    <div className="space-y-1 max-h-40 overflow-y-auto">
                      {draft.events.map((ev) => {
                        const pl = ev.playerId ? playerById.get(ev.playerId) : null;
                        return (
                          <div
                            key={ev.id}
                            className="flex items-center justify-between px-2.5 py-1.5 rounded bg-fc-muted/40 text-xs"
                          >
                            <span>
                              <strong className="text-fc-primary mr-1.5">
                                {ev.minute ? `${ev.minute}'` : ''}
                              </strong>
                              {EVENT_LABEL[ev.type]} · {teamById.get(ev.teamId)?.shortName}{' '}
                              {pl ? `— #${pl.shirtNumber} ${pl.fullName}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft({
                                  ...draft,
                                  events: draft.events.filter((x) => x.id !== ev.id),
                                })
                              }
                              className="text-red-400 hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="space-y-1">
                      <label className="text-fc-muted-fg">Cầu thủ xuất sắc nhất (MVP)</label>
                      <select
                        value={draft.mvpPlayerId || ''}
                        onChange={(e) => setDraft({ ...draft, mvpPlayerId: e.target.value || null })}
                        className="w-full h-9 px-2 bg-fc-muted border border-white/15 rounded text-white"
                      >
                        <option value="">-- Chọn MVP --</option>
                        {[...homePlayers, ...awayPlayers].map((p) => (
                          <option key={p.id} value={p.id}>
                            #{p.shirtNumber} {p.fullName} ({teamById.get(p.teamId)?.shortName})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-fc-muted-fg">Trọng tài chính</label>
                      <input
                        value={draft.referees.main}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            referees: { ...draft.referees, main: e.target.value },
                          })
                        }
                        className="w-full h-9 px-2.5 bg-fc-muted border border-white/15 rounded text-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={handleResetMatch}
                  icon={<RotateCcw className="w-3.5 h-3.5" />}
                >
                  Huỷ kết quả
                </Button>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleSave()}
                  >
                    Lưu trạng thái hiện tại
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() =>
                      handleSave(draft.status === 'forfeit' ? 'forfeit' : 'finished')
                    }
                  >
                    Lưu & Hoàn tất trận
                  </Button>
                </div>
              </div>
            </Card>
          ) : (
            <Card className="p-8 text-center text-xs text-fc-muted-fg">
              Chưa có trận đấu nào. Hãy bốc thăm chia bảng hoặc tạo cặp đấu trước.
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
