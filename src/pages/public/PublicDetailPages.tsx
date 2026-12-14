import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Download,
  MapPin,
  Plus,
  Radio,
  Search,
  Shield,
  Trash2,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import PublicShell, {
  PublicStatusPill,
  useDisciplineFilter,
} from '../../components/public/PublicShell';
import {
  extractStreamHref,
  fetchPublicRegistrations,
  submitPublicRegistration,
  toEmbedStreamUrl,
  usePublicHubData,
  type PublicRegistration,
  type PublicRegistrationPlayer,
} from '../../lib/publicHub';
import {
  calculateStandings,
  formatTeamSource,
  isMatchCompleted,
} from '../../lib/football';
import { exportElementAsFanpagePng } from '../../lib/football/share';

function TeamCrest({
  name,
  shortName,
  logo,
  color,
  size = 'md',
}: {
  name: string;
  shortName?: string;
  logo?: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const cls =
    size === 'lg'
      ? 'w-14 h-14 text-base'
      : size === 'sm'
      ? 'w-7 h-7 text-[10px]'
      : 'w-10 h-10 text-xs';
  if (logo) {
    return (
      <img
        src={logo}
        alt={name}
        loading="lazy"
        className={`${cls} rounded object-contain bg-[#0F1923] border border-white/15 p-0.5 shrink-0`}
      />
    );
  }
  const badgeText = (shortName || name).toUpperCase().slice(0, 6);
  const badgeBoxCls =
    size === 'lg'
      ? badgeText.length > 3
        ? 'min-w-14 h-14 px-2.5 text-xs'
        : 'w-14 h-14 text-base'
      : size === 'sm'
      ? badgeText.length > 3
        ? 'min-w-7 h-7 px-1.5 text-[9px]'
        : 'w-7 h-7 text-[10px]'
      : badgeText.length > 3
      ? 'min-w-10 h-10 px-2 text-[10px]'
      : 'w-10 h-10 text-xs';
  return (
    <div
      className={`${badgeBoxCls} rounded flex items-center justify-center font-bold text-white shrink-0 border border-white/15 leading-none tracking-tight whitespace-nowrap overflow-hidden`}
      style={{ backgroundColor: color || '#2A3948' }}
    >
      {badgeText}
    </div>
  );
}

/* ==================== 05. DANH SÁCH ĐỘI TUYỂN (/doi-tuyen) ==================== */
export function PublicTeamsPage() {
  const data = usePublicHubData();
  const [discipline, setDiscipline] = useDisciplineFilter();
  const { tournament, esportsDraw, esportsKind } = data;
  const [query, setQuery] = useState('');
  const [groupFilter, setGroupFilter] = useState('all');
  const [approvedRegs, setApprovedRegs] = useState<PublicRegistration[]>([]);

  useEffect(() => {
    fetchPublicRegistrations().then((list) => {
      setApprovedRegs(list.filter((r) => r.status === 'approved'));
    });
  }, []);

  const showFootball = discipline === 'all' || discipline === 'football';
  const showValorant = discipline === 'all' || discipline === 'valorant';
  const showLq = discipline === 'all' || discipline === 'lq';

  const allGroups = useMemo(() => {
    const s = new Set<string>();
    (tournament?.teams || []).forEach((t) => t.groupId && s.add(t.groupId));
    return Array.from(s).sort();
  }, [tournament]);

  const standingMap = useMemo(() => {
    const map = new Map<string, { rank: number; played: number; points: number }>();
    if (!tournament) return map;
    const groups = allGroups.length ? allGroups : [''];
    groups.forEach((gid) => {
      const ids = (gid
        ? tournament.teams.filter((t) => t.groupId === gid)
        : tournament.teams
      ).map((t) => t.id);
      const rows = calculateStandings({
        teamIds: ids,
        teams: tournament.teams,
        matches: tournament.matches,
        rules: tournament.rules,
        groupId: gid || null,
      });
      rows.forEach((r) => map.set(r.teamId, { rank: r.rank, played: r.played, points: r.points }));
    });
    return map;
  }, [tournament, allGroups]);

  const footballTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (tournament?.teams || [])
      .filter((t) => (groupFilter === 'all' ? true : t.groupId === groupFilter))
      .filter(
        (t) =>
          !q ||
          t.name.toLowerCase().includes(q) ||
          t.shortName.toLowerCase().includes(q)
      );
  }, [tournament, query, groupFilter]);

  const valorantTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    const fromDraw =
      esportsKind === 'valorant'
        ? (esportsDraw?.poolTeams || []).map((t) => ({ id: t.id, name: t.name, logo: t.logo }))
        : [];
    const fromRegs = approvedRegs
      .filter((r) => r.discipline === 'valorant')
      .map((r) => ({ id: r.id, name: r.teamName, logo: r.logo }));
    return [...fromDraw, ...fromRegs].filter((t) => !q || t.name.toLowerCase().includes(q));
  }, [esportsDraw, esportsKind, approvedRegs, query]);

  const lqTeams = useMemo(() => {
    const q = query.trim().toLowerCase();
    const fromDraw =
      esportsKind === 'lq'
        ? (esportsDraw?.poolTeams || []).map((t) => ({ id: t.id, name: t.name, logo: t.logo }))
        : [];
    const fromRegs = approvedRegs
      .filter((r) => r.discipline === 'lq')
      .map((r) => ({ id: r.id, name: r.teamName, logo: r.logo }));
    return [...fromDraw, ...fromRegs].filter((t) => !q || t.name.toLowerCase().includes(q));
  }, [esportsDraw, esportsKind, approvedRegs, query]);

  return (
    <PublicShell data={data} pageTitle="Đội tuyển">
      {/* 1. Page header (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-5">
          <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
            TRUNG TÂM GIẢI ĐẤU / ĐỘI TUYỂN
          </div>
          <h1 className="font-anton text-[40px] sm:text-[52px] leading-[1.12] uppercase text-[#F9F9F9]">
            CÁC ĐỘI TUYỂN
          </h1>
          <p className="text-[14px] text-[#A3ABB3] max-w-2xl">
            Gặp gỡ các đội đang tranh tài tại FIT CUP S3 và FIT ESPORT S2.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-[#A3ABB3] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="TÌM TÊN ĐỘI HOẶC MÃ ĐỘI"
                className="w-full bg-[#1A242E] border border-[#343434] pl-10 pr-4 py-3.5 text-[12px] font-bold uppercase tracking-[0.06em] text-[#F9F9F9] placeholder-[#A3ABB3] focus:outline-none focus:border-[#FF4655]"
              />
            </div>
            {showFootball && (
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="bg-[#212E3B] border border-[#343434] px-4 py-3.5 text-[12px] font-bold uppercase tracking-[0.06em] text-[#F9F9F9]"
              >
                <option value="all">TẤT CẢ BẢNG</option>
                {allGroups.map((g) => (
                  <option key={g} value={g}>BẢNG {g}</option>
                ))}
              </select>
            )}
          </div>
        </div>
      </section>

      {/* 2. Primary content (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-anton text-[28px] uppercase text-[#F9F9F9]">
              {discipline === 'all'
                ? `TẤT CẢ ĐỘI TUYỂN (${footballTeams.length + valorantTeams.length + lqTeams.length})`
                : discipline === 'football'
                ? `BÓNG ĐÁ / ${footballTeams.length} ĐỘI`
                : discipline === 'valorant'
                ? `VALORANT / ${valorantTeams.length} ĐỘI`
                : `LIÊN QUÂN MOBILE / ${lqTeams.length} ĐỘI`}
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'all' as const, label: 'TẤT CẢ' },
                { key: 'football' as const, label: 'BÓNG ĐÁ' },
                { key: 'valorant' as const, label: 'VALORANT' },
                { key: 'lq' as const, label: 'LIÊN QUÂN MOBILE' },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setDiscipline(t.key)}
                  className={`px-4 py-2 text-[11px] font-bold uppercase tracking-[0.08em] transition cursor-pointer ${
                    discipline === t.key
                      ? 'bg-[#ECE8E1] text-[#0F1923]'
                      : 'bg-[#212E3B] border border-[#343434] text-[#F9F9F9] hover:border-[#FF4655]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {showFootball && tournament && (
            <div className="space-y-4">
              {discipline === 'all' && (
                <h3 className="font-anton text-[24px] uppercase text-[#3FB68B]">
                  BÓNG ĐÁ / {footballTeams.length} ĐỘI
                </h3>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {footballTeams.map((team) => {
                const count = tournament.players.filter((p) => p.teamId === team.id).length;
                const st = standingMap.get(team.id);
                return (
                  <Link
                    key={team.id}
                    to={`/doi-tuyen/${team.id}`}
                    className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] transition p-6 flex flex-col gap-5"
                  >
                    <div className="flex items-center gap-3.5">
                      <TeamCrest
                        name={team.name}
                        shortName={team.shortName}
                        logo={team.logo}
                        color={team.color}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="pub-ui font-bold text-[18px] text-[#F9F9F9] truncate">
                          {team.name}
                        </div>
                        <div className="text-[12px] text-[#A3ABB3]">
                          {team.shortName} {team.groupId ? `· Bảng ${team.groupId}` : ''} · {count} cầu thủ
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-[#343434] text-[12px]">
                      <div>
                        <span className="text-[#A3ABB3] uppercase mr-1.5">HẠNG:</span>
                        <span className="font-bold text-[#F9F9F9] tabular-nums">
                          {st ? `#${st.rank}` : '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#A3ABB3] uppercase mr-1.5">ĐÃ ĐẤU:</span>
                        <span className="font-bold text-[#F9F9F9] tabular-nums">
                          {st ? `${st.played} trận` : '0 trận'}
                        </span>
                      </div>
                    </div>

                    <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                      XEM HỒ SƠ →
                    </div>
                  </Link>
                );
              })}
              </div>
            </div>
          )}

          {showValorant && (
            <div className={`space-y-4 ${showFootball ? 'pt-4 border-t border-[#343434]' : ''}`}>
              {discipline === 'all' && (
                <h2 className="font-anton text-[26px] uppercase text-[#FF4655]">
                  VALORANT / {valorantTeams.length} ĐỘI
                </h2>
              )}
              {valorantTeams.length === 0 ? (
                <div className="bg-[#212E3B] border border-[#343434] p-6 text-[13px] text-[#A3ABB3]">
                  Chưa có đội Valorant được duyệt.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {valorantTeams.map((team) => (
                    <div
                      key={team.id}
                      className="bg-[#212E3B] border border-[#343434] p-6 flex items-center gap-3.5"
                    >
                      <TeamCrest name={team.name} logo={team.logo} size="md" />
                      <div className="min-w-0">
                        <div className="pub-ui font-bold text-[18px] text-[#F9F9F9] truncate">
                          {team.name}
                        </div>
                        <div className="text-[12px] font-bold text-[#FF4655] mt-0.5">VALORANT</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {showLq && (
            <div className={`space-y-4 ${showFootball || showValorant ? 'pt-4 border-t border-[#343434]' : ''}`}>
              {discipline === 'all' && (
                <h2 className="font-anton text-[26px] uppercase text-[#F59E0B]">
                  LIÊN QUÂN MOBILE / {lqTeams.length} ĐỘI
                </h2>
              )}
              {lqTeams.length === 0 ? (
                <div className="bg-[#212E3B] border border-[#343434] p-6 text-[13px] text-[#A3ABB3]">
                  Chưa có đội Liên Quân Mobile được duyệt.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {lqTeams.map((team) => (
                    <div
                      key={team.id}
                      className="bg-[#212E3B] border border-[#343434] p-6 flex items-center gap-3.5"
                    >
                      <TeamCrest name={team.name} logo={team.logo} size="md" />
                      <div className="min-w-0">
                        <div className="pub-ui font-bold text-[18px] text-[#F9F9F9] truncate">
                          {team.name}
                        </div>
                        <div className="text-[12px] font-bold text-[#F59E0B] mt-0.5">
                          LIÊN QUÂN MOBILE
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 3. Secondary content — Light Paper Band (#ECE8E1) */}
      <section className="bg-[#ECE8E1] text-[#0F1923]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 flex flex-wrap items-center justify-between gap-6">
          <div className="space-y-2">
            <h2 className="font-anton text-[32px] uppercase text-[#0F1923]">
              THAM GIA CÙNG ĐỘI CỦA BẠN
            </h2>
            <p className="text-[14px] text-[#0F1923]/80">
              Theo dõi lịch thi đấu và cổ vũ cho những tập thể đại diện cho khoa.
            </p>
          </div>
          <Link
            to="/lich-dau"
            className="bg-[#0F1923] hover:bg-[#1A242E] text-[#F9F9F9] px-6 py-4 text-[13px] font-bold uppercase tracking-[0.08em] transition"
          >
            XEM LỊCH THI ĐẤU →
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}

