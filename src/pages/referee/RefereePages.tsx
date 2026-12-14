import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { usePublicHubData } from '../../lib/publicHub';
import { formatTeamSource, isMatchCompleted } from '../../lib/football';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';

interface RefMatchItem {
  id: string;
  discipline: 'football' | 'esports';
  disciplineLabel: string;
  meta: string;
  homeName: string;
  homeShort: string;
  awayName: string;
  awayShort: string;
  homeScore: number;
  awayScore: number;
  status: string;
  statusText: string;
  refereeName: string;
}

function RefereeShell({
  refereeName,
  children,
}: {
  refereeName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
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
          <div className="flex items-center gap-4">
            <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hidden sm:inline">
              TRỌNG TÀI / {refereeName.toUpperCase()}
            </span>
            <Link
              to="/quan-tri"
              className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] hover:text-[#FF4655]"
            >
              QUẢN TRỊ →
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="bg-[#0F1923] border-t border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-8 flex flex-wrap items-center justify-between gap-4">
          <div className="pub-ui font-bold text-[15px] uppercase text-[#F9F9F9]">
            FIT CUP S3 / FIT ESPORT S2
          </div>
          <div className="text-[12px] text-[#A3ABB3]">
            Hệ thống điều khiển trọng tài · Khoa CNTT - NEU
          </div>
        </div>
      </footer>
    </div>
  );
}

function useAssignedMatches(): RefMatchItem[] {
  const { tournament, esportsSchedule } = usePublicHubData();

  return useMemo(() => {
    const teamById = new Map((tournament?.teams || []).map((t) => [t.id, t]));
    const venueById = new Map((tournament?.venues || []).map((v) => [v.id, v]));

    const footballItems: RefMatchItem[] = (tournament?.matches || [])
      .filter((m) => m.status === 'live' || !isMatchCompleted(m))
      .slice(0, 8)
      .map((m) => {
        const h = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
        const a = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
        const v = m.venueId ? venueById.get(m.venueId) : null;
        return {
          id: m.id,
          discipline: 'football',
          disciplineLabel: 'BÓNG ĐÁ',
          meta: `${m.time || '15:00'} · BÓNG ĐÁ · ${(v?.name || 'SÂN A').toUpperCase()}`,
          homeName: h?.name || formatTeamSource(m.homeSource),
          homeShort: h?.shortName || 'CNT',
          awayName: a?.name || formatTeamSource(m.awaySource),
          awayShort: a?.shortName || 'DTA',
          homeScore: m.score?.home ?? 0,
          awayScore: m.score?.away ?? 0,
          status: m.status,
          statusText: m.status === 'live' ? 'TRỰC TIẾP' : 'SẮP DIỄN RA',
          refereeName: m.referees?.main || 'Trần Hoàng Phúc',
        };
      });

    const isVal = Boolean(esportsSchedule?.gameLabel?.toLowerCase().includes('valorant'));
    const esportsItems: RefMatchItem[] = (esportsSchedule?.matches || [])
      .filter((m) => m.status !== 'done')
      .slice(0, 4)
      .map((m) => ({
        id: m.id,
        discipline: 'esports',
        disciplineLabel: isVal ? 'VALORANT' : 'LIÊN QUÂN',
        meta: `${m.boLabel || 'BO3'} · ${isVal ? 'VALORANT' : 'LIÊN QUÂN'} · TRỰC TUYẾN`,
        homeName: m.teamAName || 'Đội A',
        homeShort: (m.teamAName || 'A').slice(0, 3).toUpperCase(),
        awayName: m.teamBName || 'Đội B',
        awayShort: (m.teamBName || 'B').slice(0, 3).toUpperCase(),
        homeScore: m.scoreA ?? 0,
        awayScore: m.scoreB ?? 0,
        status: m.status,
        statusText: m.status === 'live' ? 'TRỰC TIẾP' : 'SẮP DIỄN RA',
        refereeName: 'Trần Hoàng Phúc',
      }));

    const combined = [...footballItems, ...esportsItems];
    if (combined.length > 0) return combined;

    return [
      {
        id: 'ref-demo-1',
        discipline: 'football',
        disciplineLabel: 'BÓNG ĐÁ',
        meta: '15:00 · BÓNG ĐÁ · SÂN A',
        homeName: 'Khoa CNTT',
        homeShort: 'CNT',
        awayName: 'CLB Điện tử',
        awayShort: 'DTA',
        homeScore: 1,
        awayScore: 0,
        status: 'live',
        statusText: 'TRỰC TIẾP · PHÚT 62',
        refereeName: 'Trần Hoàng Phúc',
      },
    ];
  }, [tournament, esportsSchedule]);
}

