import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Clock, Search, Shield } from 'lucide-react';
import { usePublicHubData } from '../../lib/publicHub';
import lqHeroesRaw from '../../data/lq-heroes.json';
import valorantMapsRaw from '../../data/valorant-maps.json';

interface HeroItem {
  id: string;
  name: string;
  role: string;
  image?: string;
  visible?: boolean;
}

interface MapItem {
  id: string;
  name: string;
  localSplash?: string;
  splash?: string;
}

const LQ_HEROES = (lqHeroesRaw as HeroItem[]).filter((h) => h.visible !== false);
const VALORANT_MAPS = valorantMapsRaw as MapItem[];

function RoomShell({
  roleLabel,
  children,
}: {
  roleLabel: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
      {/* Navigation (#0F1923) */}
      <header className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 shrink-0">
            <div className="w-8 h-8 bg-[#FF4655] flex items-center justify-center font-anton text-[18px] text-[#0F1923]">
              F
            </div>
            <span className="pub-ui font-bold text-[15px] tracking-[0.04em] uppercase text-[#F9F9F9]">
              FIT CUP S3 / FIT ESPORT S2
            </span>
          </Link>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] truncate">
            {roleLabel}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      {/* Footer (#0F1923) */}
      <footer className="bg-[#0F1923] border-t border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-8 flex flex-wrap items-center justify-between gap-4">
          <div className="pub-ui font-bold text-[15px] uppercase text-[#F9F9F9]">
            FIT CUP S3 / FIT ESPORT S2
          </div>
          <div className="text-[12px] text-[#A3ABB3]">
            Hệ thống phòng chờ &amp; cấm/chọn trực tuyến · Khoa CNTT - NEU
          </div>
        </div>
      </footer>
    </div>
  );
}

function useLobbyMatch(id?: string) {
  const { esportsSchedule, tournament } = usePublicHubData();

  return useMemo(() => {
    const eMatch =
      esportsSchedule?.matches.find((m) => m.id === id) || esportsSchedule?.matches[0];
    if (eMatch && (!id || eMatch.id === id)) {
      const isVal = Boolean(esportsSchedule?.gameLabel?.toLowerCase().includes('valorant'));
      return {
        id: eMatch.id,
        game: isVal ? ('valorant' as const) : ('lq' as const),
        gameLabel: isVal ? 'Valorant' : 'Liên Quân Mobile',
        stageLabel: esportsSchedule?.roundName || 'Vòng bảng',
        boLabel: eMatch.boLabel || 'Thể thức BO3',
        teamAName: eMatch.teamAName || 'Đội A',
        teamAShort: (eMatch.teamAName || 'A').slice(0, 3).toUpperCase(),
        teamBName: eMatch.teamBName || 'Đội B',
        teamBShort: (eMatch.teamBName || 'B').slice(0, 3).toUpperCase(),
        scoreText:
          eMatch.status === 'live' || eMatch.status === 'done'
            ? `${eMatch.scoreA} : ${eMatch.scoreB}`
            : '— : —',
        status: eMatch.status,
        timeLabel: 'Hôm nay',
        venueLabel: 'Thi đấu trực tuyến',
        refereeLabel: 'Trọng tài Esports',
      };
    }

    const fMatch = tournament?.matches.find((m) => m.id === id);
    if (fMatch) {
      const home = tournament?.teams.find((t) => t.id === fMatch.homeTeamId);
      const away = tournament?.teams.find((t) => t.id === fMatch.awayTeamId);
      return {
        id: fMatch.id,
        game: 'lq' as const,
        gameLabel: 'Liên Quân Mobile',
        stageLabel: fMatch.groupId ? `Bảng ${fMatch.groupId}` : fMatch.code,
        boLabel: 'Thể thức BO3',
        teamAName: home?.name || 'Đội A',
        teamAShort: home?.shortName || 'A',
        teamBName: away?.name || 'Đội B',
        teamBShort: away?.shortName || 'B',
        scoreText: '— : —',
        status: fMatch.status,
        timeLabel: `${fMatch.time || '17:30'} · ${fMatch.date || ''}`,
        venueLabel: 'Thi đấu trực tuyến',
        refereeLabel: fMatch.referees?.main || 'Ban Trọng tài giải',
      };
    }

    return {
      id: id || 'demo-1',
      game: 'lq' as const,
      gameLabel: 'Liên Quân Mobile',
      stageLabel: 'Bảng A',
      boLabel: 'Thể thức BO3',
      teamAName: 'CLB An toàn thông tin',
      teamAShort: 'ATN',
      teamBName: 'CLB Máy tính ứng dụng',
      teamBShort: 'MTA',
      scoreText: '— : —',
      status: 'upcoming',
      timeLabel: '17:30 · 06/12/2026',
      venueLabel: 'Thi đấu trực tuyến',
      refereeLabel: 'Trần Hoàng Phúc',
    };
  }, [esportsSchedule, tournament, id]);
}