/* ==================== 06. HỒ SƠ ĐỘI TUYỂN (/doi-tuyen/:id) ==================== */
export function PublicTeamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const data = usePublicHubData();
  const { tournament } = data;

  const team = tournament?.teams.find((t) => t.id === id);
  const roster = useMemo(
    () =>
      (tournament?.players || [])
        .filter((p) => p.teamId === id)
        .sort((a, b) => a.shirtNumber - b.shirtNumber),
    [tournament, id]
  );

  const teamMatches = useMemo(
    () =>
      (tournament?.matches || []).filter(
        (m) => m.homeTeamId === id || m.awayTeamId === id
      ),
    [tournament, id]
  );

  const standingRow = useMemo(() => {
    if (!tournament || !team) return null;
    const groupTeamIds = (team.groupId
      ? tournament.teams.filter((t) => t.groupId === team.groupId)
      : tournament.teams
    ).map((t) => t.id);
    const rows = calculateStandings({
      teamIds: groupTeamIds,
      teams: tournament.teams,
      matches: tournament.matches,
      rules: tournament.rules,
      groupId: team.groupId ?? null,
    });
    return rows.find((r) => r.teamId === team.id) || null;
  }, [tournament, team]);

  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );
  const venueById = useMemo(
    () => new Map((tournament?.venues || []).map((v) => [v.id, v])),
    [tournament]
  );

  const featuredPlayer = useMemo(() => {
    if (!tournament || roster.length === 0) return null;
    const goalCount = new Map<string, number>();
    tournament.matches.forEach((m) => {
      m.events.forEach((ev) => {
        if (ev.playerId && (ev.type === 'goal' || ev.type === 'penaltyGoal')) {
          goalCount.set(ev.playerId, (goalCount.get(ev.playerId) || 0) + 1);
        }
      });
    });
    const sorted = roster
      .slice()
      .sort((a, b) => {
        const ga = goalCount.get(a.id) || 0;
        const gb = goalCount.get(b.id) || 0;
        if (gb !== ga) return gb - ga;
        if (a.isCaptain !== b.isCaptain) return a.isCaptain ? -1 : 1;
        return a.shirtNumber - b.shirtNumber;
      });
    const p = sorted[0];
    const completedCount = teamMatches.filter((m) => isMatchCompleted(m)).length;
    return {
      player: p,
      goals: goalCount.get(p.id) || 0,
      matches: completedCount,
    };
  }, [tournament, roster, teamMatches]);

  return (
    <PublicShell data={data} pageTitle={team ? team.name : 'Hồ sơ đội tuyển'}>
      {!team ? (
        <section className="bg-[#0F1923] min-h-[50vh]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-4">
            <Link
              to="/doi-tuyen"
              className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Danh sách đội
            </Link>
            <div className="bg-[#212E3B] border border-[#343434] p-8 text-center text-[14px] text-[#A3ABB3]">
              Không tìm thấy thông tin đội tuyển.
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* 1. Page header (#0F1923) */}
          <section className="bg-[#0F1923] border-b border-[#343434]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  ĐỘI TUYỂN / BÓNG ĐÁ {team.groupId ? `/ BẢNG ${team.groupId}` : ''}
                </div>
                <Link
                  to="/doi-tuyen"
                  className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> DANH SÁCH ĐỘI
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-6">
                <div
                  className="w-24 h-24 bg-[#212E3B] border border-[#343434] flex items-center justify-center shrink-0 overflow-hidden"
                  style={!team.logo && team.color ? { borderTopColor: team.color, borderTopWidth: 3 } : undefined}
                >
                  {team.logo ? (
                    <img src={team.logo} alt={team.name} className="w-full h-full object-contain p-2" />
                  ) : (
                    <span className="font-anton text-[32px] text-[#F9F9F9]">
                      {(team.shortName || team.name).slice(0, 3).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="space-y-1.5 min-w-0">
                  <h1 className="font-anton text-[40px] sm:text-[52px] leading-[1.02] uppercase text-[#F9F9F9]">
                    {team.name}
                  </h1>
                  <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    {tournament?.name || 'FIT CUP S3'} · {team.groupId ? `BẢNG ${team.groupId}` : 'VÒNG BẢNG'}
                  </div>
                  <p className="text-[15px] text-[#F9F9F9]/85 max-w-2xl">
                    Tập thể sinh viên thi đấu tại {tournament?.name || 'FIT CUP S3'} với tinh thần đoàn kết và kỷ luật.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-2 max-w-3xl">
                <div className="bg-[#1A242E] border border-[#343434] px-4 py-3">
                  <div className="font-anton text-[32px] leading-none text-[#F9F9F9] tabular-nums">
                    {standingRow ? String(standingRow.rank).padStart(2, '0') : '—'}
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mt-1.5">
                    HẠNG BẢNG
                  </div>
                </div>
                <div className="bg-[#1A242E] border border-[#343434] px-4 py-3">
                  <div className="font-anton text-[32px] leading-none text-[#F9F9F9] tabular-nums">
                    {standingRow ? standingRow.points : '0'}
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mt-1.5">
                    ĐIỂM
                  </div>
                </div>
                <div className="bg-[#1A242E] border border-[#343434] px-4 py-3">
                  <div className="font-anton text-[32px] leading-none text-[#F9F9F9] tabular-nums">
                    {standingRow ? `${standingRow.won}–${standingRow.drawn}–${standingRow.lost}` : '0–0–0'}
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mt-1.5">
                    THẮNG–HÒA–THUA
                  </div>
                </div>
                <div className="bg-[#1A242E] border border-[#343434] px-4 py-3">
                  <div className="font-anton text-[32px] leading-none text-[#F9F9F9] tabular-nums">
                    {standingRow
                      ? standingRow.goalDiff > 0
                        ? `+${standingRow.goalDiff}`
                        : standingRow.goalDiff
                      : '0'}
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mt-1.5">
                    HIỆU SỐ
                  </div>
                </div>
              </div>

              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                CHỈ TÍNH CÁC TRẬN ĐÃ KẾT THÚC
              </div>
            </div>
          </section>

          {/* 2. Primary content (#1A242E) — ĐỘI HÌNH THI ĐẤU */}
          <section className="bg-[#1A242E] border-b border-[#343434]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
              <div>
                <h2 className="font-anton text-[32px] uppercase text-[#F9F9F9]">
                  ĐỘI HÌNH THI ĐẤU
                </h2>
                <p className="text-[14px] text-[#A3ABB3] mt-1">
                  Danh sách tuyển thủ được đăng ký cho mùa giải ({roster.length} cầu thủ).
                </p>
              </div>

              {roster.length === 0 ? (
                <div className="bg-[#212E3B] border border-[#343434] p-8 text-center text-[13px] text-[#A3ABB3]">
                  Chưa có danh sách cầu thủ công khai.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {roster.map((p) => (
                    <Link
                      key={p.id}
                      to={`/tuyen-thu/${p.id}`}
                      className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] transition p-5 flex flex-col gap-3"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-anton text-[32px] leading-none text-[#F9F9F9] tabular-nums">
                          {String(p.shirtNumber).padStart(2, '0')}
                        </span>
                        <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                          SỐ ÁO
                        </span>
                      </div>
                      <div className="pub-ui font-bold text-[17px] text-[#F9F9F9] truncate">
                        {p.fullName}
                      </div>
                      <div className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#A3ABB3]">
                        {p.position || 'CẦU THỦ'}
                        {p.isCaptain ? ' · ĐỘI TRƯỞNG' : ''}
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* 3. Secondary content — Light Paper (#ECE8E1) */}
          <section className="bg-[#ECE8E1] text-[#0F1923]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-10">
              {featuredPlayer && (
                <Link
                  to={`/tuyen-thu/${featuredPlayer.player.id}`}
                  className="block bg-[#0F1923] text-[#F9F9F9] p-6 sm:p-8 border border-[#343434] hover:border-[#FF4655] transition"
                >
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    TUYỂN THỦ NỔI BẬT / HỒ SƠ
                  </div>
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-6">
                    <div>
                      <div className="font-anton text-[28px] sm:text-[34px] uppercase text-[#F9F9F9]">
                        {String(featuredPlayer.player.shirtNumber).padStart(2, '0')} / {featuredPlayer.player.fullName}
                      </div>
                      <div className="text-[14px] text-[#A3ABB3] mt-1">
                        {featuredPlayer.player.position || 'Cầu thủ'}
                        {featuredPlayer.player.isCaptain ? ' · Đội trưởng' : ''} · {team.name}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-8">
                      <div>
                        <div className="pub-ui font-bold text-[22px] text-[#F9F9F9] tabular-nums">
                          {String(featuredPlayer.goals).padStart(2, '0')}
                        </div>
                        <div className="text-[11px] font-bold uppercase text-[#A3ABB3]">BÀN THẮNG</div>
                      </div>
                      <div>
                        <div className="pub-ui font-bold text-[22px] text-[#F9F9F9] tabular-nums">
                          {String(featuredPlayer.matches).padStart(2, '0')}
                        </div>
                        <div className="text-[11px] font-bold uppercase text-[#A3ABB3]">TRẬN ĐÃ TÍNH</div>
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 text-[12px] text-[#A3ABB3]">
                    Số liệu tính từ các trận đã kết thúc.
                  </div>
                </Link>
              )}

              <div className="space-y-4">
                <div>
                  <h2 className="font-anton text-[32px] uppercase text-[#0F1923]">
                    LỊCH ĐẤU & KẾT QUẢ
                  </h2>
                  <p className="text-[14px] text-[#0F1923]/75 mt-1">
                    Hành trình của {team.name} tại giải đấu.
                  </p>
                </div>

                {teamMatches.length === 0 ? (
                  <div className="bg-[#212E3B] text-[#A3ABB3] p-6 text-[13px]">
                    Chưa có trận đấu nào được xếp cho đội.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {teamMatches.map((m) => {
                      const home = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
                      const away = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
                      const venue = m.venueId ? venueById.get(m.venueId) : null;
                      const done = isMatchCompleted(m);
                      return (
                        <Link
                          key={m.id}
                          to={`/tran/${m.id}`}
                          className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] transition p-5 flex flex-col gap-4 text-[#F9F9F9]"
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.06em]">
                            <span className="text-[#A3ABB3]">
                              {m.date || 'Chờ lịch'} · {venue?.name || m.code}
                            </span>
                            <span className={m.status === 'live' ? 'text-[#FF6B77]' : 'text-[#A3ABB3]'}>
                              {m.status === 'live'
                                ? 'TRỰC TIẾP'
                                : done
                                ? 'KẾT THÚC'
                                : 'SẮP DIỄN RA'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="pub-ui font-bold text-[16px] truncate">
                              {home?.shortName || home?.name || formatTeamSource(m.homeSource)}
                            </span>
                            <span className="font-anton text-[24px] text-[#F9F9F9] tabular-nums shrink-0">
                              {done || m.status === 'live'
                                ? `${m.score?.home ?? 0} : ${m.score?.away ?? 0}`
                                : '— : —'}
                            </span>
                            <span className="pub-ui font-bold text-[16px] truncate text-right">
                              {away?.shortName || away?.name || formatTeamSource(m.awaySource)}
                            </span>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                )}

                <Link
                  to="/lich-dau"
                  className="inline-block text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F1923] hover:text-[#FF4655] pt-2"
                >
                  XEM TOÀN BỘ LỊCH ĐỘI →
                </Link>
              </div>
            </div>
          </section>
        </>
      )}
    </PublicShell>
  );
}

/* ==================== 06b. HỒ SƠ TUYỂN THỦ (/tuyen-thu/:id) ==================== */
export function PublicPlayerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const data = usePublicHubData();
  const { tournament } = data;

  const player = tournament?.players.find((p) => p.id === id);
  const team = player ? tournament?.teams.find((t) => t.id === player.teamId) : null;
  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );

  const playerStats = useMemo(() => {
    if (!tournament || !player) {
      return {
        goals: 0,
        cards: 0,
        mvp: 0,
        matches: 0,
        recentMatches: [] as {
          matchId: string;
          date: string;
          groupId?: string | null;
          homeName: string;
          awayName: string;
          scoreText: string;
          summary: string;
        }[],
      };
    }
    let goals = 0;
    let cards = 0;
    let mvp = 0;
    const teamMatches = tournament.matches.filter(
      (m) => (m.homeTeamId === player.teamId || m.awayTeamId === player.teamId) && isMatchCompleted(m)
    );
    const recentMatches = teamMatches.slice(0, 6).map((m) => {
      const home = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
      const away = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
      const pEvents = m.events.filter((ev) => ev.playerId === player.id);
      const pGoals = pEvents.filter((e) => e.type === 'goal' || e.type === 'penaltyGoal').length;
      const pCards = pEvents.filter((e) => e.type === 'yellow' || e.type === 'red').length;
      const parts: string[] = [];
      if (pGoals > 0) parts.push(`${player.fullName} ghi ${pGoals} bàn`);
      if (pCards > 0) parts.push(`${pCards} thẻ`);
      if (m.mvpPlayerId === player.id) parts.push('MVP trận');
      parts.push('Kết thúc');
      return {
        matchId: m.id,
        date: m.date || 'Chờ lịch',
        groupId: m.groupId,
        homeName: home?.name || formatTeamSource(m.homeSource),
        awayName: away?.name || formatTeamSource(m.awaySource),
        scoreText: `${m.score?.home ?? 0} : ${m.score?.away ?? 0}`,
        summary: parts.join(' · '),
      };
    });

    tournament.matches.forEach((m) => {
      if (m.mvpPlayerId === player.id) mvp += 1;
      m.events.forEach((ev) => {
        if (ev.playerId !== player.id) return;
        if (ev.type === 'goal' || ev.type === 'penaltyGoal') goals += 1;
        if (ev.type === 'yellow' || ev.type === 'red') cards += 1;
      });
    });

    return { goals, cards, mvp, matches: teamMatches.length, recentMatches };
  }, [tournament, player, teamById]);

  return (
    <PublicShell data={data} pageTitle={player ? player.fullName : 'Hồ sơ tuyển thủ'}>
      {!player ? (
        <section className="bg-[#0F1923] min-h-[50vh]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12">
            <div className="bg-[#212E3B] border border-[#343434] p-8 text-center text-[14px] text-[#A3ABB3]">
              Không tìm thấy hồ sơ tuyển thủ.
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* 1. Player header (#0F1923) */}
          <section className="bg-[#0F1923] border-b border-[#343434]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-5">
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                ĐỘI TUYỂN / {team?.name.toUpperCase() || 'BÓNG ĐÁ'} / TUYỂN THỦ
              </div>

              <div className="flex flex-wrap items-center gap-6">
                {player.photo ? (
                  <img
                    src={player.photo}
                    alt={player.fullName}
                    className="w-24 h-24 object-cover border-2 border-[#FF4655] shrink-0"
                  />
                ) : (
                  <div className="font-anton text-[64px] leading-none text-[#F9F9F9] tabular-nums">
                    {String(player.shirtNumber).padStart(2, '0')}
                  </div>
                )}

                <div className="space-y-2">
                  <h1 className="font-anton text-[40px] sm:text-[52px] leading-[1.02] uppercase text-[#F9F9F9]">
                    {player.fullName}
                  </h1>
                  <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    {(player.position || 'CẦU THỦ').toUpperCase()}
                    {player.isCaptain ? ' · ĐỘI TRƯỞNG' : ''}
                    {team ? ` · ${team.name.toUpperCase()}` : ''}
                  </div>
                  <p className="text-[15px] text-[#F9F9F9]/85">
                    Tuyển thủ của {team?.name || 'đội'} tại {tournament?.name || 'FIT CUP S3'}.
                  </p>
                </div>
              </div>

              {team && (
                <div>
                  <Link
                    to={`/doi-tuyen/${team.id}`}
                    className="inline-block bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] px-5 py-3 text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] transition"
                  >
                    XEM HỒ SƠ ĐỘI →
                  </Link>
                </div>
              )}
            </div>
          </section>

          {/* 2. Player statistics (#1A242E) */}
          <section className="bg-[#1A242E] border-b border-[#343434]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
              <div>
                <h2 className="font-anton text-[30px] uppercase text-[#F9F9F9]">
                  THỐNG KÊ MÙA GIẢI
                </h2>
                <p className="text-[14px] text-[#A3ABB3] mt-1">
                  Chỉ tính các trận đã hoàn tất.
                </p>
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'TRẬN ĐÃ ĐẤU', value: String(playerStats.matches).padStart(2, '0') },
                  { label: 'BÀN THẮNG', value: String(playerStats.goals).padStart(2, '0') },
                  { label: 'THẺ PHẠT', value: String(playerStats.cards).padStart(2, '0') },
                  { label: 'MVP TRẬN', value: String(playerStats.mvp).padStart(2, '0') },
                ].map((s) => (
                  <div key={s.label} className="bg-[#212E3B] border border-[#343434] p-6">
                    <div className="font-anton text-[40px] leading-none text-[#F9F9F9] tabular-nums">
                      {s.value}
                    </div>
                    <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mt-2">
                      {s.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* 3. Recent matches — Light Paper (#ECE8E1) */}
          <section className="bg-[#ECE8E1] text-[#0F1923]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
              <h2 className="font-anton text-[30px] uppercase text-[#0F1923]">
                TRẬN ĐẤU GẦN ĐÂY
              </h2>
              {playerStats.recentMatches.length === 0 ? (
                <div className="bg-[#212E3B] text-[#A3ABB3] p-6 text-[13px]">
                  Chưa có trận đấu hoàn tất nào được ghi nhận.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {playerStats.recentMatches.map((rm) => (
                    <Link
                      key={rm.matchId}
                      to={`/tran/${rm.matchId}`}
                      className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] transition p-5 text-[#F9F9F9] space-y-2"
                    >
                      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                        {rm.date} · BÓNG ĐÁ {rm.groupId ? `· BẢNG ${rm.groupId}` : ''}
                      </div>
                      <div className="pub-ui font-bold text-[20px] text-[#F9F9F9]">
                        {rm.homeName} {rm.scoreText} {rm.awayName}
                      </div>
                      <div className="text-[13px] text-[#A3ABB3]">{rm.summary}</div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        </>
      )}
    </PublicShell>
  );
}

/* ==================== 07. CHI TIẾT TRẬN ĐẤU (/tran/:id) ==================== */
export function PublicMatchDetailPage() {
  const { id } = useParams<{ id: string }>();
  const data = usePublicHubData();
  const { tournament } = data;
  const cardRef = useRef<HTMLDivElement>(null);
  const [activeTab, setActiveTab] = useState<'events' | 'lineup' | 'h2h'>('events');

  const match = tournament?.matches.find((m) => m.id === id);
  const home = match?.homeTeamId ? tournament?.teams.find((t) => t.id === match.homeTeamId) : null;
  const away = match?.awayTeamId ? tournament?.teams.find((t) => t.id === match.awayTeamId) : null;
  const venue = match?.venueId ? tournament?.venues.find((v) => v.id === match.venueId) : null;
  const playerById = useMemo(
    () => new Map((tournament?.players || []).map((p) => [p.id, p])),
    [tournament]
  );

  const homeRoster = useMemo(
    () =>
      (tournament?.players || [])
        .filter((p) => p.teamId === match?.homeTeamId)
        .sort((a, b) => a.shirtNumber - b.shirtNumber),
    [tournament, match?.homeTeamId]
  );
  const awayRoster = useMemo(
    () =>
      (tournament?.players || [])
        .filter((p) => p.teamId === match?.awayTeamId)
        .sort((a, b) => a.shirtNumber - b.shirtNumber),
    [tournament, match?.awayTeamId]
  );

  const h2hMatches = useMemo(() => {
    if (!tournament || !match?.homeTeamId || !match?.awayTeamId) return [];
    return tournament.matches.filter(
      (m) =>
        m.id !== match.id &&
        isMatchCompleted(m) &&
        ((m.homeTeamId === match.homeTeamId && m.awayTeamId === match.awayTeamId) ||
          (m.homeTeamId === match.awayTeamId && m.awayTeamId === match.homeTeamId))
    );
  }, [tournament, match]);

  return (
    <PublicShell data={data} pageTitle={match ? `Trận ${match.code}` : 'Chi tiết trận đấu'}>
      {!match ? (
        <section className="bg-[#0F1923] min-h-[50vh]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-4">
            <Link
              to="/lich-dau"
              className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9]"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> LỊCH THI ĐẤU
            </Link>
            <div className="bg-[#212E3B] border border-[#343434] p-8 text-center text-[14px] text-[#A3ABB3]">
              Không tìm thấy trận đấu.
            </div>
          </div>
        </section>
      ) : (
        <div ref={cardRef}>
          {/* 1. Page header (#0F1923) */}
          <section className="bg-[#0F1923] border-b border-[#343434]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  LỊCH THI ĐẤU / BÓNG ĐÁ {match.groupId ? `/ BẢNG ${match.groupId}` : `/ ${match.code}`}
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      cardRef.current &&
                      exportElementAsFanpagePng(
                        cardRef.current,
                        '1080x1080',
                        `fitcup-${match.code}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] text-[#F9F9F9] text-[11px] font-bold uppercase tracking-[0.06em] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Xuất ảnh trận
                  </button>
                  <Link
                    to="/lich-dau"
                    className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9]"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> LỊCH THI ĐẤU
                  </Link>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <h1 className="font-anton text-[40px] sm:text-[52px] leading-[1.02] uppercase text-[#F9F9F9]">
                  CHI TIẾT TRẬN ĐẤU
                </h1>
                <PublicStatusPill
                  status={
                    match.status === 'live'
                      ? 'live'
                      : isMatchCompleted(match)
                      ? 'finished'
                      : 'upcoming'
                  }
                />
              </div>

              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                {match.date || 'Chờ lịch'} · {match.time || '—'} · {(venue?.name || 'SÂN ĐẤU').toUpperCase()}
              </div>

              {/* Scoreboard */}
              <div className="bg-[#1A242E] border border-[#343434] p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-[1fr_auto_1fr] items-center gap-6">
                <Link
                  to={home ? `/doi-tuyen/${home.id}` : '/doi-tuyen'}
                  className="flex flex-col items-center text-center gap-2 group"
                >
                  <TeamCrest
                    name={home?.name || '?'}
                    shortName={home?.shortName}
                    logo={home?.logo}
                    color={home?.color}
                    size="lg"
                  />
                  <div className="font-anton text-[30px] text-[#F9F9F9] group-hover:text-[#FF4655] transition">
                    {home?.shortName || '—'}
                  </div>
                  <div className="pub-ui font-bold text-[15px] text-[#F9F9F9]">
                    {home ? home.name : formatTeamSource(match.homeSource)}
                  </div>
                </Link>

                <div className="text-center px-4">
                  <div className="font-anton text-[52px] sm:text-[68px] leading-none text-[#F9F9F9] tabular-nums">
                    {isMatchCompleted(match) || match.status === 'live'
                      ? `${match.score?.home ?? 0} : ${match.score?.away ?? 0}`
                      : 'VS'}
                  </div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mt-2">
                    {match.status === 'live'
                      ? 'ĐANG DIỄN RA'
                      : isMatchCompleted(match)
                      ? 'ĐÃ KẾT THÚC'
                      : 'CHƯA THI ĐẤU'}
                  </div>
                  {match.penalties && (
                    <div className="text-[12px] font-bold text-[#FF6B77] mt-1 tabular-nums">
                      Luân lưu: {match.penalties.home} - {match.penalties.away}
                    </div>
                  )}
                </div>

                <Link
                  to={away ? `/doi-tuyen/${away.id}` : '/doi-tuyen'}
                  className="flex flex-col items-center text-center gap-2 group"
                >
                  <TeamCrest
                    name={away?.name || '?'}
                    shortName={away?.shortName}
                    logo={away?.logo}
                    color={away?.color}
                    size="lg"
                  />
                  <div className="font-anton text-[30px] text-[#F9F9F9] group-hover:text-[#FF4655] transition">
                    {away?.shortName || '—'}
                  </div>
                  <div className="pub-ui font-bold text-[15px] text-[#F9F9F9]">
                    {away ? away.name : formatTeamSource(match.awaySource)}
                  </div>
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Link to="/phat-song" className="pub-btn-primary">
                  XEM TRỰC TIẾP →
                </Link>
                <Link to="/lich-dau" className="pub-btn-secondary">
                  LỊCH ĐẤU
                </Link>
              </div>
            </div>
          </section>

          {/* 2. Primary content (#1A242E) */}
          <section className="bg-[#1A242E] border-b border-[#343434]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-10">
              {/* Match tabs */}
              <div className="flex items-center gap-6 border-b border-[#343434]">
                {[
                  { id: 'events' as const, label: 'DIỄN BIẾN' },
                  { id: 'lineup' as const, label: 'ĐỘI HÌNH' },
                  { id: 'h2h' as const, label: 'ĐỐI ĐẦU' },
                ].map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`pb-3 text-[12px] font-bold uppercase tracking-[0.08em] border-b-2 transition cursor-pointer ${
                      activeTab === t.id
                        ? 'border-[#FF4655] text-[#F9F9F9]'
                        : 'border-transparent text-[#A3ABB3] hover:text-[#F9F9F9]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {activeTab === 'events' && (
                <div className="space-y-4">
                  <h2 className="font-anton text-[32px] uppercase text-[#F9F9F9]">
                    DIỄN BIẾN TRẬN ĐẤU
                  </h2>
                  {match.events.length === 0 ? (
                    <div className="bg-[#212E3B] border border-[#343434] p-6 text-[13px] text-[#A3ABB3]">
                      Chưa có sự kiện nào được ghi nhận.
                    </div>
                  ) : (
                    <div className="bg-[#212E3B] border border-[#343434] divide-y divide-[#343434]">
                      {match.events
                        .slice()
                        .sort((a, b) => (b.minute ?? 0) - (a.minute ?? 0))
                        .map((ev) => {
                          const p = ev.playerId ? playerById.get(ev.playerId) : undefined;
                          const isHome = ev.teamId === match.homeTeamId;
                          const isGoal = ev.type === 'goal' || ev.type === 'penaltyGoal';
                          const typeLabel =
                            ev.type === 'goal'
                              ? 'BÀN THẮNG'
                              : ev.type === 'penaltyGoal'
                              ? 'PHẠT ĐỀN'
                              : ev.type === 'ownGoal'
                              ? 'PHẢN LƯỚI'
                              : ev.type === 'yellow'
                              ? 'THẺ VÀNG'
                              : ev.type === 'red'
                              ? 'THẺ ĐỎ'
                              : ev.type.toUpperCase();
                          return (
                            <div key={ev.id} className="p-4 sm:p-5 flex items-start gap-5">
                              <div className="font-anton text-[22px] leading-none text-[#F9F9F9] w-12 shrink-0 tabular-nums">
                                {ev.minute ?? 0}’
                              </div>
                              <div className="min-w-0">
                                <div
                                  className={`text-[12px] font-bold uppercase tracking-[0.08em] ${
                                    isGoal ? 'text-[#FF6B77]' : 'text-[#F9F9F9]'
                                  }`}
                                >
                                  {typeLabel}
                                </div>
                                <div className="text-[14px] text-[#A3ABB3] mt-0.5">
                                  {p ? p.fullName : 'Cầu thủ'} ·{' '}
                                  {isHome ? home?.name || 'Đội nhà' : away?.name || 'Đội khách'}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}

              {(activeTab === 'events' || activeTab === 'lineup') && (
                <div className="space-y-4">
                  <div>
                    <h2 className="font-anton text-[32px] uppercase text-[#F9F9F9]">
                      ĐỘI HÌNH XUẤT PHÁT
                    </h2>
                    <p className="text-[13px] text-[#A3ABB3] mt-1">
                      TM: Thủ môn · HV: Hậu vệ · TV: Tiền vệ · TĐ: Tiền đạo
                    </p>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {[
                      { team: home, source: match.homeSource, roster: homeRoster },
                      { team: away, source: match.awaySource, roster: awayRoster },
                    ].map((side, sIdx) => (
                      <div key={sIdx} className="bg-[#212E3B] border border-[#343434] p-6 space-y-3">
                        <div className="pub-ui font-bold text-[20px] text-[#F9F9F9] pb-3 border-b border-[#343434]">
                          {side.team ? `${side.team.name} · ${side.team.shortName}` : formatTeamSource(side.source)}
                        </div>
                        {side.roster.length === 0 ? (
                          <p className="text-[13px] text-[#A3ABB3]">Chưa có danh sách cầu thủ.</p>
                        ) : (
                          <div className="divide-y divide-[#343434]/60">
                            {side.roster.map((p) => (
                              <Link
                                key={p.id}
                                to={`/tuyen-thu/${p.id}`}
                                className="py-2.5 flex items-center justify-between gap-3 hover:text-[#FF4655] transition"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <span className="pub-ui font-bold text-[14px] text-[#A3ABB3] w-7 tabular-nums">
                                    {String(p.shirtNumber).padStart(2, '0')}
                                  </span>
                                  <span className="text-[14px] text-[#F9F9F9] truncate">
                                    {p.fullName}
                                  </span>
                                </div>
                                <span className="text-[12px] font-bold uppercase text-[#A3ABB3] shrink-0">
                                  {p.position || 'CT'}
                                </span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === 'h2h' && (
                <div className="space-y-4">
                  <h2 className="font-anton text-[32px] uppercase text-[#F9F9F9]">
                    LỊCH SỬ ĐỐI ĐẦU
                  </h2>
                  {h2hMatches.length === 0 ? (
                    <div className="bg-[#212E3B] border border-[#343434] p-6 text-[13px] text-[#A3ABB3]">
                      Hai đội chưa có trận đối đầu nào khác đã hoàn tất trong giải.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {h2hMatches.map((hm) => (
                        <Link
                          key={hm.id}
                          to={`/tran/${hm.id}`}
                          className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] p-5 flex items-center justify-between"
                        >
                          <span className="text-[13px] text-[#A3ABB3]">{hm.date} · {hm.code}</span>
                          <span className="font-anton text-[22px] text-[#F9F9F9] tabular-nums">
                            {hm.score?.home ?? 0} : {hm.score?.away ?? 0}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* 3. Secondary content — Light Paper (#ECE8E1) */}
          <section className="bg-[#ECE8E1] text-[#0F1923]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
              <h2 className="font-anton text-[32px] uppercase text-[#0F1923]">
                THÔNG TIN TRẬN ĐẤU
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-[#0F1923] border border-[#343434] p-6 text-[#F9F9F9] space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    ĐỐI ĐẦU
                  </div>
                  <div className="pub-ui font-bold text-[18px] text-[#F9F9F9]">
                    {h2hMatches.length === 0 ? 'Lần gặp đầu tiên' : `${h2hMatches.length} trận trước đó`}
                  </div>
                  <div className="text-[13px] text-[#A3ABB3]">
                    {h2hMatches.length === 0
                      ? 'Chưa có kết quả đối đầu trước đó trong giải.'
                      : 'Xem tab Đối đầu phía trên để biết chi tiết.'}
                  </div>
                </div>

                <div className="bg-[#0F1923] border border-[#343434] p-6 text-[#F9F9F9] space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    TRỌNG TÀI & MVP
                  </div>
                  <div className="pub-ui font-bold text-[18px] text-[#F9F9F9]">
                    {match.referees?.main || 'Ban Trọng tài FIT CUP'}
                  </div>
                  <div className="text-[13px] text-[#A3ABB3]">
                    {match.mvpPlayerId && playerById.get(match.mvpPlayerId)
                      ? `MVP: ${playerById.get(match.mvpPlayerId)!.fullName}`
                      : 'Trọng tài chính điều hành trận đấu'}
                  </div>
                </div>

                <div className="bg-[#0F1923] border border-[#343434] p-6 text-[#F9F9F9] space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    THEO DÕI TRỰC TIẾP
                  </div>
                  <div className="pub-ui font-bold text-[18px] text-[#F9F9F9]">
                    Kênh phát sóng của khoa
                  </div>
                  <div className="text-[13px] text-[#A3ABB3]">
                    {venue?.name || tournament?.venues?.[0]?.name || 'Chưa cập nhật sân'}
                  </div>
                </div>
              </div>

              <Link
                to="/phat-song"
                className="inline-block text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F1923] hover:text-[#FF4655]"
              >
                XEM LỊCH PHÁT SÓNG →
              </Link>
            </div>
          </section>
        </div>
      )}
    </PublicShell>
  );
}

/* ==================== 08. THÔNG TIN GIẢI (/thong-tin-giai) ==================== */
export function PublicInfoPage() {
  const data = usePublicHubData();
  const { hubConfig } = data;

  return (
    <PublicShell data={data} pageTitle="Thông tin giải đấu">
      {/* 1. Page introduction (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
            FIT CUP S3 / FIT ESPORT S2
          </div>
          <h1 className="font-anton text-[48px] sm:text-[60px] leading-[1.0] uppercase text-[#F9F9F9]">
            THÔNG TIN GIẢI
          </h1>
          <p className="text-[16px] text-[#F9F9F9]/85 max-w-2xl">
            Một mùa giải, ba bộ môn và một cộng đồng cùng tranh tài.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-2 max-w-3xl">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                THỜI GIAN
              </div>
              <div className="text-[14px] font-semibold text-[#F9F9F9] mt-1">
                {hubConfig.seasonBadge || '22/11/2026 – 07/01/2027'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                ĐỊA ĐIỂM
              </div>
              <div className="text-[14px] font-semibold text-[#F9F9F9] mt-1">
                {hubConfig.venueSummary || 'Khu thể thao & trực tuyến'}
              </div>
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                BỘ MÔN
              </div>
              <div className="text-[14px] font-semibold text-[#F9F9F9] mt-1">
                Bóng đá · Valorant · Liên Quân
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            <Link to="/dang-ky" className="pub-btn-primary">
              ĐĂNG KÝ ĐỘI NGAY →
            </Link>
            <Link to="/dang-ky/cho-duyet" className="pub-btn-secondary">
              TRA CỨU HỒ SƠ ĐĂNG KÝ
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Primary content (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-12">
          <div className="space-y-4">
            <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
              01 / TỔNG QUAN
            </div>
            <h2 className="font-anton text-[36px] sm:text-[44px] leading-[1.05] uppercase text-[#F9F9F9]">
              CÙNG TRANH TÀI, CÙNG KẾT NỐI
            </h2>
            <p className="text-[15px] text-[#F9F9F9]/85 max-w-3xl leading-relaxed">
              {hubConfig.heroSubheadline ||
                'FIT CUP S3 và FIT ESPORT S2 là sân chơi do khoa tổ chức, kết nối các đội sinh viên qua những trận cầu và trận đấu thể thao điện tử.'}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  01 / BÓNG ĐÁ
                </div>
                <div className="font-anton text-[26px] uppercase text-[#F9F9F9]">
                  FIT CUP S3
                </div>
                <p className="text-[14px] text-[#F9F9F9]/80">
                  {hubConfig.formatSummary ||
                    'Các đội thi đấu vòng bảng tính điểm, sau đó bước vào vòng loại trực tiếp.'}
                </p>
              </div>
              <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  02 / THỂ THAO ĐIỆN TỬ
                </div>
                <div className="font-anton text-[26px] uppercase text-[#F9F9F9]">
                  FIT ESPORT S2
                </div>
                <p className="text-[14px] text-[#F9F9F9]/80">
                  Valorant và Liên Quân Mobile có lịch thi đấu, phòng chờ ban/pick và bảng xếp hạng riêng.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
              02 / THỂ THỨC
            </div>
            <h2 className="font-anton text-[36px] sm:text-[44px] leading-[1.05] uppercase text-[#F9F9F9]">
              HÀNH TRÌNH ĐẾN CHUNG KẾT
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 pt-2">
              {hubConfig.timeline.map((step, i) => (
                <div
                  key={step.id}
                  className={`p-5 border space-y-1.5 ${
                    step.status === 'active'
                      ? 'bg-[#212E3B] border-[#FF4655]'
                      : 'bg-[#212E3B] border-[#343434]'
                  }`}
                >
                  <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655] tabular-nums">
                    {String(i + 1).padStart(2, '0')}
                  </div>
                  <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                    {step.title}
                  </div>
                  <div className="text-[13px] text-[#A3ABB3]">{step.dateLabel}</div>
                  {step.description && (
                    <p className="text-[13px] text-[#A3ABB3] pt-1">{step.description}</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="bg-[#0F1923] border border-[#343434] p-6 sm:p-8 space-y-3">
            <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9]">
              QUY ĐỊNH CẦN BIẾT
            </h2>
            <p className="text-[14px] text-[#F9F9F9]/85 leading-relaxed whitespace-pre-line">
              {hubConfig.rulesSummary}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Supporting content — Light Paper (#ECE8E1) */}
      <section className="bg-[#ECE8E1] text-[#0F1923]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-10">
          <div className="space-y-4">
            <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F1923]">
              03 / THÔNG TIN THAM DỰ
            </div>
            <h2 className="font-anton text-[36px] sm:text-[44px] leading-[1.05] uppercase text-[#0F1923]">
              ĐỊA ĐIỂM & GIẢI THƯỞNG
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="bg-[#0F1923] p-6 text-[#F9F9F9] space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  ĐỊA ĐIỂM
                </div>
                <div className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                  {hubConfig.venueSummary || 'Khu thể thao của trường'}
                </div>
                <p className="text-[13px] text-[#A3ABB3]">
                  Các trận bóng đá diễn ra tại sân của trường; các bộ môn điện tử thi đấu trực tuyến.
                </p>
              </div>
              <div className="bg-[#0F1923] p-6 text-[#F9F9F9] space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  GIẢI THƯỞNG
                </div>
                <div className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                  {hubConfig.prizePool}
                </div>
                <p className="text-[13px] text-[#A3ABB3]">
                  Tổng giá trị giải thưởng dự kiến cho các bộ môn trong mùa giải.
                </p>
              </div>
              <div className="bg-[#0F1923] p-6 text-[#F9F9F9] space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  BAN TỔ CHỨC
                </div>
                <div className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                  Khoa Công nghệ thông tin · NEU
                </div>
                <p className="text-[13px] text-[#A3ABB3]">
                  Liên hệ ban tổ chức để được hỗ trợ về lịch đấu và thể lệ.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <h2 className="font-anton text-[28px] uppercase text-[#0F1923]">
              CÂU HỎI THƯỜNG GẶP
            </h2>
            <div className="divide-y divide-[#343434]/30 border-t border-b border-[#343434]/30">
              {[
                {
                  q: 'Khán giả xem trận đấu ở đâu?',
                  a: 'Theo dõi trực tiếp tại sân thi đấu hoặc trên trang Phát sóng trực tiếp của hệ thống.',
                },
                {
                  q: 'Làm sao biết lịch thi đấu thay đổi?',
                  a: 'Lịch thi đấu và trạng thái trận được cập nhật liên tục trên trang Lịch thi đấu.',
                },
                {
                  q: 'Đội tuyển đăng ký tham gia như thế nào?',
                  a: 'Truy cập mục Đăng ký đội để điền thông tin đội và danh sách thành viên gửi BTC duyệt.',
                },
              ].map((faq) => (
                <div key={faq.q} className="py-4 space-y-1">
                  <div className="pub-ui font-bold text-[16px] text-[#0F1923]">{faq.q}</div>
                  <p className="text-[14px] text-[#0F1923]/80">{faq.a}</p>
                </div>
              ))}
            </div>
            <div className="pt-2">
              <Link
                to="/lich-dau"
                className="inline-block bg-[#0F1923] hover:bg-[#1A242E] text-[#F9F9F9] px-6 py-4 text-[12px] font-bold uppercase tracking-[0.08em] transition"
              >
                XEM LỊCH THI ĐẤU →
              </Link>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

/* ==================== 09. PHÁT SÓNG TRỰC TIẾP (/phat-song) ==================== */
export function PublicBroadcastPage() {
  const data = usePublicHubData();
  const { hubConfig, esportsSchedule, esportsKind, lqLive, valLive, sheetMatches } = data;
  const embedUrl = toEmbedStreamUrl(hubConfig.livestreamUrl);
  const externalStreamUrl = extractStreamHref(hubConfig.livestreamUrl);

  const esportsSheetQueue = useMemo(
    () =>
      (sheetMatches || []).filter(
        (m) =>
          (m.discipline === 'lq' || m.discipline === 'valorant') &&
          m.visible &&
          m.status !== 'Kết thúc'
      ),
    [sheetMatches]
  );

  const liveEsports = (esportsSchedule?.matches || []).filter((m) => m.status === 'live');
  const upcomingEsports = (esportsSchedule?.matches || []).filter(
    (m) => m.status !== 'live' && m.status !== 'done'
  );

  const activeRoomLive = valLive || lqLive;
  const featuredEsports = liveEsports[0] || upcomingEsports[0];
  const featuredSheet = esportsSheetQueue[0];

  const hasAnyLive = Boolean(
    hubConfig.isLiveStreamActive || liveEsports.length > 0 || activeRoomLive
  );

  const featuredTitle = activeRoomLive
    ? `${activeRoomLive.teamAName} ${activeRoomLive.scoreA} : ${activeRoomLive.scoreB} ${activeRoomLive.teamBName}`
    : featuredEsports
    ? `${featuredEsports.teamAName} ${
        featuredEsports.status === 'live'
          ? `${featuredEsports.scoreA} : ${featuredEsports.scoreB}`
          : 'VS'
      } ${featuredEsports.teamBName}`
    : featuredSheet
    ? `${featuredSheet.team1} VS ${featuredSheet.team2}`
    : hubConfig.livestreamTitle || 'KÊNH PHÁT SÓNG ESPORTS';

  const featuredMeta = activeRoomLive
    ? `${valLive ? 'Valorant' : 'Liên Quân Mobile'} · Đang mở phòng Ban/Pick`
    : featuredEsports
    ? `${esportsKind === 'valorant' ? 'Valorant' : 'Liên Quân Mobile'} · ${
        featuredEsports.boLabel || 'BO3'
      }`
    : featuredSheet
    ? `${featuredSheet.discipline === 'valorant' ? 'Valorant' : 'Liên Quân Mobile'} · ${
        featuredSheet.matchLabel
      }${featuredSheet.matchTime ? ` · ${featuredSheet.matchTime}` : ''}`
    : hubConfig.livestreamChannel || 'FIT NEU Esports';

  return (
    <PublicShell data={data} pageTitle="Phát sóng trực tiếp">
      {/* 1. Page introduction (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-3">
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
            FIT ESPORT S2 · LIÊN QUÂN MOBILE &amp; VALORANT
          </div>
          <h1 className="font-anton text-[48px] sm:text-[60px] leading-[1.0] uppercase text-[#F9F9F9]">
            PHÁT SÓNG TRỰC TIẾP ESPORTS
          </h1>
          <p className="text-[16px] text-[#F9F9F9]/85 max-w-2xl">
            Theo dõi trực tiếp các trận đấu Valorant và Liên Quân Mobile được nhúng trực tiếp ngay trên trang web.
          </p>
        </div>
      </section>

      {/* 2. Primary content (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-10">
          {/* Featured broadcast */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
            <div className="bg-[#0F1923] border border-[#343434] overflow-hidden">
              {embedUrl ? (
                <div className="aspect-video w-full">
                  <iframe
                    src={embedUrl}
                    title="Livestream FIT ESPORT"
                    className="w-full h-full border-0"
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                </div>
              ) : (
                <div className="aspect-video w-full flex flex-col items-center justify-center p-6 text-center space-y-3">
                  <div className="font-anton text-[40px] text-[#ECE8E1]">▶</div>
                  <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                    KHUNG PHÁT SÓNG TRỰC TIẾP ESPORTS
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                ● {hasAnyLive ? 'ĐANG TRỰC TIẾP' : 'KÊNH ESPORTS CHÍNH THỨC'}
              </div>
              <h2 className="font-anton text-[28px] uppercase text-[#F9F9F9] leading-tight">
                {featuredTitle}
              </h2>
              <div className="text-[13px] text-[#A3ABB3]">{featuredMeta}</div>
              <p className="text-[14px] text-[#F9F9F9]/85">
                {hubConfig.livestreamTitle || 'Theo dõi diễn biến trực tiếp các trận đấu Valorant & Liên Quân Mobile.'}
              </p>
              {externalStreamUrl ? (
                <a
                  href={externalStreamUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="pub-btn-primary w-full text-center block"
                >
                  MỞ KÊNH PHÁT SÓNG
                </a>
              ) : (
                <Link to="/lich-dau?bo-mon=valorant" className="pub-btn-primary w-full text-center block">
                  XEM LỊCH ESPORTS
                </Link>
              )}
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                {hubConfig.livestreamChannel || 'FIT NEU ESPORTS · TIẾNG VIỆT'}
              </div>
            </div>
          </div>

          {/* Broadcast queue — Esports only */}
          <div className="space-y-4">
            <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9]">
              CÁC TRẬN ESPORTS ĐANG VÀ SẮP PHÁT SÓNG
            </h2>
            {liveEsports.length === 0 && upcomingEsports.length === 0 && esportsSheetQueue.length === 0 ? (
              <div className="bg-[#212E3B] border border-[#343434] p-6 text-[13px] text-[#A3ABB3]">
                Hiện chưa có trận Esports nào trong hàng đợi phát sóng.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {liveEsports.map((m) => (
                  <div
                    key={m.id}
                    className="bg-[#212E3B] border border-[#FF4655]/60 p-5 space-y-2"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                      {esportsKind === 'valorant' ? 'VALORANT' : 'LIÊN QUÂN MOBILE'} · {m.boLabel || 'BO3'}
                    </div>
                    <div className="pub-ui font-bold text-[18px] text-[#F9F9F9]">
                      {m.teamAName} {m.scoreA} : {m.scoreB} {m.teamBName}
                    </div>
                    <div className="text-[13px] text-[#A3ABB3]">Đang thi đấu · Kênh Esports</div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                      TRỰC TIẾP
                    </div>
                  </div>
                ))}
                {upcomingEsports.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="bg-[#212E3B] border border-[#343434] p-5 space-y-2"
                  >
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                      {esportsKind === 'valorant' ? 'VALORANT' : 'LIÊN QUÂN MOBILE'} · {m.boLabel || 'BO3'}
                    </div>
                    <div className="pub-ui font-bold text-[18px] text-[#F9F9F9]">
                      {m.teamAName} vs {m.teamBName}
                    </div>
                    <div className="text-[13px] text-[#A3ABB3]">
                      {m.status === 'next' ? 'Tiếp theo' : 'Sắp diễn ra'} · Kênh Esports
                    </div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5AA9E6]">
                      SẮP DIỄN RA
                    </div>
                  </div>
                ))}
                {liveEsports.length === 0 &&
                  upcomingEsports.length === 0 &&
                  esportsSheetQueue.slice(0, 6).map((m) => (
                    <Link
                      key={m.id}
                      to={`/lich-dau?bo-mon=${m.discipline === 'lq' ? 'lien-quan' : 'valorant'}`}
                      className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] p-5 space-y-2"
                    >
                      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                        {m.discipline === 'valorant' ? 'VALORANT' : 'LIÊN QUÂN MOBILE'} · {m.matchLabel}
                      </div>
                      <div className="pub-ui font-bold text-[18px] text-[#F9F9F9]">
                        {m.team1} vs {m.team2}
                      </div>
                      <div className="text-[13px] text-[#A3ABB3]">
                        {m.matchDate || 'Chưa chốt ngày'} · {m.matchTime || 'Chưa chốt giờ'}
                      </div>
                      <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#5AA9E6]">
                        {m.status === 'Đang diễn ra' ? 'TRỰC TIẾP' : 'SẮP DIỄN RA'}
                      </div>
                    </Link>
                  ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 3. Supporting content — Light Paper (#ECE8E1) */}
      <section className="bg-[#ECE8E1] text-[#0F1923]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
          <div>
            <h2 className="font-anton text-[36px] uppercase text-[#0F1923]">
              LỊCH LÊN SÓNG ESPORTS
            </h2>
            <p className="text-[14px] text-[#0F1923]/75 mt-1">
              Giờ Việt Nam (GMT+7) · Valorant &amp; Liên Quân Mobile
            </p>
          </div>

          <div className="divide-y divide-[#343434]/30 border-t border-b border-[#343434]/30">
            {esportsSheetQueue.length === 0 && liveEsports.length === 0 && upcomingEsports.length === 0 ? (
              <div className="py-6 text-[14px] text-[#0F1923]/75">
                Chưa có lịch lên sóng Esports được cập nhật.
              </div>
            ) : (
              (esportsSheetQueue.length > 0
                ? esportsSheetQueue.slice(0, 6).map((m) => (
                    <Link
                      key={m.id}
                      to={`/lich-dau?bo-mon=${m.discipline === 'lq' ? 'lien-quan' : 'valorant'}`}
                      className="py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#0F1923]/5 px-2 transition"
                    >
                      <div className="flex items-center gap-6">
                        <span className="pub-ui font-bold text-[18px] text-[#0F1923] w-20 tabular-nums">
                          {m.matchTime || '—'}
                        </span>
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0F1923]/70">
                            {m.discipline === 'valorant' ? 'VALORANT' : 'LIÊN QUÂN MOBILE'} · {m.matchDate || 'Chưa chốt ngày'}
                          </div>
                          <div className="text-[15px] font-semibold text-[#0F1923]">
                            {m.team1} — {m.team2}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0F1923]">
                        {m.status === 'Đang diễn ra' ? 'ĐANG PHÁT' : 'SẮP PHÁT'}
                      </span>
                    </Link>
                  ))
                : [...liveEsports, ...upcomingEsports].slice(0, 6).map((m) => (
                    <Link
                      key={m.id}
                      to={`/lich-dau?bo-mon=${esportsKind === 'lq' ? 'lien-quan' : 'valorant'}`}
                      className="py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[#0F1923]/5 px-2 transition"
                    >
                      <div className="flex items-center gap-6">
                        <span className="pub-ui font-bold text-[18px] text-[#0F1923] w-20 tabular-nums">
                          {m.status === 'live' ? 'LIVE' : '—'}
                        </span>
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0F1923]/70">
                            {esportsKind === 'valorant' ? 'VALORANT' : 'LIÊN QUÂN MOBILE'} · {m.boLabel || 'BO3'}
                          </div>
                          <div className="text-[15px] font-semibold text-[#0F1923]">
                            {m.teamAName} — {m.teamBName}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#0F1923]">
                        {m.status === 'live' ? 'ĐANG PHÁT' : 'SẮP PHÁT'}
                      </span>
                    </Link>
                  )))
            )}
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

/* ==================== 10. ĐĂNG KÝ ĐỘI (/dang-ky) ==================== */
export function PublicRegisterPage() {
  const data = usePublicHubData();
  const navigate = useNavigate();

  const [discipline, setDiscipline] = useState<'football' | 'lq' | 'valorant'>('football');
  const [teamName, setTeamName] = useState('');
  const [shortName, setShortName] = useState('');
  const [color, setColor] = useState('#FF4655');
  const [unitName, setUnitName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [players, setPlayers] = useState<PublicRegistrationPlayer[]>([
    { id: '1', fullName: '', shirtNumber: 10, position: 'Đội trưởng', studentId: '', className: '', inGameId: '', isCaptain: true },
    { id: '2', fullName: '', shirtNumber: 7, position: '', studentId: '', className: '', inGameId: '' },
  ]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const addPlayerRow = () => {
    setPlayers((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        fullName: '',
        shirtNumber: prev.length + 1,
        position: '',
        studentId: '',
        className: '',
        inGameId: '',
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmed) {
      setError('Vui lòng xác nhận thông tin chính xác và đồng ý với thể lệ giải đấu.');
      return;
    }
    setError(null);
    setSubmitting(true);
    const res = await submitPublicRegistration({
      discipline,
      teamName,
      shortName,
      color,
      unitName,
      contactName,
      contactPhone,
      contactEmail,
      notes,
      players,
    });
    setSubmitting(false);
    if (!res.ok || !res.registration) {
      setError(res.error || 'Không thể gửi đăng ký');
      return;
    }
    navigate(`/dang-ky/cho-duyet?code=${encodeURIComponent(res.registration.trackingCode)}`);
  };

  return (
    <PublicShell data={data} pageTitle="Đăng ký đội">
      {/* 1. Page introduction (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-2">
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                FIT CUP S3 / FIT ESPORT S2
              </div>
              <h1 className="font-anton text-[48px] sm:text-[60px] leading-[1.0] uppercase text-[#F9F9F9]">
                ĐĂNG KÝ ĐỘI
              </h1>
              <p className="text-[16px] text-[#F9F9F9]/85 max-w-2xl">
                Hoàn thành thông tin đội và danh sách tuyển thủ để gửi hồ sơ cho ban tổ chức.
              </p>
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] pt-1">
                THỜI GIAN ĐĂNG KÝ · 22–28/11/2026
              </div>
            </div>
            <Link
              to="/dang-ky/cho-duyet"
              className="pub-btn-secondary"
            >
              TRA CỨU HỒ SƠ ĐÃ NỘP →
            </Link>
          </div>

          {/* Registration stepper */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="bg-[#2A3948] border border-[#343434] px-5 py-4 flex items-center gap-4">
              <span className="pub-ui font-bold text-[18px] text-[#FF4655]">01</span>
              <div>
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                  THÔNG TIN ĐỘI
                </div>
                <div className="text-[12px] text-[#A3ABB3]">Nhập thông tin cơ bản</div>
              </div>
            </div>
            <div className="bg-[#212E3B] border border-[#343434] px-5 py-4 flex items-center gap-4">
              <span className="pub-ui font-bold text-[18px] text-[#A3ABB3]">02</span>
              <div>
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                  DANH SÁCH
                </div>
                <div className="text-[12px] text-[#A3ABB3]">Thêm tuyển thủ</div>
              </div>
            </div>
            <div className="bg-[#212E3B] border border-[#343434] px-5 py-4 flex items-center gap-4">
              <span className="pub-ui font-bold text-[18px] text-[#A3ABB3]">03</span>
              <div>
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                  XÁC NHẬN
                </div>
                <div className="text-[12px] text-[#A3ABB3]">Kiểm tra và gửi</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Primary content (#1A242E) */}
      <section className="bg-[#1A242E]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Step 1 */}
              <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-5">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                    BƯỚC 01 / 03
                  </div>
                  <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9] mt-1">
                    THÔNG TIN ĐỘI
                  </h2>
                  <p className="text-[13px] text-[#A3ABB3] mt-1">
                    Thông tin này sẽ hiển thị trên trang đội tuyển sau khi được duyệt.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] mb-1.5">
                      TÊN ĐỘI *
                    </label>
                    <input
                      type="text"
                      required
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="VD: CLB Sáng tạo số"
                      className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
                    />
                  </div>
                  <div className="grid grid-cols-[1fr_auto] gap-2">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] mb-1.5">
                        MÃ ĐỘI *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={4}
                        value={shortName}
                        onChange={(e) => setShortName(e.target.value.toUpperCase())}
                        placeholder="STS"
                        className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9] uppercase"
                      />
                      <span className="text-[11px] text-[#A3ABB3] mt-1 block">
                        Từ 3 đến 4 ký tự in hoa.
                      </span>
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] mb-1.5">
                        MÀU
                      </label>
                      <input
                        type="color"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        className="h-[42px] w-14 bg-[#0F1923] border border-[#343434] p-1 cursor-pointer"
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[13px]">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] mb-1.5">
                      BỘ MÔN *
                    </label>
                    <select
                      value={discipline}
                      onChange={(e) => setDiscipline(e.target.value as any)}
                      className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
                    >
                      <option value="football">Bóng đá</option>
                      <option value="lq">Liên Quân Mobile</option>
                      <option value="valorant">Valorant</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] mb-1.5">
                      LỚP / KHOA / ĐƠN VỊ
                    </label>
                    <input
                      type="text"
                      value={unitName}
                      onChange={(e) => setUnitName(e.target.value)}
                      placeholder="VD: KHMT66 · Khoa CNTT"
                      className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px] pt-2 border-t border-[#343434]">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] mb-1.5">
                      ĐỘI TRƯỞNG / ĐẠI DIỆN *
                    </label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="Trần Minh Quân"
                      className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] mb-1.5">
                      SĐT (CHỈ BTC THẤY) *
                    </label>
                    <input
                      type="tel"
                      required
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                      className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] mb-1.5">
                      EMAIL
                    </label>
                    <input
                      type="email"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
                    />
                  </div>
                </div>
              </div>

              {/* Step 2 */}
              <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                      BƯỚC 02 / 03
                    </div>
                    <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9] mt-1">
                      DANH SÁCH TUYỂN THỦ ({players.length})
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={addPlayerRow}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#0F1923] border border-[#343434] hover:border-[#FF4655] text-[12px] font-bold uppercase tracking-[0.06em] text-[#F9F9F9] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> THÊM TUYỂN THỦ
                  </button>
                </div>

                <div className="space-y-2.5">
                  {players.map((p, idx) => (
                    <div
                      key={p.id}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 bg-[#0F1923] border border-[#343434] p-3 text-[13px] items-center"
                    >
                      <input
                        type="text"
                        value={p.fullName}
                        onChange={(e) =>
                          setPlayers((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, fullName: e.target.value } : x))
                          )
                        }
                        placeholder={`Họ và tên thành viên ${idx + 1}`}
                        className="sm:col-span-4 bg-[#1A242E] border border-[#343434] px-2.5 py-2 text-[#F9F9F9]"
                      />
                      <input
                        type="number"
                        value={p.shirtNumber}
                        onChange={(e) =>
                          setPlayers((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, shirtNumber: Number(e.target.value) } : x))
                          )
                        }
                        placeholder="Số áo"
                        className="sm:col-span-2 bg-[#1A242E] border border-[#343434] px-2.5 py-2 text-[#F9F9F9]"
                      />
                      <input
                        type="text"
                        value={discipline === 'football' ? p.studentId || '' : p.inGameId || ''}
                        onChange={(e) =>
                          setPlayers((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? discipline === 'football'
                                  ? { ...x, studentId: e.target.value }
                                  : { ...x, inGameId: e.target.value }
                                : x
                            )
                          )
                        }
                        placeholder={discipline === 'football' ? 'Mã sinh viên' : 'ID In-game'}
                        className="sm:col-span-3 bg-[#1A242E] border border-[#343434] px-2.5 py-2 text-[#F9F9F9]"
                      />
                      <input
                        type="text"
                        value={p.position}
                        onChange={(e) =>
                          setPlayers((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, position: e.target.value } : x))
                          )
                        }
                        placeholder="Vị trí"
                        className="sm:col-span-2 bg-[#1A242E] border border-[#343434] px-2.5 py-2 text-[#F9F9F9]"
                      />
                      <button
                        type="button"
                        onClick={() => setPlayers((prev) => prev.filter((_, i) => i !== idx))}
                        className="sm:col-span-1 p-2 text-red-400 hover:text-red-300 flex justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                    GHI CHÚ CHO BTC (KHUNG GIỜ BẬN...)
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2 text-[13px] text-[#F9F9F9]"
                  />
                </div>
              </div>

              {/* Step 3 */}
              <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-4">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                    BƯỚC 03 / 03
                  </div>
                  <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9] mt-1">
                    KIỂM TRA & XÁC NHẬN
                  </h2>
                  <p className="text-[13px] text-[#A3ABB3] mt-1">
                    Vui lòng kiểm tra thông tin trước khi gửi hồ sơ.
                  </p>
                </div>

                <div className="bg-[#0F1923] border border-[#343434] p-4 space-y-1">
                  <div className="pub-ui font-bold text-[16px] text-[#F9F9F9]">
                    {teamName || 'Tên đội chưa nhập'} · {shortName || 'MÃ'}
                  </div>
                  <div className="text-[13px] text-[#A3ABB3]">
                    {discipline === 'football'
                      ? 'Bóng đá'
                      : discipline === 'lq'
                      ? 'Liên Quân Mobile'
                      : 'Valorant'}{' '}
                    · {players.filter((p) => p.fullName.trim()).length} tuyển thủ ·{' '}
                    {contactName || 'Chưa nhập đội trưởng'}
                  </div>
                </div>

                <label className="flex items-start gap-3 text-[13px] text-[#F9F9F9] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                    className="mt-1 accent-[#FF4655] w-4 h-4"
                  />
                  <span>
                    Tôi xác nhận thông tin chính xác và đồng ý với thể lệ giải đấu.
                  </span>
                </label>

                {error && (
                  <div className="p-3 bg-red-500/15 border border-red-500/40 text-[13px] text-red-300">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="pub-btn-primary w-full py-4 px-8 disabled:opacity-50"
                >
                  {submitting ? 'ĐANG GỬI HỒ SƠ...' : 'GỬI ĐĂNG KÝ'}
                </button>
              </div>
            </form>

            {/* Guidance sidebar */}
            <aside className="bg-[#0F1923] border border-[#343434] p-6 space-y-3">
              <h3 className="font-anton text-[22px] uppercase text-[#F9F9F9]">
                TRƯỚC KHI BẮT ĐẦU
              </h3>
              <ul className="space-y-2 text-[13px] text-[#F9F9F9]/85">
                <li>• Chuẩn bị tên và mã đội (3–4 ký tự).</li>
                <li>• Chọn đúng bộ môn thi đấu.</li>
                <li>• Kiểm tra danh sách tuyển thủ và mã sinh viên / ID In-game.</li>
                <li>• Lưu lại mã tra cứu sau khi gửi để theo dõi trạng thái duyệt.</li>
              </ul>
            </aside>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

/* ==================== 10b. CHỜ DUYỆT ĐĂNG KÝ (/dang-ky/cho-duyet) ==================== */
export function PublicRegisterPendingPage() {
  const data = usePublicHubData();
  const [searchParams] = useSearchParams();
  const codeParam = searchParams.get('code') || '';
  const [codeQuery, setCodeQuery] = useState(codeParam);
  const [list, setList] = useState<PublicRegistration[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetchPublicRegistrations(codeParam || undefined).then((items) => {
      setList(items);
      setLoading(false);
    });
  }, [codeParam]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const items = await fetchPublicRegistrations(codeQuery.trim() || undefined);
    setList(items);
    setLoading(false);
  };

  return (
    <PublicShell data={data} pageTitle="Trạng thái đăng ký">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#FF4655]">
              Theo dõi hồ sơ
            </div>
            <h1 className="font-anton text-4xl uppercase text-[#F9F9F9]">
              Trạng thái đăng ký đội
            </h1>
          </div>
          <Link
            to="/dang-ky"
            className="px-4 py-2 bg-[#FF4655] text-white text-xs font-bold uppercase rounded-[5px]"
          >
            + Đăng ký đội mới
          </Link>
        </div>

        <form onSubmit={handleSearch} className="flex gap-2">
          <input
            type="text"
            value={codeQuery}
            onChange={(e) => setCodeQuery(e.target.value)}
            placeholder="Nhập mã hồ sơ (VD: FC-AB12) hoặc để trống xem tất cả..."
            className="flex-1 bg-[#212E3B] border border-white/15 px-3 py-2.5 text-xs text-[#F9F9F9] rounded-[5px]"
          />
          <button
            type="submit"
            className="px-5 py-2.5 bg-[#ECE8E1] text-[#0F1923] text-xs font-bold uppercase rounded-[5px] cursor-pointer"
          >
            Tra cứu
          </button>
        </form>

        {loading ? (
          <div className="bg-[#212E3B] border border-white/10 p-6 text-center text-xs text-[#A3ABB3] rounded-[5px]">
            Đang tải danh sách hồ sơ...
          </div>
        ) : list.length === 0 ? (
          <div className="bg-[#212E3B] border border-white/10 p-8 text-center text-xs text-[#A3ABB3] rounded-[5px]">
            Chưa có hồ sơ đăng ký nào khớp mã tra cứu.
          </div>
        ) : (
          <div className="space-y-3">
            {list.map((reg) => (
              <div
                key={reg.id}
                className="bg-[#212E3B] border border-white/10 p-4 flex flex-wrap items-center justify-between gap-3 rounded-[5px]"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-[11px] text-[#A3ABB3]">
                    <span className="font-bold text-[#ECE8E1]">{reg.trackingCode}</span>
                    <span>·</span>
                    <span className="uppercase">
                      {reg.discipline === 'football'
                        ? 'Bóng đá'
                        : reg.discipline === 'lq'
                        ? 'Liên Quân'
                        : 'Valorant'}
                    </span>
                    <span>·</span>
                    <span>{reg.playerCount || 0} thành viên</span>
                  </div>
                  <div className="font-anton text-xl uppercase text-[#F9F9F9]">
                    {reg.teamName} ({reg.shortName})
                  </div>
                  {reg.reviewNote && (
                    <div className="text-xs text-[#A3ABB3]">Ghi chú BTC: {reg.reviewNote}</div>
                  )}
                </div>

                <div>
                  {reg.status === 'approved' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold uppercase rounded-[5px]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Đã duyệt
                    </span>
                  ) : reg.status === 'rejected' ? (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-red-500/15 border border-red-500/40 text-red-300 text-xs font-bold uppercase rounded-[5px]">
                      Từ chối
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-bold uppercase rounded-[5px]">
                      <Clock className="w-3.5 h-3.5" /> Chờ BTC duyệt
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PublicShell>
  );
}