/* ==================== 13a. TRẬN ĐƯỢC PHÂN CÔNG (/trong-tai) ==================== */
export function RefereeMatchesPage() {
  const matches = useAssignedMatches();

  return (
    <RefereeShell refereeName="Trần Hoàng Phúc">
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-2">
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            TRỌNG TÀI / TRẦN HOÀNG PHÚC
          </div>
          <h1 className="font-anton text-[44px] sm:text-[56px] leading-[1.0] uppercase text-[#F9F9F9]">
            TRẬN ĐƯỢC PHÂN CÔNG
          </h1>
        </div>
      </section>

      <section className="bg-[#1A242E]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-4">
          {matches.map((m) => (
            <div
              key={m.id}
              className="bg-[#212E3B] border border-[#343434] p-6 sm:p-8 flex flex-wrap items-center justify-between gap-6"
            >
              <div className="space-y-2">
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  {m.meta}
                </div>
                <div className="pub-ui font-bold text-[24px] text-[#F9F9F9]">
                  {m.homeName}{' '}
                  <span className="text-[#FF4655] tabular-nums mx-2">
                    {m.status === 'live' ? `${m.homeScore} : ${m.awayScore}` : '—'}
                  </span>{' '}
                  {m.awayName}
                </div>
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                  {m.statusText}
                </div>
              </div>

              <Link to={`/trong-tai/${m.id}`} className="pub-btn-primary">
                ĐIỀU KHIỂN TRẬN ĐẤU
              </Link>
            </div>
          ))}
        </div>
      </section>
    </RefereeShell>
  );
}

