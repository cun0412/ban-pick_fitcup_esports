import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { BackButton } from '../../components/ui';
import CaptainFaceCapture from '../../components/football/CaptainFaceCapture';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import { syncResultToSheetMatches } from '../../lib/publicHub';
import {
  deleteFootballReport,
  fetchFootballReports,
  saveFootballReport,
} from '../../lib/api';
import {
  createEmptyFootballPlayer,
  createInitialFootballReport,
  downloadFootballReportDoc,
  downloadFootballReportPdf,
  type FootballPlayerRow,
  type FootballReportData,
} from '../../utils/footballReport';

/**
 * Trang Biên bản trận đấu Bóng đá FIT CUP S3 (tách biệt hoàn toàn với phần Esports)
 * Hỗ trợ nhập đầy đủ biểu mẫu, chụp ảnh xác nhận Face ID 2 đội trưởng, lưu DB & xuất Word/PDF
 */
export default function FootballReportPage() {
  const { reportId: routeReportId } = useParams<{ reportId?: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const linkedMatchId = searchParams.get('matchId');
  const linkedTournamentId = searchParams.get('tournamentId');
  const paramTeam1 = searchParams.get('team1') || '';
  const paramTeam2 = searchParams.get('team2') || '';
  const paramCode = searchParams.get('code') || '';
  const paramGroup = searchParams.get('group') || '';
  const leagueStore = useFootballLeagueStore();

  const [tab, setTab] = useState<'form' | 'saved'>('form');
  const [activeTeamTab, setActiveTeamTab] = useState<'A' | 'B'>('A');
  const [form, setForm] = useState<FootballReportData>(createInitialFootballReport);
  const [savedReports, setSavedReports] = useState<FootballReportData[]>([]);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const handleExportPdf = async (report: FootballReportData, tag: string) => {
    setExportingPdfId(tag);
    try {
      await downloadFootballReportPdf(report);
    } finally {
      setExportingPdfId(null);
    }
  };

  const loadSaved = async (): Promise<FootballReportData[]> => {
    setLoadingSaved(true);
    const res = await fetchFootballReports<FootballReportData>();
    setSavedReports(res.data);
    setLoadingSaved(false);
    return res.data;
  };

  useEffect(() => {
    loadSaved();
  }, []);

  // Nạp sẵn thông tin trận từ /football/manage nếu mở kèm ?matchId=...
  const [selectedMatchId, setSelectedMatchId] = useState<string>(linkedMatchId || '');

  useEffect(() => {
    leagueStore.hydrate(linkedTournamentId || undefined);
  }, [linkedTournamentId]);

  const mapTeamPlayers = (teamId?: string | null) => {
    const t = leagueStore.tournament;
    const list =
      t && teamId
        ? t.players.filter((p) => p.teamId === teamId).sort((a, b) => a.shirtNumber - b.shirtNumber)
        : [];
    const rows = Array.from({ length: 14 }, createEmptyFootballPlayer);
    list.slice(0, 14).forEach((p, idx) => {
      rows[idx] = {
        ...rows[idx],
        shirtNumber: String(p.shirtNumber),
        fullName: p.fullName,
        started: idx < 7,
      };
    });
    return rows;
  };

  const findTeamCaptainName = (teamId?: string | null): string => {
    const t = leagueStore.tournament;
    if (!t || !teamId) return '';
    const cap = t.players.find(
      (p) => p.teamId === teamId && (p.isCaptain || /đội trưởng|captain/i.test(p.position || ''))
    );
    return cap?.fullName || '';
  };

  const applyMatchToForm = (matchId: string) => {
    setSelectedMatchId(matchId);
    const t = leagueStore.tournament;
    if (!t || !matchId) return;
    const m = t.matches.find((x) => x.id === matchId);
    if (!m) return;
    const home = t.teams.find((x) => x.id === m.homeTeamId);
    const away = t.teams.find((x) => x.id === m.awayTeamId);
    const venue = t.venues.find((v) => v.id === m.venueId);
    setForm((prev) => ({
      ...prev,
      matchCode: m.code,
      groupName: m.groupId ? `Bảng ${m.groupId}` : '',
      fieldNumber: venue?.name || '',
      dateTime: m.date ? `${m.date} ${m.time || ''}`.trim() : prev.dateTime,
      teamAName: home?.name || '',
      teamBName: away?.name || '',
      scoreA_Total: m.score.home !== null ? String(m.score.home) : '',
      scoreB_Total: m.score.away !== null ? String(m.score.away) : '',
      playersA: mapTeamPlayers(m.homeTeamId),
      playersB: mapTeamPlayers(m.awayTeamId),
      captainAName: findTeamCaptainName(m.homeTeamId),
      captainBName: findTeamCaptainName(m.awayTeamId),
      refereeName: m.referees.main || prev.refereeName,
    }));
  };

  const applyTeamToSide = (side: 'A' | 'B', teamId: string) => {
    const t = leagueStore.tournament;
    if (!t || !teamId) return;
    const tm = t.teams.find((x) => x.id === teamId);
    if (!tm) return;
    setForm((prev) => ({
      ...prev,
      ...(side === 'A'
        ? {
            teamAName: tm.name,
            playersA: mapTeamPlayers(tm.id),
            captainAName: findTeamCaptainName(tm.id),
          }
        : {
            teamBName: tm.name,
            playersB: mapTeamPlayers(tm.id),
            captainBName: findTeamCaptainName(tm.id),
          }),
    }));
  };

  useEffect(() => {
    const t = leagueStore.tournament;
    if (!t) return;
    if (linkedMatchId) {
      applyMatchToForm(linkedMatchId);
      return;
    }
    if (!paramTeam1 && !paramTeam2 && !paramCode) return;

    const norm = (s: string) => s.trim().toLowerCase();
    const findTeam = (q: string) => {
      const k = norm(q);
      if (!k) return undefined;
      return t.teams.find((tm) => norm(tm.name) === k || norm(tm.shortName) === k);
    };

    const byCode = paramCode
      ? t.matches.find((m) => norm(m.code) === norm(paramCode))
      : undefined;
    const t1 = findTeam(paramTeam1);
    const t2 = findTeam(paramTeam2);
    const byPair =
      !byCode && t1 && t2
        ? t.matches.find(
            (m) =>
              (m.homeTeamId === t1.id && m.awayTeamId === t2.id) ||
              (m.homeTeamId === t2.id && m.awayTeamId === t1.id)
          )
        : undefined;

    const matched = byCode || byPair;
    if (matched) {
      applyMatchToForm(matched.id);
      return;
    }

    setForm((prev) => ({
      ...prev,
      matchCode: paramCode || prev.matchCode,
      groupName: paramGroup || prev.groupName,
      teamAName: t1?.name || paramTeam1 || prev.teamAName,
      teamBName: t2?.name || paramTeam2 || prev.teamBName,
      playersA: t1 ? mapTeamPlayers(t1.id) : prev.playersA,
      playersB: t2 ? mapTeamPlayers(t2.id) : prev.playersB,
      captainAName: (t1 && findTeamCaptainName(t1.id)) || prev.captainAName,
      captainBName: (t2 && findTeamCaptainName(t2.id)) || prev.captainBName,
    }));
  }, [linkedMatchId, paramTeam1, paramTeam2, paramCode, paramGroup, leagueStore.tournament?.id]);

  const findTeamByNameOrShort = (q?: string) => {
    const t = leagueStore.tournament;
    const k = (q || '').trim().toLowerCase();
    if (!t || !k) return undefined;
    return t.teams.find((tm) => tm.name.trim().toLowerCase() === k || tm.shortName.trim().toLowerCase() === k);
  };

  const openSavedReport = (
    rep: FootballReportData,
    displayIndex?: number,
    pushUrl = true
  ) => {
    const t = leagueStore.tournament;
    const matchedTeamA = findTeamByNameOrShort(rep.teamAName);
    const matchedTeamB = findTeamByNameOrShort(rep.teamBName);
    const codeKey = (rep.matchCode || '').trim().toLowerCase();
    const matchedMatch =
      t?.matches.find((m) => codeKey && m.code.trim().toLowerCase() === codeKey) ||
      (matchedTeamA && matchedTeamB
        ? t?.matches.find(
            (m) =>
              (m.homeTeamId === matchedTeamA.id && m.awayTeamId === matchedTeamB.id) ||
              (m.homeTeamId === matchedTeamB.id && m.awayTeamId === matchedTeamA.id)
          )
        : undefined);

    setSelectedMatchId(matchedMatch?.id || '');
    const hasPlayersA = rep.playersA?.some((p) => p.fullName.trim());
    const hasPlayersB = rep.playersB?.some((p) => p.fullName.trim());

    setForm({
      ...rep,
      playersA: hasPlayersA ? rep.playersA : matchedTeamA ? mapTeamPlayers(matchedTeamA.id) : rep.playersA,
      playersB: hasPlayersB ? rep.playersB : matchedTeamB ? mapTeamPlayers(matchedTeamB.id) : rep.playersB,
      captainAName: rep.captainAName?.trim()
        ? rep.captainAName
        : findTeamCaptainName(matchedTeamA?.id) || '',
      captainBName: rep.captainBName?.trim()
        ? rep.captainBName
        : findTeamCaptainName(matchedTeamB?.id) || '',
    });
    setTab('form');
    if (pushUrl) {
      const urlId =
        displayIndex !== undefined ? String(displayIndex + 1) : rep.id || '';
      if (urlId) navigate(`/football/${encodeURIComponent(urlId)}`);
    }
  };

  // Khi mở trực tiếp /football/1, /football/2, ... thì tự nạp đúng biên bản đã lưu
  const appliedRouteRef = useRef<string | null>(null);
  useEffect(() => {
    if (!routeReportId) {
      appliedRouteRef.current = null;
      return;
    }
    if (savedReports.length === 0) return;
    const key = `${routeReportId}|${leagueStore.tournament?.id || ''}`;
    if (appliedRouteRef.current === key) return;
    const byId = savedReports.find((r) => String(r.id) === routeReportId);
    const byNum = /^\d+$/.test(routeReportId)
      ? savedReports[Number(routeReportId) - 1]
      : undefined;
    const target = byId || byNum;
    if (target) {
      appliedRouteRef.current = key;
      openSavedReport(target, undefined, false);
    }
  }, [routeReportId, savedReports, leagueStore.tournament?.id]);

  const applyReportToLeagueMatch = async () => {
    const targetId = linkedMatchId || selectedMatchId;
    if (!targetId || !leagueStore.tournament) return;
    const m = leagueStore.tournament.matches.find((x) => x.id === targetId);
    if (!m) return;
    if (!window.confirm(`Áp dụng tỉ số biên bản (${form.scoreA_Total || 0} - ${form.scoreB_Total || 0}) vào trận ${m.code}?`)) {
      return;
    }
    const sh = Number(form.scoreA_Total || 0);
    const sa = Number(form.scoreB_Total || 0);
    const finalHome = Number.isFinite(sh) ? sh : 0;
    const finalAway = Number.isFinite(sa) ? sa : 0;
    const penH = form.penaltyScoreA !== '' ? Number(form.penaltyScoreA) : null;
    const penA = form.penaltyScoreB !== '' ? Number(form.penaltyScoreB) : null;
    const foulsH =
      (Number(form.foulsA_H1 || 0) || 0) + (Number(form.foulsA_H2 || 0) || 0);
    const foulsA =
      (Number(form.foulsB_H1 || 0) || 0) + (Number(form.foulsB_H2 || 0) || 0);
    const cardEvents: typeof m.events = [];
    const pushCards = (teamId: string | null, players: typeof form.playersA) => {
      if (!teamId) return;
      players.forEach((p, idx) => {
        if (p.yellow1) {
          cardEvents.push({ id: `rep-y1-${teamId}-${idx}`, type: 'yellow', teamId });
        }
        if (p.yellow2) {
          cardEvents.push({ id: `rep-y2-${teamId}-${idx}`, type: 'yellow', teamId });
        }
        if (p.redCard) {
          cardEvents.push({ id: `rep-r-${teamId}-${idx}`, type: 'red', teamId });
        }
      });
    };
    pushCards(m.homeTeamId, form.playersA);
    pushCards(m.awayTeamId, form.playersB);
    const nonCardEvents = m.events.filter((ev) => ev.type !== 'yellow' && ev.type !== 'red');
    const nextEvents =
      cardEvents.length > 0 ? [...nonCardEvents, ...cardEvents] : m.events;

    leagueStore.saveMatchResult(
      m.id,
      {
        ...m,
        status: 'finished',
        score: { home: finalHome, away: finalAway },
        penalties:
          penH !== null && penA !== null ? { home: penH, away: penA } : m.penalties ?? null,
        fouls: { home: foulsH, away: foulsA },
        events: nextEvents,
        referees: { ...m.referees, main: form.refereeName || m.referees.main },
        reportId: form.id || m.reportId || null,
      },
      'Biên bản trận'
    );
    const home = leagueStore.tournament.teams.find((x) => x.id === m.homeTeamId);
    const away = leagueStore.tournament.teams.find((x) => x.id === m.awayTeamId);
    await syncResultToSheetMatches({
      discipline: 'football',
      team1: home?.name || form.teamAName,
      team2: away?.name || form.teamBName,
      score1: finalHome,
      score2: finalAway,
      linkedCode: m.code,
      groupName: m.groupId ? `Bảng ${m.groupId}` : undefined,
      status: 'Kết thúc',
    });
    setSaveNotice('✓ Đã áp dụng kết quả vào trận đấu & cập nhật lên Web!');
    setTimeout(() => setSaveNotice(null), 3500);
  };

  const update = <K extends keyof FootballReportData>(
    key: K,
    val: FootballReportData[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const updatePlayer = (
    side: 'A' | 'B',
    idx: number,
    patch: Partial<FootballPlayerRow>
  ) => {
    const key = side === 'A' ? 'playersA' : 'playersB';
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    }));
  };

  const updatePlayerGoal = (
    side: 'A' | 'B',
    idx: number,
    goalIdx: number,
    val: string
  ) => {
    const key = side === 'A' ? 'playersA' : 'playersB';
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].map((row, i) => {
        if (i !== idx) return row;
        const targetLen = Math.max(6, row.goals?.length || 0, goalIdx + 1);
        const nextGoals = Array.from(
          { length: targetLen },
          (_, k) => row.goals?.[k] ?? ''
        );
        nextGoals[goalIdx] = val;
        return { ...row, goals: nextGoals };
      }),
    }));
  };

  const addGoalColumn = (side: 'A' | 'B') => {
    const key = side === 'A' ? 'playersA' : 'playersB';
    setForm((prev) => {
      const nextLen =
        Math.max(6, ...prev[key].map((r) => r.goals?.length || 6)) + 1;
      return {
        ...prev,
        [key]: prev[key].map((row) => ({
          ...row,
          goals: Array.from(
            { length: nextLen },
            (_, k) => row.goals?.[k] ?? ''
          ),
        })),
      };
    });
  };

  const addPlayerRow = (side: 'A' | 'B') => {
    const key = side === 'A' ? 'playersA' : 'playersB';
    setForm((prev) => ({
      ...prev,
      [key]: [...prev[key], createEmptyFootballPlayer()],
    }));
  };

  const updateSub = (
    side: 'A' | 'B',
    idx: number,
    patch: { playerOut?: string; playerIn?: string; minute?: string }
  ) => {
    const key = side === 'A' ? 'subsA' : 'subsB';
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const updatePenalty = (
    side: 'A' | 'B',
    idx: number,
    patch: { shirtNumber?: string; result?: '' | 'O' | 'X' }
  ) => {
    const key = side === 'A' ? 'penaltiesA' : 'penaltiesB';
    setForm((prev) => ({
      ...prev,
      [key]: prev[key].map((p, i) => (i === idx ? { ...p, ...patch } : p)),
    }));
  };

  const handleSaveToDb = async () => {
    setSaving(true);
    const res = await saveFootballReport(form);
    setSaving(false);
    if (res.ok && res.report) {
      setForm(res.report);
      setSaveNotice('✓ Đã lưu biên bản & ảnh Face ID');
      const list = await loadSaved();
      const idx = list.findIndex((r) => r.id === res.report!.id);
      if (idx >= 0) {
        navigate(`/football/${idx + 1}`, { replace: true });
      }
    } else {
      setSaveNotice('⚠ Lưu thất bại, thử lại');
    }
    setTimeout(() => setSaveNotice(null), 3000);
  };

  const handleDeleteSaved = async (id?: string) => {
    if (!id) return;
    if (!window.confirm('Xóa biên bản bóng đá này?')) return;
    await deleteFootballReport(id);
    setSavedReports((prev) => prev.filter((r) => r.id !== id));
    if (form.id === id) {
      setForm((prev) => ({ ...prev, id: undefined }));
    }
  };

  const inputCls =
    'w-full bg-[#0F1923] border border-[#343434] px-2.5 py-1.5 text-xs text-[#F9F9F9] placeholder-[#A3ABB3] focus:outline-none focus:border-[#FF4655]';

  const currentPlayers = activeTeamTab === 'A' ? form.playersA : form.playersB;
  const maxGoalCols = Math.max(
    6,
    ...currentPlayers.map((p) => p.goals?.length || 6)
  );

  return (
    <div className="hub-modern min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
      {/* Header (chỉ sticky trên màn hình lớn để mobile dễ lướt điền biểu mẫu) */}
      <header className="border-b border-[#343434] bg-[#0F1923] px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3 md:sticky md:top-0 z-30">
        <div className="flex items-center gap-3 min-w-0">
          <BackButton
            fallbackTo="/quan-tri"
            className="h-9 px-3 bg-[#212E3B] hover:bg-[#2A3948] border border-[#343434] text-xs font-bold uppercase tracking-[0.06em] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          />
          <div className="min-w-0">
            <h1 className="font-anton text-lg sm:text-xl tracking-wide text-[#F9F9F9] uppercase truncate">
              BIÊN BẢN BÓNG ĐÁ · FIT CUP S3
            </h1>
          </div>
        </div>

        {/* Chuyển tab Lập biên bản / Đã lưu */}
        <div className="flex items-center gap-2 flex-wrap">
          {(linkedMatchId || selectedMatchId) && (
            <button
              type="button"
              onClick={applyReportToLeagueMatch}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-[#0F1923] text-xs font-bold uppercase tracking-[0.06em] transition cursor-pointer"
            >
              Áp dụng kết quả vào trận
            </button>
          )}
          <div className="flex bg-[#1A242E] p-1 border border-[#343434]">
          <button
            type="button"
            onClick={() => setTab('form')}
            className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.06em] transition cursor-pointer ${
              tab === 'form'
                ? 'bg-[#FF4655] text-[#0F1923]'
                : 'text-[#A3ABB3] hover:text-[#F9F9F9]'
            }`}
          >
            Lập biên bản
          </button>
          <button
            type="button"
            onClick={() => {
              if (routeReportId) navigate('/football');
              setTab('saved');
              loadSaved();
            }}
            className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-[0.06em] transition cursor-pointer ${
              tab === 'saved'
                ? 'bg-[#FF4655] text-[#0F1923]'
                : 'text-[#A3ABB3] hover:text-[#F9F9F9]'
            }`}
          >
            Đã lưu ({savedReports.length})
          </button>
          </div>
        </div>

        {/* Các nút hành động */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedMatchId('');
              setForm(createInitialFootballReport());
              setTab('form');
              navigate('/football');
            }}
            className="pub-btn-secondary h-9 px-3 text-xs"
          >
            Tạo mới
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSaveToDb}
            className="pub-btn-primary h-9 px-3.5 text-xs disabled:opacity-50"
          >
            {saving ? 'Đang lưu...' : saveNotice || 'Lưu Database'}
          </button>
          <button
            type="button"
            disabled={exportingPdfId === 'header'}
            onClick={() => handleExportPdf(form, 'header')}
            className="pub-btn-secondary h-9 px-3.5 text-xs disabled:opacity-50"
          >
            {exportingPdfId === 'header' ? 'Đang xuất PDF...' : 'Xuất PDF'}
          </button>
          <button
            type="button"
            onClick={() => downloadFootballReportDoc(form)}
            className="pub-btn-secondary h-9 px-3.5 text-xs"
          >
            Xuất Word (.doc)
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 space-y-6">
        {tab === 'form' ? (
          <>
            {/* 1. Thông tin trận đấu & Tỷ số */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
              <h2 className="font-display font-bold text-sm uppercase tracking-wider text-emerald-300">
                1. Thông tin trận đấu &amp; Bàn thắng
              </h2>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Mã trận</label>
                  <input
                    type="text"
                    value={form.matchCode}
                    onChange={(e) => update('matchCode', e.target.value)}
                    placeholder="VD: BD-01"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Bảng</label>
                  <input
                    type="text"
                    value={form.groupName}
                    onChange={(e) => update('groupName', e.target.value)}
                    placeholder="VD: A"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Sân thi đấu</label>
                  <input
                    type="text"
                    value={form.fieldNumber}
                    onChange={(e) => update('fieldNumber', e.target.value)}
                    placeholder="VD: 1"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Ngày giờ</label>
                  <input
                    type="text"
                    value={form.dateTime}
                    onChange={(e) => update('dateTime', e.target.value)}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-gray-400 mb-1">Tổng thời gian</label>
                  <input
                    type="text"
                    value={form.totalDuration}
                    onChange={(e) => update('totalDuration', e.target.value)}
                    placeholder="VD: 50 phút"
                    className={inputCls}
                  />
                </div>
              </div>

              {/* Chọn nhanh trận đấu hoặc đội có sẵn để tự điền cầu thủ */}
              {leagueStore.tournament && leagueStore.tournament.teams.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pb-3 border-b border-[#343434]">
                  <div>
                    <label className="block text-[11px] text-[#A3ABB3] mb-1">
                      Chọn nhanh trận từ lịch giải
                    </label>
                    <select
                      value={selectedMatchId}
                      onChange={(e) => applyMatchToForm(e.target.value)}
                      className={inputCls}
                    >
                      <option value="">-- Chọn trận đấu để điền sẵn --</option>
                      {leagueStore.tournament.matches.map((m) => {
                        const h = leagueStore.tournament!.teams.find((t) => t.id === m.homeTeamId);
                        const a = leagueStore.tournament!.teams.find((t) => t.id === m.awayTeamId);
                        return (
                          <option key={m.id} value={m.id}>
                            {m.code}: {h?.name || 'Đội A'} vs {a?.name || 'Đội B'}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#A3ABB3] mb-1">
                      Lấy cầu thủ có sẵn cho Đội 1 (A)
                    </label>
                    <select
                      value={findTeamByNameOrShort(form.teamAName)?.id || ''}
                      onChange={(e) => applyTeamToSide('A', e.target.value)}
                      className={inputCls}
                    >
                      <option value="">-- Chọn Đội 1 để điền cầu thủ --</option>
                      {leagueStore.tournament.teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({leagueStore.tournament!.players.filter((p) => p.teamId === t.id).length} cầu thủ)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#A3ABB3] mb-1">
                      Lấy cầu thủ có sẵn cho Đội 2 (B)
                    </label>
                    <select
                      value={findTeamByNameOrShort(form.teamBName)?.id || ''}
                      onChange={(e) => applyTeamToSide('B', e.target.value)}
                      className={inputCls}
                    >
                      <option value="">-- Chọn Đội 2 để điền cầu thủ --</option>
                      {leagueStore.tournament.teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({leagueStore.tournament!.players.filter((p) => p.teamId === t.id).length} cầu thủ)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              {/* Tên 2 đội & Tỉ số H1 / H2 / LL / Chung cuộc */}
              <div className="grid grid-cols-1 lg:grid-cols-11 gap-3 items-center pt-2 border-t border-white/10">
                {/* Đội A */}
                <div className="lg:col-span-5 rounded-xl bg-black/30 border border-blue-500/30 p-3 space-y-2.5">
                  <div>
                    <label className="block text-[11px] text-blue-300 font-semibold mb-1">
                      Tên Đội 1 (Đội A)
                    </label>
                    <input
                      type="text"
                      value={form.teamAName}
                      onChange={(e) => update('teamAName', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-1">Bàn H1</label>
                      <input
                        type="text"
                        value={form.scoreA_H1}
                        onChange={(e) => update('scoreA_H1', e.target.value)}
                        className={`${inputCls} text-center`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-1">Bàn H2</label>
                      <input
                        type="text"
                        value={form.scoreA_H2}
                        onChange={(e) => update('scoreA_H2', e.target.value)}
                        className={`${inputCls} text-center`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-1">Bàn LL</label>
                      <input
                        type="text"
                        value={form.scoreA_LL}
                        onChange={(e) => update('scoreA_LL', e.target.value)}
                        className={`${inputCls} text-center`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-amber-300 font-bold mb-1">
                        Chung cuộc
                      </label>
                      <input
                        type="text"
                        value={form.scoreA_Total}
                        onChange={(e) => update('scoreA_Total', e.target.value)}
                        className={`${inputCls} text-center font-bold border-amber-400/50`}
                      />
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-1 text-center font-display font-black text-gray-400">
                  VS
                </div>

                {/* Đội B */}
                <div className="lg:col-span-5 rounded-xl bg-black/30 border border-red-500/30 p-3 space-y-2.5">
                  <div>
                    <label className="block text-[11px] text-red-300 font-semibold mb-1">
                      Tên Đội 2 (Đội B)
                    </label>
                    <input
                      type="text"
                      value={form.teamBName}
                      onChange={(e) => update('teamBName', e.target.value)}
                      className={inputCls}
                    />
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-1">Bàn H1</label>
                      <input
                        type="text"
                        value={form.scoreB_H1}
                        onChange={(e) => update('scoreB_H1', e.target.value)}
                        className={`${inputCls} text-center`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-1">Bàn H2</label>
                      <input
                        type="text"
                        value={form.scoreB_H2}
                        onChange={(e) => update('scoreB_H2', e.target.value)}
                        className={`${inputCls} text-center`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-1">Bàn LL</label>
                      <input
                        type="text"
                        value={form.scoreB_LL}
                        onChange={(e) => update('scoreB_LL', e.target.value)}
                        className={`${inputCls} text-center`}
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-amber-300 font-bold mb-1">
                        Chung cuộc
                      </label>
                      <input
                        type="text"
                        value={form.scoreB_Total}
                        onChange={(e) => update('scoreB_Total', e.target.value)}
                        className={`${inputCls} text-center font-bold border-amber-400/50`}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* 2. Chụp ảnh xác nhận Face ID Đội trưởng */}
            <section className="rounded-xl bg-[#11141c] border border-emerald-500/30 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-sm uppercase tracking-wider text-emerald-300">
                    2. Chụp ảnh xác nhận Face ID Đội trưởng (Lưu cùng biên bản vào Database)
                  </h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Chụp trực tiếp bằng camera hoặc chọn ảnh để xác nhận danh tính đội trưởng trước khi thi đấu
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <CaptainFaceCapture
                  sideLabel={`ĐỘI TRƯỞNG — ${form.teamAName}`}
                  accentColor="#3185FF"
                  captainName={form.captainAName}
                  verified={form.captainAFaceVerified}
                  imageDataUrl={form.captainAFaceImage}
                  capturedTime={form.captainAFaceTime}
                  onChangeName={(v) => update('captainAName', v)}
                  onChangeVerified={(v) => update('captainAFaceVerified', v)}
                  onCapturedImage={(img, timeStr) =>
                    setForm((prev) => ({
                      ...prev,
                      captainAFaceImage: img,
                      captainAFaceTime: timeStr,
                      captainAFaceVerified: true,
                    }))
                  }
                  onClearImage={() =>
                    setForm((prev) => ({
                      ...prev,
                      captainAFaceImage: '',
                      captainAFaceTime: '',
                      captainAFaceVerified: false,
                    }))
                  }
                />

                <CaptainFaceCapture
                  sideLabel={`ĐỘI TRƯỞNG — ${form.teamBName}`}
                  accentColor="#FF4057"
                  captainName={form.captainBName}
                  verified={form.captainBFaceVerified}
                  imageDataUrl={form.captainBFaceImage}
                  capturedTime={form.captainBFaceTime}
                  onChangeName={(v) => update('captainBName', v)}
                  onChangeVerified={(v) => update('captainBFaceVerified', v)}
                  onCapturedImage={(img, timeStr) =>
                    setForm((prev) => ({
                      ...prev,
                      captainBFaceImage: img,
                      captainBFaceTime: timeStr,
                      captainBFaceVerified: true,
                    }))
                  }
                  onClearImage={() =>
                    setForm((prev) => ({
                      ...prev,
                      captainBFaceImage: '',
                      captainBFaceTime: '',
                      captainBFaceVerified: false,
                    }))
                  }
                />
              </div>
            </section>

            {/* 3. Danh sách cầu thủ (TĐ, DB, Thẻ vàng 1/2, Thẻ đỏ, Bàn thắng 1..6) */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display font-bold text-sm uppercase tracking-wider text-emerald-300">
                  3. Danh sách cầu thủ, Thẻ phạt &amp; Bàn thắng
                </h2>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTeamTab('A')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                      activeTeamTab === 'A'
                        ? 'bg-[#3185FF] text-white'
                        : 'bg-white/5 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    Đội A: {form.teamAName}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTeamTab('B')}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition ${
                      activeTeamTab === 'B'
                        ? 'bg-[#FF4057] text-white'
                        : 'bg-white/5 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    Đội B: {form.teamBName}
                  </button>
                </div>
              </div>

              <div className="md:hidden text-[11px] text-amber-300/80">
                👉 Vuốt ngang bảng để nhập TĐ, DB, Thẻ phạt &amp; Bàn thắng 1–{maxGoalCols}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse min-w-[780px]">
                  <thead>
                    <tr className="bg-black/40 text-gray-300 border-b border-white/10">
                      <th className="p-2 text-left w-16">Số áo</th>
                      <th className="p-2 text-left min-w-[180px]">Họ và tên</th>
                      <th className="p-2 text-center w-10" title="Thi đấu chính">
                        TĐ
                      </th>
                      <th className="p-2 text-center w-10" title="Dự bị">
                        DB
                      </th>
                      <th className="p-2 text-center w-14 text-amber-300">TV (1)</th>
                      <th className="p-2 text-center w-14 text-amber-400">TV (2)</th>
                      <th className="p-2 text-center w-14 text-red-400">Thẻ đỏ</th>
                      {Array.from({ length: maxGoalCols }, (_, i) => i + 1).map((n) => (
                        <th key={n} className="p-2 text-center w-12 text-emerald-300">
                          Bàn {n}
                        </th>
                      ))}
                      <th className="p-1 text-center w-10">
                        <button
                          type="button"
                          onClick={() => addGoalColumn(activeTeamTab)}
                          title="Thêm cột ghi bàn thắng"
                          className="w-7 h-7 rounded bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400/40 text-emerald-300 font-bold text-sm leading-none inline-flex items-center justify-center cursor-pointer"
                        >
                          +
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {currentPlayers.map((p, idx) => (
                      <tr
                        key={`${activeTeamTab}-${idx}`}
                        className="border-b border-white/5 hover:bg-white/[0.02]"
                      >
                        <td className="p-1">
                          <input
                            type="text"
                            value={p.shirtNumber}
                            onChange={(e) =>
                              updatePlayer(activeTeamTab, idx, {
                                shirtNumber: e.target.value,
                              })
                            }
                            placeholder="#"
                            className={`${inputCls} text-center`}
                          />
                        </td>
                        <td className="p-1">
                          <input
                            type="text"
                            value={p.fullName}
                            onChange={(e) =>
                              updatePlayer(activeTeamTab, idx, {
                                fullName: e.target.value,
                              })
                            }
                            placeholder={`Cầu thủ ${idx + 1}`}
                            className={inputCls}
                          />
                        </td>
                        <td className="p-1 text-center">
                          <input
                            type="checkbox"
                            checked={p.started}
                            onChange={(e) =>
                              updatePlayer(activeTeamTab, idx, {
                                started: e.target.checked,
                              })
                            }
                          />
                        </td>
                        <td className="p-1 text-center">
                          <input
                            type="checkbox"
                            checked={p.sub}
                            onChange={(e) =>
                              updatePlayer(activeTeamTab, idx, {
                                sub: e.target.checked,
                              })
                            }
                          />
                        </td>
                        <td className="p-1 text-center">
                          <input
                            type="checkbox"
                            checked={p.yellow1}
                            onChange={(e) =>
                              updatePlayer(activeTeamTab, idx, {
                                yellow1: e.target.checked,
                              })
                            }
                          />
                        </td>
                        <td className="p-1 text-center">
                          <input
                            type="checkbox"
                            checked={p.yellow2}
                            onChange={(e) =>
                              updatePlayer(activeTeamTab, idx, {
                                yellow2: e.target.checked,
                              })
                            }
                          />
                        </td>
                        <td className="p-1 text-center">
                          <input
                            type="checkbox"
                            checked={p.redCard}
                            onChange={(e) =>
                              updatePlayer(activeTeamTab, idx, {
                                redCard: e.target.checked,
                              })
                            }
                          />
                        </td>
                        {Array.from({ length: maxGoalCols }, (_, gIdx) => (
                          <td key={gIdx} className="p-1">
                            <input
                              type="text"
                              value={p.goals?.[gIdx] ?? ''}
                              onChange={(e) =>
                                updatePlayerGoal(
                                  activeTeamTab,
                                  idx,
                                  gIdx,
                                  e.target.value
                                )
                              }
                              placeholder="phút"
                              className={`${inputCls} text-center px-1`}
                            />
                          </td>
                        ))}
                        <td className="p-1" />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <button
                type="button"
                onClick={() => addPlayerRow(activeTeamTab)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
              >
                + Thêm dòng cầu thủ ({activeTeamTab === 'A' ? form.teamAName : form.teamBName})
              </button>
            </section>

            {/* 4. Thay người, Lỗi tổng hợp, Hội ý & Đá luân lưu */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Thay người + Lỗi tổng hợp */}
              <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
                <h2 className="font-display font-bold text-sm uppercase tracking-wider text-emerald-300">
                  4. Thay người, Lỗi tổng hợp &amp; Hội ý
                </h2>

                {(['A', 'B'] as const).map((side) => {
                  const subs = side === 'A' ? form.subsA : form.subsB;
                  const teamName = side === 'A' ? form.teamAName : form.teamBName;
                  const totalKey = side === 'A' ? 'subsTotalA' : 'subsTotalB';
                  const f1Key = side === 'A' ? 'foulsA_H1' : 'foulsB_H1';
                  const f2Key = side === 'A' ? 'foulsA_H2' : 'foulsB_H2';
                  const toKey = side === 'A' ? 'timeoutA' : 'timeoutB';

                  return (
                    <div
                      key={side}
                      className="rounded-lg bg-black/30 border border-white/10 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-xs text-white">
                          Đội {side}: {teamName}
                        </span>
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className="text-gray-400">Tổng thay:</span>
                          <input
                            type="text"
                            value={form[totalKey]}
                            onChange={(e) => update(totalKey, e.target.value)}
                            placeholder="0"
                            className="w-12 bg-black/50 border border-white/15 rounded px-1.5 py-0.5 text-center text-xs"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {subs.map((s, idx) => (
                          <div
                            key={idx}
                            className="bg-black/40 border border-white/10 rounded p-1.5 space-y-1"
                          >
                            <input
                              type="text"
                              value={s.playerOut}
                              onChange={(e) =>
                                updateSub(side, idx, { playerOut: e.target.value })
                              }
                              placeholder="Ra (số/tên)"
                              className="w-full bg-black/40 border border-white/10 rounded px-1.5 py-1 text-[11px]"
                            />
                            <input
                              type="text"
                              value={s.playerIn}
                              onChange={(e) =>
                                updateSub(side, idx, { playerIn: e.target.value })
                              }
                              placeholder="Vào (số/tên)"
                              className="w-full bg-black/40 border border-white/10 rounded px-1.5 py-1 text-[11px]"
                            />
                            <input
                              type="text"
                              value={s.minute}
                              onChange={(e) =>
                                updateSub(side, idx, { minute: e.target.value })
                              }
                              placeholder="Phút"
                              className="w-full bg-black/40 border border-white/10 rounded px-1.5 py-1 text-[11px]"
                            />
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-3 gap-2 pt-1">
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-0.5">
                            Lỗi Hiệp 1
                          </label>
                          <input
                            type="text"
                            value={form[f1Key]}
                            onChange={(e) => update(f1Key, e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-0.5">
                            Lỗi Hiệp 2
                          </label>
                          <input
                            type="text"
                            value={form[f2Key]}
                            onChange={(e) => update(f2Key, e.target.value)}
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-gray-400 mb-0.5">
                            Hội ý (lần)
                          </label>
                          <input
                            type="text"
                            value={form[toKey]}
                            onChange={(e) => update(toKey, e.target.value)}
                            className={inputCls}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </section>

              {/* Đá luân lưu & Chữ ký */}
              <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
                <h2 className="font-display font-bold text-sm uppercase tracking-wider text-emerald-300">
                  5. Đá luân lưu &amp; Thành phần ký biên bản
                </h2>

                <div className="rounded-lg bg-black/30 border border-white/10 p-3 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-xs">Loạt sút luân lưu</span>
                    <div className="flex items-center gap-1.5 text-xs">
                      <span className="text-gray-400">Tỉ số LL:</span>
                      <input
                        type="text"
                        value={form.penaltyScoreA}
                        onChange={(e) => update('penaltyScoreA', e.target.value)}
                        placeholder="A"
                        className="w-10 bg-black/50 border border-white/15 rounded px-1.5 py-0.5 text-center"
                      />
                      <span>:</span>
                      <input
                        type="text"
                        value={form.penaltyScoreB}
                        onChange={(e) => update('penaltyScoreB', e.target.value)}
                        placeholder="B"
                        className="w-10 bg-black/50 border border-white/15 rounded px-1.5 py-0.5 text-center"
                      />
                    </div>
                  </div>

                  {(['A', 'B'] as const).map((side) => {
                    const pens = side === 'A' ? form.penaltiesA : form.penaltiesB;
                    return (
                      <div key={side} className="space-y-1">
                        <div className="text-[11px] text-gray-400">
                          Đội {side} ({side === 'A' ? form.teamAName : form.teamBName}):
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                          {pens.map((pk, idx) => (
                            <div
                              key={idx}
                              className="bg-black/40 border border-white/10 rounded p-1 space-y-1"
                            >
                              <input
                                type="text"
                                value={pk.shirtNumber}
                                onChange={(e) =>
                                  updatePenalty(side, idx, {
                                    shirtNumber: e.target.value,
                                  })
                                }
                                placeholder={`Số #${idx + 1}`}
                                className="w-full bg-black/40 border border-white/10 rounded px-1 py-0.5 text-[11px] text-center"
                              />
                              <select
                                value={pk.result}
                                onChange={(e) =>
                                  updatePenalty(side, idx, {
                                    result: e.target.value as '' | 'O' | 'X',
                                  })
                                }
                                className="w-full bg-black/50 border border-white/10 rounded px-1 py-0.5 text-[11px] text-center"
                              >
                                <option value="">-</option>
                                <option value="O">O (Vào)</option>
                                <option value="X">X (Hỏng)</option>
                              </select>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Ban huấn luyện & Trọng tài */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">HLV Đội A</label>
                    <input
                      type="text"
                      value={form.coachA}
                      onChange={(e) => update('coachA', e.target.value)}
                      placeholder="Họ tên HLV đội A"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">HLV Đội B</label>
                    <input
                      type="text"
                      value={form.coachB}
                      onChange={(e) => update('coachB', e.target.value)}
                      placeholder="Họ tên HLV đội B"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">Trọng tài</label>
                    <input
                      type="text"
                      value={form.refereeName}
                      onChange={(e) => update('refereeName', e.target.value)}
                      placeholder="Họ tên trọng tài"
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-gray-400 mb-1">
                      Giám sát trận đấu
                    </label>
                    <input
                      type="text"
                      value={form.supervisorName}
                      onChange={(e) => update('supervisorName', e.target.value)}
                      placeholder="Họ tên giám sát trận đấu"
                      className={inputCls}
                    />
                  </div>
                </div>
              </section>
            </div>
          </>
        ) : (
          /* Danh sách biên bản bóng đá đã lưu trong Database */
          <section className="space-y-4">
            {loadingSaved ? (
              <div className="py-16 text-center text-sm text-gray-400">
                Đang tải danh sách biên bản...
              </div>
            ) : savedReports.length === 0 ? (
              <div className="rounded-xl bg-[#11141c] border border-white/10 py-16 text-center space-y-2">
                <div className="text-sm text-gray-300">Chưa có biên bản bóng đá nào được lưu</div>
                <p className="text-xs text-gray-500">
                  Điền thông tin biên bản và bấm "💾 Lưu Database" để lưu trữ cả ảnh Face ID đội trưởng
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {savedReports.map((rep, idx) => (
                  <article
                    key={rep.id || idx}
                    className="rounded-xl bg-[#11141c] border border-white/10 p-4 space-y-3"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5">
                      <div>
                        <div className="text-xs text-emerald-300 font-semibold flex flex-wrap items-center gap-2">
                          <span className="px-1.5 py-0.5 rounded bg-white/10 text-[#F9F9F9] font-mono text-[10px]">
                            /football/{idx + 1}
                          </span>
                          <span>
                            {rep.matchCode ? `Mã trận: ${rep.matchCode}` : 'Trận bóng đá'}
                            {rep.groupName ? ` · Bảng ${rep.groupName}` : ''}
                            {rep.fieldNumber ? ` · Sân ${rep.fieldNumber}` : ''}
                          </span>
                        </div>
                        <h3 className="text-base font-bold text-white mt-0.5">
                          {rep.teamAName}{' '}
                          <span className="text-amber-300">
                            {rep.scoreA_Total || '0'} - {rep.scoreB_Total || '0'}
                          </span>{' '}
                          {rep.teamBName}
                        </h3>
                        <div className="text-[11px] text-gray-400">
                          {rep.dateTime}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openSavedReport(rep, idx)}
                          className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-500 text-xs font-semibold"
                        >
                          Mở / Sửa
                        </button>
                        <button
                          type="button"
                          disabled={exportingPdfId === (rep.id || 'item')}
                          onClick={() => handleExportPdf(rep, rep.id || 'item')}
                          className="px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold disabled:opacity-50"
                        >
                          {exportingPdfId === (rep.id || 'item') ? 'Đang xuất...' : 'Xuất PDF'}
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadFootballReportDoc(rep)}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold"
                        >
                          Xuất .doc
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSaved(rep.id)}
                          className="px-2 py-1 rounded bg-red-500/20 hover:bg-red-500/30 text-xs text-red-300"
                        >
                          Xóa
                        </button>
                      </div>
                    </div>

                    {/* Hiển thị ảnh Face ID 2 đội trưởng đã lưu */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/10">
                      {[
                        {
                          label: 'Đội trưởng A',
                          name: rep.captainAName,
                          img: rep.captainAFaceImage,
                          ok: rep.captainAFaceVerified,
                        },
                        {
                          label: 'Đội trưởng B',
                          name: rep.captainBName,
                          img: rep.captainBFaceImage,
                          ok: rep.captainBFaceVerified,
                        },
                      ].map((cap, i) => (
                        <div
                          key={i}
                          className="flex items-center gap-2.5 bg-black/35 rounded-lg p-2 border border-white/5"
                        >
                          {cap.img ? (
                            <img
                              src={cap.img}
                              alt={cap.label}
                              className="w-11 h-11 rounded-md object-cover border border-white/15 shrink-0"
                            />
                          ) : (
                            <div className="w-11 h-11 rounded-md bg-white/5 flex items-center justify-center text-[10px] text-gray-500 shrink-0">
                              No img
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold truncate">
                              {cap.name || cap.label}
                            </div>
                            <div
                              className={`text-[10px] ${
                                cap.ok ? 'text-emerald-400' : 'text-gray-500'
                              }`}
                            >
                              {cap.ok ? '✓ Đã xác nhận Face ID' : 'Chưa xác nhận'}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