/* ==================== 11. PHÒNG CHỜ TRẬN ĐẤU (/phong-cho/:id) ==================== */
export function MatchRoomPage() {
  const { id } = useParams<{ id: string }>();
  const match = useLobbyMatch(id);
  const [readyA, setReadyA] = useState(true);
  const [readyB, setReadyB] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(5280); // 01:28:00

  useEffect(() => {
    const t = window.setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => window.clearInterval(t);
  }, []);

  const hh = String(Math.floor(secondsLeft / 3600)).padStart(2, '0');
  const mm = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, '0');
  const ss = String(secondsLeft % 60).padStart(2, '0');

  return (
    <RoomShell roleLabel={`ĐỘI TRƯỞNG / ${match.teamAName.toUpperCase()}`}>
      {/* Page header (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
              TRUNG TÂM GIẢI ĐẤU / PHÒNG CHỜ
            </div>
            <Link
              to="/lich-dau"
              className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> LỊCH THI ĐẤU
            </Link>
          </div>
          <h1 className="font-anton text-[44px] sm:text-[56px] leading-[1.0] uppercase text-[#F9F9F9]">
            PHÒNG CHỜ TRẬN ĐẤU
          </h1>
          <p className="text-[15px] text-[#A3ABB3]">
            {match.gameLabel} · {match.stageLabel} · {match.boLabel}
          </p>
        </div>
      </section>

      {/* Main content (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-10">
          {/* Match lobby summary */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
            <div className="bg-[#212E3B] border border-[#343434] p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  {match.stageLabel.toUpperCase()} · TRẬN {match.id.slice(0, 6).toUpperCase()}
                </span>
                <span className="bg-[#0F1923] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#5AA9E6]">
                  {match.status === 'live' ? 'ĐANG DIỄN RA' : 'SẮP DIỄN RA'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-4 py-2">
                <div className="pub-ui font-bold text-[22px] text-[#F9F9F9]">
                  {match.teamAName}
                </div>
                <div className="font-anton text-[36px] text-[#F9F9F9] tabular-nums text-center px-3">
                  {match.teamAShort} &nbsp; {match.scoreText} &nbsp; {match.teamBShort}
                </div>
                <div className="pub-ui font-bold text-[22px] text-[#F9F9F9] sm:text-right">
                  {match.teamBName}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#343434]">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    THỜI GIAN
                  </div>
                  <div className="pub-ui font-bold text-[15px] text-[#F9F9F9] mt-1">
                    {match.timeLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    ĐỊA ĐIỂM
                  </div>
                  <div className="pub-ui font-bold text-[15px] text-[#F9F9F9] mt-1">
                    {match.venueLabel}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    TRỌNG TÀI
                  </div>
                  <div className="pub-ui font-bold text-[15px] text-[#F9F9F9] mt-1">
                    {match.refereeLabel}
                  </div>
                </div>
              </div>
            </div>

            {/* Countdown and action */}
            <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-4">
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                TRẬN ĐẤU BẮT ĐẦU SAU
              </div>
              <div className="font-anton text-[40px] leading-none text-[#F9F9F9] tabular-nums">
                {hh} : {mm} : {ss}
              </div>
              <p className="text-[13px] text-[#A3ABB3]">
                Hai đội cần xác nhận sẵn sàng trước khi bắt đầu.
              </p>
              <Link
                to={`/phong-cho/${match.id}/ban-pick?game=${match.game}`}
                className="pub-btn-primary w-full text-center block"
              >
                VÀO CẤM / CHỌN
              </Link>
            </div>
          </div>

          {/* Team ready status */}
          <div className="space-y-4">
            <h2 className="font-anton text-[28px] uppercase text-[#F9F9F9]">
              TRẠNG THÁI SẴN SÀNG
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                {
                  short: match.teamAShort,
                  name: match.teamAName,
                  ready: readyA,
                  toggle: () => setReadyA((v) => !v),
                },
                {
                  short: match.teamBShort,
                  name: match.teamBName,
                  ready: readyB,
                  toggle: () => setReadyB((v) => !v),
                },
              ].map((side) => (
                <div
                  key={side.short}
                  className="bg-[#212E3B] border border-[#343434] p-6 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="font-anton text-[28px] leading-none text-[#F9F9F9]">
                      {side.short}
                    </div>
                    <div className="pub-ui font-bold text-[16px] text-[#F9F9F9]">
                      {side.name}
                    </div>
                    <div className="text-[13px] text-[#A3ABB3]">
                      {side.ready ? 'Đội trưởng đã xác nhận' : 'Đang đợi đội trưởng'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={side.toggle}
                    className={`bg-[#0F1923] border px-4 py-2.5 text-[12px] font-bold uppercase tracking-[0.08em] cursor-pointer transition ${
                      side.ready
                        ? 'border-[#3FB68B] text-[#3FB68B]'
                        : 'border-[#5AA9E6] text-[#5AA9E6]'
                    }`}
                  >
                    {side.ready ? 'ĐÃ SẴN SÀNG' : 'CHỜ XÁC NHẬN'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Support content (#0F1923) */}
      <section className="bg-[#0F1923]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-3">
          <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9]">
            HƯỚNG DẪN TRƯỚC TRẬN
          </h2>
          <div className="space-y-1.5 text-[15px] text-[#F9F9F9]/85">
            <div>01 &nbsp; Kiểm tra kết nối và danh sách tuyển thủ.</div>
            <div>02 &nbsp; Xác nhận sẵn sàng cùng trọng tài.</div>
            <div>03 &nbsp; Vào cấm / chọn khi có hiệu lệnh.</div>
          </div>
        </div>
      </section>
    </RoomShell>
  );
}

/* ==================== 12. BAN/PICK LIÊN QUÂN & VALORANT (/phong-cho/:id/ban-pick) ==================== */
export function MatchBanPickPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const match = useLobbyMatch(id);
  const gameMode =
    (searchParams.get('game') as 'lq' | 'valorant' | null) || match.game;

  const [timer, setTimer] = useState(24);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('TẤT CẢ');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);

  // Interactive draft log
  const [stepIdx, setStepIdx] = useState(0);
  const [bansA, setBansA] = useState<string[]>([]);
  const [picksA, setPicksA] = useState<string[]>([]);
  const [bansB, setBansB] = useState<string[]>([]);
  const [picksB, setPicksB] = useState<string[]>([]);

  const lqSequence = [
    { team: 'A', action: 'ban', label: 'CẤM TƯỚNG' },
    { team: 'B', action: 'ban', label: 'CẤM TƯỚNG' },
    { team: 'A', action: 'ban', label: 'CẤM TƯỚNG' },
    { team: 'B', action: 'ban', label: 'CẤM TƯỚNG' },
    { team: 'A', action: 'pick', label: 'CHỌN TƯỚNG CỦA BẠN' },
    { team: 'B', action: 'pick', label: 'CHỌN TƯỚNG CỦA BẠN' },
    { team: 'B', action: 'pick', label: 'CHỌN TƯỚNG CỦA BẠN' },
    { team: 'A', action: 'pick', label: 'CHỌN TƯỚNG CỦA BẠN' },
  ] as const;

  const valSequence = [
    { team: 'A', action: 'ban', label: 'CẤM BẢN ĐỒ' },
    { team: 'B', action: 'ban', label: 'CẤM BẢN ĐỒ' },
    { team: 'A', action: 'pick', label: 'CHỌN BẢN ĐỒ' },
    { team: 'B', action: 'pick', label: 'CHỌN BẢN ĐỒ' },
    { team: 'A', action: 'ban', label: 'CẤM BẢN ĐỒ' },
    { team: 'B', action: 'ban', label: 'CẤM BẢN ĐỒ' },
  ] as const;

  const seq = gameMode === 'valorant' ? valSequence : lqSequence;
  const currentStep = seq[stepIdx] || null;
  const activeTeamShort =
    currentStep?.team === 'B' ? match.teamBShort : match.teamAShort;

  useEffect(() => {
    const t = window.setInterval(() => {
      setTimer((s) => (s > 0 ? s - 1 : 24));
    }, 1000);
    return () => window.clearInterval(t);
  }, [stepIdx]);

  const usedNames = useMemo(
    () => new Set([...bansA, ...picksA, ...bansB, ...picksB]),
    [bansA, picksA, bansB, picksB]
  );

  const filteredHeroes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return LQ_HEROES.filter((h) => {
      if (roleFilter !== 'TẤT CẢ' && h.role.toUpperCase() !== roleFilter) return false;
      if (q && !h.name.toLowerCase().includes(q)) return false;
      return true;
    }).slice(0, 24);
  }, [search, roleFilter]);

  const handleConfirm = () => {
    if (!selectedId || !currentStep) return;
    const itemName =
      gameMode === 'valorant'
        ? VALORANT_MAPS.find((m) => m.id === selectedId)?.name
        : LQ_HEROES.find((h) => h.id === selectedId)?.name;
    if (!itemName || usedNames.has(itemName)) return;

    if (currentStep.team === 'A' && currentStep.action === 'ban') {
      setBansA((p) => [...p, itemName]);
    } else if (currentStep.team === 'A' && currentStep.action === 'pick') {
      setPicksA((p) => [...p, itemName]);
    } else if (currentStep.team === 'B' && currentStep.action === 'ban') {
      setBansB((p) => [...p, itemName]);
    } else {
      setPicksB((p) => [...p, itemName]);
    }
    setSelectedId(null);
    setStepIdx((i) => i + 1);
    setTimer(24);
  };

  return (
    <RoomShell roleLabel={`ĐỘI TRƯỞNG / ${match.teamAName.toUpperCase()}`}>
      {/* Page header (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
              TRUNG TÂM GIẢI ĐẤU / PHÒNG CHỜ
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchParams({ game: 'lq' })}
                className={`px-3 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
                  gameMode === 'lq'
                    ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                    : 'bg-[#212E3B] border-[#343434] text-[#A3ABB3]'
                }`}
              >
                LIÊN QUÂN
              </button>
              <button
                type="button"
                onClick={() => setSearchParams({ game: 'valorant' })}
                className={`px-3 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
                  gameMode === 'valorant'
                    ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                    : 'bg-[#212E3B] border-[#343434] text-[#A3ABB3]'
                }`}
              >
                VALORANT
              </button>
              <Link
                to={`/phong-cho/${match.id}`}
                className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9] ml-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> PHÒNG CHỜ
              </Link>
            </div>
          </div>

          <h1 className="font-anton text-[44px] sm:text-[56px] leading-[1.0] uppercase text-[#F9F9F9]">
            CẤM / CHỌN
          </h1>
          <p className="text-[15px] text-[#A3ABB3]">
            {gameMode === 'valorant' ? 'Valorant' : 'Liên Quân Mobile'} · {match.stageLabel} ·{' '}
            {match.boLabel}
          </p>
        </div>
      </section>

      {/* Main content (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-8">
          {/* Turn status */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                {currentStep ? `LƯỢT CỦA ĐỘI ${activeTeamShort}` : 'HOÀN TẤT CẤM / CHỌN'}
              </div>
              <h2 className="font-anton text-[32px] uppercase text-[#F9F9F9] mt-1">
                {currentStep ? currentStep.label : 'ĐÃ SẴN SÀNG VÀO TRẬN'}
              </h2>
            </div>

            <div className="bg-[#0F1923] border border-[#343434] px-6 py-4 text-center min-w-[160px]">
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                THỜI GIAN CÒN
              </div>
              <div className="font-anton text-[34px] leading-none text-[#F9F9F9] tabular-nums mt-1">
                00 : {String(timer).padStart(2, '0')}
              </div>
            </div>
          </div>

          {/* Pick slots */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-2">
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                ĐỘI A · {match.teamAShort}
              </div>
              <div className="text-[14px] text-[#A3ABB3]">
                {gameMode === 'valorant' ? 'ĐÃ CẤM' : 'CẤM'}:{' '}
                {bansA.length > 0 ? bansA.join(', ') : 'Chưa có'}
              </div>
              <div className="pub-ui font-bold text-[15px] text-[#F9F9F9]">
                ĐÃ CHỌN: {picksA.length > 0 ? picksA.join(', ') : 'CHỜ LỰA CHỌN'}
              </div>
            </div>

            <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-2">
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                ĐỘI B · {match.teamBShort}
              </div>
              <div className="text-[14px] text-[#A3ABB3]">
                {gameMode === 'valorant' ? 'ĐÃ CẤM' : 'CẤM'}:{' '}
                {bansB.length > 0 ? bansB.join(', ') : 'Chưa có'}
              </div>
              <div className="pub-ui font-bold text-[15px] text-[#F9F9F9]">
                ĐÃ CHỌN: {picksB.length > 0 ? picksB.join(', ') : 'CHỜ LỰA CHỌN'}
              </div>
            </div>
          </div>

          {/* Selection header + filters */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-anton text-[28px] uppercase text-[#F9F9F9]">
              {gameMode === 'valorant' ? 'BẢN ĐỒ THI ĐẤU' : 'DANH SÁCH TƯỚNG'}
            </h2>
            {gameMode === 'lq' && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#A3ABB3] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tìm tướng..."
                    className="bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none pl-8 pr-3 py-2 text-[12px] text-[#F9F9F9]"
                  />
                </div>
                {['TẤT CẢ', 'XẠ THỦ', 'PHÁP SƯ', 'ĐẤU SĨ', 'ĐỠ ĐÒN', 'TRỢ THỦ'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`px-3 py-2 text-[11px] font-bold uppercase border cursor-pointer ${
                      roleFilter === r
                        ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                        : 'bg-[#0F1923] border-[#343434] text-[#A3ABB3]'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selection grid */}
          {gameMode === 'valorant' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {VALORANT_MAPS.slice(0, 9).map((m) => {
                const used = usedNames.has(m.name);
                const selected = selectedId === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    disabled={used || !currentStep}
                    onClick={() => setSelectedId(m.id)}
                    className={`text-left bg-[#212E3B] border p-5 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      selected
                        ? 'border-[#FF4655] bg-[#2A3948]'
                        : 'border-[#343434] hover:border-[#F9F9F9]/50'
                    }`}
                  >
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                      BẢN ĐỒ
                    </div>
                    <div className="pub-ui font-bold text-[20px] text-[#F9F9F9] mt-1">
                      {m.name}
                    </div>
                    <div className="text-[13px] text-[#A3ABB3] mt-1">
                      {used ? 'Đã chọn / cấm' : 'Có thể chọn'}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredHeroes.map((h) => {
                const used = usedNames.has(h.name);
                const selected = selectedId === h.id;
                return (
                  <button
                    key={h.id}
                    type="button"
                    disabled={used || !currentStep}
                    onClick={() => setSelectedId(h.id)}
                    className={`text-left bg-[#212E3B] border p-4 flex items-center gap-3 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      selected
                        ? 'border-[#FF4655] bg-[#2A3948]'
                        : 'border-[#343434] hover:border-[#F9F9F9]/50'
                    }`}
                  >
                    {h.image && (
                      <img
                        src={h.image}
                        alt={h.name}
                        loading="lazy"
                        className="w-12 h-12 object-cover border border-[#343434] shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                        TƯỚNG
                      </div>
                      <div className="pub-ui font-bold text-[18px] text-[#F9F9F9] truncate">
                        {h.name}
                      </div>
                      <div className="text-[12px] text-[#A3ABB3]">{h.role}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Selection actions */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={!selectedId || !currentStep}
              onClick={handleConfirm}
              className="pub-btn-primary disabled:opacity-40"
            >
              {gameMode === 'valorant'
                ? currentStep?.action === 'pick'
                  ? 'XÁC NHẬN CHỌN BẢN ĐỒ'
                  : 'XÁC NHẬN CẤM'
                : 'XÁC NHẬN CHỌN TƯỚNG'}
            </button>
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className="pub-btn-secondary"
            >
              XEM QUY TẮC
            </button>
            <Link
              to={gameMode === 'valorant' ? '/valorant/control' : '/lq/control'}
              className="pub-btn-secondary ml-auto"
            >
              MỞ BẢNG ĐIỀU KHIỂN OBS →
            </Link>
          </div>

          {showRules && (
            <div className="bg-[#0F1923] border border-[#343434] p-5 text-[14px] text-[#A3ABB3] space-y-1">
              <div className="pub-ui font-bold text-[#F9F9F9] uppercase">Quy tắc Cấm / Chọn</div>
              <p>
                Mỗi lượt kéo dài 24 giây. Sau khi xác nhận, hệ thống tự chuyển sang lượt kế tiếp. Trọng tài có thể tạm dừng nếu xảy ra sự cố kết nối.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Support content (#0F1923) */}
      <section className="bg-[#0F1923]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-2">
          <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9]">
            THỨ TỰ LƯỢT
          </h2>
          <div className="text-[15px] text-[#F9F9F9]">
            {gameMode === 'valorant'
              ? 'Cấm bản đồ → Chọn bản đồ → Chọn phe → Xác nhận'
              : 'Cấm → Chọn → Xác nhận đội hình → Bắt đầu ván'}
          </div>
          <div className="text-[13px] text-[#A3ABB3]">
            Trọng tài có thể tạm dừng lượt nếu xảy ra sự cố kết nối.
          </div>
        </div>
      </section>
    </RoomShell>
  );
}