/* ==================== 13. ĐIỀU KHIỂN TRỌNG TÀI (/trong-tai/:id) ==================== */
export function RefereeControlPage() {
  const { id } = useParams<{ id: string }>();
  const matches = useAssignedMatches();
  const activeMatch = matches.find((m) => m.id === id) || matches[0];
  const storeTournament = useFootballLeagueStore((s) => s.tournament);
  const saveMatchResult = useFootballLeagueStore((s) => s.saveMatchResult);

  const [homeScore, setHomeScore] = useState(activeMatch?.homeScore ?? 0);
  const [awayScore, setAwayScore] = useState(activeMatch?.awayScore ?? 0);
  const [seconds, setSeconds] = useState(62 * 60);
  const [running, setRunning] = useState(true);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [logs, setLogs] = useState<{ id: string; minute: number; text: string }[]>([
    { id: '1', minute: 62, text: 'Trận đấu đang diễn ra' },
    { id: '2', minute: 33, text: `Bàn thắng · ${activeMatch?.homeShort || 'CNT'}` },
  ]);

  useEffect(() => {
    setHomeScore(activeMatch?.homeScore ?? 0);
    setAwayScore(activeMatch?.awayScore ?? 0);
    setSubmitted(false);
    setConfirmEnd(false);
  }, [activeMatch?.id]);

  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [running]);

  const currentMinute = Math.floor(seconds / 60);
  const clockStr = `${String(currentMinute).padStart(2, '0')}:${String(seconds % 60).padStart(
    2,
    '0'
  )}`;

  const logGoal = (side: 'home' | 'away') => {
    if (side === 'home') setHomeScore((v) => v + 1);
    else setAwayScore((v) => v + 1);
    const short = side === 'home' ? activeMatch.homeShort : activeMatch.awayShort;
    setLogs((prev) => [
      { id: String(Date.now()), minute: currentMinute, text: `Bàn thắng · ${short}` },
      ...prev,
    ]);
  };

  const logCard = (side: 'home' | 'away') => {
    const short = side === 'home' ? activeMatch.homeShort : activeMatch.awayShort;
    setLogs((prev) => [
      { id: String(Date.now()), minute: currentMinute, text: `Thẻ vàng · ${short}` },
      ...prev,
    ]);
  };

  const handleFinishMatch = () => {
    if (activeMatch.discipline === 'football' && storeTournament) {
      const existing = storeTournament.matches.find((m) => m.id === activeMatch.id);
      if (existing) {
        saveMatchResult(
          activeMatch.id,
          {
            ...existing,
            status: 'finished',
            score: { home: homeScore, away: awayScore },
          },
          activeMatch.refereeName
        );
      }
    }
    setConfirmEnd(false);
    setSubmitted(true);
  };

  if (submitted) {
    return (
      <RefereeShell refereeName={activeMatch.refereeName}>
        <section className="bg-[#1A242E] py-16">
          <div className="max-w-2xl mx-auto px-4">
            <div className="bg-[#212E3B] border border-[#343434] p-8 space-y-5">
              <div className="flex items-center gap-3 text-[#3FB68B]">
                <CheckCircle2 className="w-7 h-7" />
                <h1 className="font-anton text-[32px] uppercase text-[#F9F9F9]">
                  ĐÃ GỬI BÁO CÁO
                </h1>
              </div>
              <p className="text-[15px] text-[#A3ABB3]">
                Kết quả trận {activeMatch.homeName} ({homeScore} : {awayScore}){' '}
                {activeMatch.awayName} đã được chuyển đến ban tổ chức.
              </p>
              <Link to="/trong-tai" className="pub-btn-primary inline-block">
                VỀ DANH SÁCH TRẬN
              </Link>
            </div>
          </div>
        </section>
      </RefereeShell>
    );
  }

  return (
    <RefereeShell refereeName={activeMatch.refereeName}>
      {/* Page header (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
              TRUNG TÂM GIẢI ĐẤU / TRỌNG TÀI
            </div>
            <Link
              to="/trong-tai"
              className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> DANH SÁCH TRẬN
            </Link>
          </div>
          <h1 className="font-anton text-[44px] sm:text-[56px] leading-[1.0] uppercase text-[#F9F9F9]">
            ĐIỀU KHIỂN TRỌNG TÀI
          </h1>
          <p className="text-[15px] text-[#A3ABB3]">
            Trận được phân công · {activeMatch.disciplineLabel}
          </p>
        </div>
      </section>

      {/* Main content (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
            {/* Match control */}
            <div className="bg-[#0F1923] border border-[#343434] p-6 sm:p-8 space-y-6">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  {activeMatch.meta}
                </span>
                <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                  ● TRỰC TIẾP
                </span>
              </div>

              <div className="font-anton text-[30px] uppercase text-[#F9F9F9]">
                {activeMatch.homeName} — {activeMatch.awayName}
              </div>

              {/* Score controls */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#1A242E] border border-[#343434] p-4 flex items-center justify-between gap-3">
                  <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                    {activeMatch.homeShort}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setHomeScore((v) => Math.max(0, v - 1))}
                      className="w-10 h-10 bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] text-[18px] font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="pub-ui font-bold text-[32px] tabular-nums w-8 text-center">
                      {homeScore}
                    </span>
                    <button
                      type="button"
                      onClick={() => setHomeScore((v) => v + 1)}
                      className="w-10 h-10 bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] text-[18px] font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="bg-[#1A242E] border border-[#343434] p-4 flex items-center justify-between gap-3">
                  <span className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                    {activeMatch.awayShort}
                  </span>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setAwayScore((v) => Math.max(0, v - 1))}
                      className="w-10 h-10 bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] text-[18px] font-bold cursor-pointer"
                    >
                      −
                    </button>
                    <span className="pub-ui font-bold text-[32px] tabular-nums w-8 text-center">
                      {awayScore}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAwayScore((v) => v + 1)}
                      className="w-10 h-10 bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] text-[18px] font-bold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Match clock */}
              <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#343434]">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    ĐỒNG HỒ TRẬN
                  </div>
                  <div className="font-anton text-[36px] leading-none text-[#F9F9F9] tabular-nums mt-1">
                    {clockStr}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRunning((r) => !r)}
                  className="pub-btn-secondary"
                >
                  {running ? 'TẠM DỪNG' : 'TIẾP TỤC'}
                </button>
              </div>

              {/* Event actions */}
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => logGoal('home')}
                  className="pub-btn-primary"
                >
                  GHI BÀN THẮNG ({activeMatch.homeShort})
                </button>
                <button
                  type="button"
                  onClick={() => logGoal('away')}
                  className="pub-btn-primary"
                >
                  GHI BÀN THẮNG ({activeMatch.awayShort})
                </button>
                <button
                  type="button"
                  onClick={() => logCard('home')}
                  className="pub-btn-secondary"
                >
                  GHI THẺ PHẠT
                </button>
              </div>
            </div>

            {/* Assigned matches sidebar */}
            <aside className="bg-[#212E3B] border border-[#343434] p-5 space-y-3">
              <h2 className="pub-ui font-bold text-[15px] uppercase text-[#F9F9F9]">
                TRẬN ĐƯỢC PHÂN CÔNG
              </h2>
              <div className="divide-y divide-[#343434]">
                {matches.map((m) => {
                  const isCurrent = m.id === activeMatch.id;
                  return (
                    <Link
                      key={m.id}
                      to={`/trong-tai/${m.id}`}
                      className="block py-3 space-y-1 hover:text-[#FF4655] transition"
                    >
                      <div className="pub-ui font-bold text-[15px] text-[#F9F9F9]">
                        {m.homeShort} — {m.awayShort}
                      </div>
                      <div className="text-[12px] text-[#A3ABB3]">{m.meta}</div>
                      {isCurrent && (
                        <span className="inline-block bg-[#0F1923] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#FF4655]">
                          ĐANG ĐIỀU KHIỂN
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            </aside>
          </div>

          {/* Match log */}
          <div className="space-y-3">
            <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9]">
              NHẬT KÝ TRẬN ĐẤU
            </h2>
            <div className="space-y-2">
              {logs.map((ev) => (
                <div
                  key={ev.id}
                  className="bg-[#212E3B] border border-[#343434] px-5 py-3.5 text-[15px] text-[#F9F9F9]"
                >
                  <span className="font-bold tabular-nums mr-3">{ev.minute}’</span>
                  <span>{ev.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setConfirmEnd(true)}
              className="pub-btn-secondary"
            >
              KẾT THÚC TRẬN ĐẤU
            </button>
          </div>
        </div>
      </section>

      {/* Support content / Confirmation */}
      <section className="bg-[#0F1923]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-3">
          <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9]">
            XÁC NHẬN KẾT THÚC
          </h2>
          <p className="text-[15px] text-[#A3ABB3] max-w-2xl">
            Kiểm tra tỷ số và sự kiện trước khi gửi báo cáo. Thao tác này cần xác nhận lần hai.
          </p>
        </div>
      </section>

      {/* Two-step confirmation Modal (5:790) */}
      {confirmEnd && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#0F1923] border border-[#343434] max-w-lg w-full p-6 sm:p-8 space-y-5">
            <h2 className="font-anton text-[28px] uppercase text-[#F9F9F9]">
              XÁC NHẬN KẾT THÚC
            </h2>
            <div className="pub-ui font-bold text-[20px] text-[#F9F9F9]">
              {activeMatch.homeName} &nbsp; {homeScore} : {awayScore} &nbsp; {activeMatch.awayName}
            </div>
            <p className="text-[14px] text-[#A3ABB3]">
              Sau khi gửi, báo cáo được chuyển đến ban tổ chức. Vui lòng kiểm tra tỷ số và nhật ký trận.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmEnd(false)}
                className="pub-btn-secondary"
              >
                QUAY LẠI
              </button>
              <button
                type="button"
                onClick={handleFinishMatch}
                className="pub-btn-primary"
              >
                XÁC NHẬN &amp; GỬI
              </button>
            </div>
          </div>
        </div>
      )}
    </RefereeShell>
  );
}
