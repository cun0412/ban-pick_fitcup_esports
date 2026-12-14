import { useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useGoBack } from '../../components/ui';
import {
  ArrowLeft,
  Award,
  Calendar,
  CalendarPlus,
  Download,
  GitBranch,
  MapPin,
  Radio,
  Shield,
  Trophy,
  Users,
} from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui';
import PublicLeagueLayout, {
  usePublicTournament,
} from '../../components/football-league/PublicLeagueLayout';
import {
  calculateStandings,
  calculateTournamentStats,
  formatTeamSource,
  isMatchCompleted,
} from '../../lib/football';
import {
  downloadMatchIcs,
  exportElementAsFanpagePng,
  type FanpageRatio,
} from '../../lib/football/share';
import type { Match, Team, Tournament, Venue } from '../../lib/football/types';

function TeamMiniLogo({ team }: { team?: Team | null }) {
  if (!team) {
    return (
      <div className="w-8 h-8 rounded bg-white/5 border border-white/10 flex items-center justify-center text-[10px] text-fc-muted-fg shrink-0">
        ?
      </div>
    );
  }
  if (team.logo) {
    return (
      <img
        src={team.logo}
        alt={team.shortName}
        width={32}
        height={32}
        loading="lazy"
        className="w-8 h-8 rounded object-contain bg-black/40 border border-white/10 p-0.5 shrink-0"
      />
    );
  }
  return (
    <div
      className="w-8 h-8 rounded flex items-center justify-center text-[10px] font-heading font-bold text-white shrink-0"
      style={{ backgroundColor: team.color || '#2B82FF' }}
    >
      {team.shortName.slice(0, 3)}
    </div>
  );
}

function MatchCard({
  match,
  tournament,
  teamById,
  venueById,
  showIcs = false,
}: {
  match: Match;
  tournament: Tournament;
  teamById: Map<string, Team>;
  venueById: Map<string, Venue>;
  showIcs?: boolean;
}) {
  const home = match.homeTeamId ? teamById.get(match.homeTeamId) : null;
  const away = match.awayTeamId ? teamById.get(match.awayTeamId) : null;
  const venue = match.venueId ? venueById.get(match.venueId) : null;
  const done = isMatchCompleted(match);

  return (
    <Card chamfer className="p-3.5 space-y-2.5 hover:border-fc-primary/50 transition">
      <div className="flex items-center justify-between gap-2 text-[11px] text-fc-muted-fg">
        <div className="flex items-center gap-1.5 min-w-0">
          <Badge variant={match.status === 'live' ? 'red' : done ? 'success' : 'neutral'}>
            {match.code}
          </Badge>
          {match.groupId && <span>Bảng {match.groupId}</span>}
          {match.date && (
            <span className="truncate">
              · {match.date} {match.time}
            </span>
          )}
        </div>
        {match.status === 'live' ? (
          <Badge variant="red">ĐANG ĐẤU</Badge>
        ) : match.status === 'postponed' ? (
          <Badge variant="warning">HOÃN</Badge>
        ) : null}
      </div>

      <Link to={`/football/league/match/${match.id}`} className="block space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <TeamMiniLogo team={home} />
            <span className="text-sm font-semibold text-white truncate">
              {home?.name ?? formatTeamSource(match.homeSource, tournament.matches)}
            </span>
          </div>
          <span className="font-heading text-lg text-white tabular-nums shrink-0">
            {match.score.home ?? '-'}
          </span>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <TeamMiniLogo team={away} />
            <span className="text-sm font-semibold text-white truncate">
              {away?.name ?? formatTeamSource(match.awaySource, tournament.matches)}
            </span>
          </div>
          <span className="font-heading text-lg text-white tabular-nums shrink-0">
            {match.score.away ?? '-'}
          </span>
        </div>
      </Link>

      <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5 text-[11px] text-fc-muted-fg">
        <span className="flex items-center gap-1 truncate">
          <MapPin className="w-3 h-3 shrink-0" />
          {venue?.name || 'Chưa xếp sân'}
        </span>
        {showIcs && match.date && (
          <button
            type="button"
            onClick={() =>
              downloadMatchIcs({ match, homeTeam: home, awayTeam: away, venue, tournament })
            }
            className="text-fc-primary-light hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
          >
            <CalendarPlus className="w-3 h-3" /> Thêm lịch (.ics)
          </button>
        )}
      </div>
    </Card>
  );
}

function FanpageExportBar({
  title,
  onExport,
  exporting,
}: {
  title: string;
  onExport: (ratio: FanpageRatio) => void;
  exporting: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-xs text-fc-muted-fg">{title}:</span>
      <Button
        size="sm"
        variant="secondary"
        disabled={exporting}
        onClick={() => onExport('1080x1080')}
        icon={<Download className="w-3.5 h-3.5" />}
      >
        {exporting ? 'Đang xuất...' : 'PNG Vuông (1080×1080)'}
      </Button>
      <Button
        size="sm"
        variant="secondary"
        disabled={exporting}
        onClick={() => onExport('1080x1350')}
        icon={<Download className="w-3.5 h-3.5" />}
      >
        PNG Dọc (1080×1350)
      </Button>
    </div>
  );
}

function EmptyPublicState({ loading }: { loading: boolean }) {
  if (loading) {
    return (
      <div className="py-16 text-center text-xs text-fc-muted-fg uppercase tracking-widest">
        Đang tải thông tin giải đấu...
      </div>
    );
  }
  return (
    <Card className="p-8 text-center text-sm text-fc-muted-fg">
      Chưa có giải đấu nào được công bố. Vui lòng quay lại sau.
    </Card>
  );
}

/* ==================== 1. /football/league (TỔNG QUAN) ==================== */
export function LeagueHomePage() {
  const { tournament, loading, hasLive } = usePublicTournament();
  const teamById = useMemo(
    () => new Map(tournament?.teams.map((t) => [t.id, t]) ?? []),
    [tournament]
  );
  const venueById = useMemo(
    () => new Map(tournament?.venues.map((v) => [v.id, v]) ?? []),
    [tournament]
  );

  const liveMatches = tournament?.matches.filter((m) => m.status === 'live') ?? [];
  const upcomingMatches =
    tournament?.matches
      .filter((m) => m.status === 'scheduled' && m.date)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .slice(0, 4) ?? [];
  const recentResults =
    tournament?.matches.filter(isMatchCompleted).slice(-4).reverse() ?? [];

  const groupStage = tournament?.stages.find((s) => s.type === 'group');

  return (
    <PublicLeagueLayout
      tournament={tournament}
      hasLive={hasLive}
      pageTitle="Tổng quan"
      pageDescription="Trang thông tin chính thức giải bóng đá FIT CUP"
    >
      {!tournament ? (
        <EmptyPublicState loading={loading} />
      ) : (
        <>
          <Card chamfer hatch accentTop="primary" className="p-5 md:p-7">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div className="space-y-2">
                <Badge variant="primary">MÙA {tournament.season}</Badge>
                <h1 className="font-heading text-2xl sm:text-3xl text-white uppercase">
                  {tournament.name}
                </h1>
                <p className="text-xs sm:text-sm text-fc-muted-fg">
                  {tournament.startDate} → {tournament.endDate} · {tournament.teams.length} đội bóng ·{' '}
                  {tournament.matches.length} trận đấu
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {tournament.livestreamUrl && (
                  <a href={tournament.livestreamUrl} target="_blank" rel="noreferrer">
                    <Button variant="red" icon={<Radio className="w-4 h-4" />}>
                      Xem trực tiếp
                    </Button>
                  </a>
                )}
                <Link to="/football/league/schedule">
                  <Button variant="primary" icon={<Calendar className="w-4 h-4" />}>
                    Xem lịch thi đấu
                  </Button>
                </Link>
                <Link to="/football/league/standings">
                  <Button variant="secondary" icon={<Trophy className="w-4 h-4" />}>
                    Bảng xếp hạng
                  </Button>
                </Link>
              </div>
            </div>
          </Card>

          {liveMatches.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-heading text-base uppercase text-fc-red flex items-center gap-2">
                <Radio className="w-4 h-4" /> Trận đang diễn ra
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {liveMatches.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    tournament={tournament}
                    teamById={teamById}
                    venueById={venueById}
                  />
                ))}
              </div>
            </section>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base uppercase text-white">Trận sắp tới</h2>
                <Link to="/football/league/schedule" className="text-xs text-fc-primary-light hover:underline">
                  Tất cả lịch →
                </Link>
              </div>
              {upcomingMatches.length === 0 ? (
                <Card className="p-4 text-xs text-fc-muted-fg">Chưa có trận sắp tới.</Card>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {upcomingMatches.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      tournament={tournament}
                      teamById={teamById}
                      venueById={venueById}
                      showIcs
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base uppercase text-white">Kết quả mới nhất</h2>
                <Link to="/football/league/standings" className="text-xs text-fc-primary-light hover:underline">
                  Bảng XH →
                </Link>
              </div>
              {recentResults.length === 0 ? (
                <Card className="p-4 text-xs text-fc-muted-fg">Chưa có trận đấu kết thúc.</Card>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {recentResults.map((m) => (
                    <MatchCard
                      key={m.id}
                      match={m}
                      tournament={tournament}
                      teamById={teamById}
                      venueById={venueById}
                    />
                  ))}
                </div>
              )}
            </section>
          </div>

          {groupStage && groupStage.groups.length > 0 && (
            <section className="space-y-3">
              <h2 className="font-heading text-base uppercase text-white">Tóm tắt bảng xếp hạng</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {groupStage.groups.map((g) => {
                  const rows = calculateStandings({
                    teamIds: g.teamIds,
                    teams: tournament.teams,
                    matches: tournament.matches,
                    rules: tournament.rules,
                    stageId: groupStage.id,
                    groupId: g.id,
                  });
                  return (
                    <Card key={g.id} className="p-3.5 space-y-2">
                      <div className="font-heading text-sm text-fc-primary-light uppercase">{g.name}</div>
                      {rows.map((r) => (
                        <div key={r.teamId} className="flex items-center justify-between text-xs py-1 border-b border-white/5 last:border-0">
                          <span className="truncate">
                            <strong className="text-fc-muted-fg mr-1.5">{r.rank}.</strong>
                            {r.team.name}
                          </span>
                          <span className="font-heading font-bold text-white tabular-nums">
                            {r.points}đ
                          </span>
                        </div>
                      ))}
                    </Card>
                  );
                })}
              </div>
            </section>
          )}

          {tournament.sponsors.length > 0 && (
            <Card className="p-4 flex flex-wrap items-center justify-center gap-6">
              <span className="text-[11px] uppercase tracking-widest text-fc-muted-fg">
                Đồng hành cùng giải đấu
              </span>
              {tournament.sponsors.map((sp) => (
                <div key={sp.id} className="flex items-center gap-2">
                  {sp.logo && <img src={sp.logo} alt={sp.name} width={28} height={28} className="h-7 w-7 object-contain" />}
                  <span className="text-xs font-semibold text-white">{sp.name}</span>
                </div>
              ))}
            </Card>
          )}
        </>
      )}
    </PublicLeagueLayout>
  );
}

/* ==================== 2. /football/league/schedule ==================== */
export function LeagueSchedulePage() {
  const { tournament, loading, hasLive } = usePublicTournament();
  const [filterDate, setFilterDate] = useState('all');
  const [filterGroup, setFilterGroup] = useState('all');
  const [filterTeam, setFilterTeam] = useState('all');
  const [exporting, setExporting] = useState(false);
  const [exportRatio, setExportRatio] = useState<FanpageRatio>('1080x1080');
  const posterRef = useRef<HTMLDivElement>(null);

  const teamById = useMemo(
    () => new Map(tournament?.teams.map((t) => [t.id, t]) ?? []),
    [tournament]
  );
  const venueById = useMemo(
    () => new Map(tournament?.venues.map((v) => [v.id, v]) ?? []),
    [tournament]
  );

  const filtered = useMemo(() => {
    if (!tournament) return [];
    return tournament.matches
      .filter((m) => (filterDate === 'all' ? true : m.date === filterDate))
      .filter((m) => (filterGroup === 'all' ? true : m.groupId === filterGroup))
      .filter((m) =>
        filterTeam === 'all' ? true : m.homeTeamId === filterTeam || m.awayTeamId === filterTeam
      )
      .sort((a, b) => `${a.date ?? '9999'} ${a.time ?? '99'}`.localeCompare(`${b.date ?? '9999'} ${b.time ?? '99'}`));
  }, [tournament, filterDate, filterGroup, filterTeam]);

  const handleExport = async (ratio: FanpageRatio) => {
    setExportRatio(ratio);
    setExporting(true);
    await new Promise((r) => setTimeout(r, 80));
    if (posterRef.current && tournament) {
      await exportElementAsFanpagePng(posterRef.current, ratio, `Lich_thi_dau_${tournament.name}`);
    }
    setExporting(false);
  };

  return (
    <PublicLeagueLayout
      tournament={tournament}
      hasLive={hasLive}
      pageTitle="Lịch thi đấu"
      pageDescription="Lịch thi đấu chi tiết và thêm nhanh vào lịch cá nhân"
    >
      {!tournament ? (
        <EmptyPublicState loading={loading} />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="h-9 px-2.5 bg-fc-surface border border-white/15 rounded text-white"
              >
                <option value="all">Tất cả ngày</option>
                {Array.from(new Set(tournament.matches.map((m) => m.date).filter(Boolean))).map((d) => (
                  <option key={d!} value={d!}>
                    {d}
                  </option>
                ))}
              </select>
              <select
                value={filterGroup}
                onChange={(e) => setFilterGroup(e.target.value)}
                className="h-9 px-2.5 bg-fc-surface border border-white/15 rounded text-white"
              >
                <option value="all">Tất cả bảng</option>
                {Array.from(new Set(tournament.matches.map((m) => m.groupId).filter(Boolean))).map((g) => (
                  <option key={g!} value={g!}>
                    Bảng {g}
                  </option>
                ))}
              </select>
              <select
                value={filterTeam}
                onChange={(e) => setFilterTeam(e.target.value)}
                className="h-9 px-2.5 bg-fc-surface border border-white/15 rounded text-white"
              >
                <option value="all">Tất cả đội</option>
                {tournament.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <FanpageExportBar title="Xuất ảnh lịch" onExport={handleExport} exporting={exporting} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((m) => (
              <MatchCard
                key={m.id}
                match={m}
                tournament={tournament}
                teamById={teamById}
                venueById={venueById}
                showIcs
              />
            ))}
          </div>

          {/* Poster ẩn để xuất ảnh PNG fanpage */}
          <div className="fixed -left-[9999px] top-0 pointer-events-none">
            <div
              ref={posterRef}
              style={{
                width: 1080,
                height: exportRatio === '1080x1080' ? 1080 : 1350,
              }}
              className="bg-[#08060A] text-white p-14 flex flex-col justify-between font-body border-t-8 border-[#FF8C00]"
            >
              <div>
                <div className="text-xl uppercase tracking-[0.25em] text-[#FFB800] font-heading">
                  {tournament.name} · MÙA {tournament.season}
                </div>
                <div className="font-heading text-5xl uppercase mt-2">
                  LỊCH THI ĐẤU {filterDate !== 'all' ? `NGÀY ${filterDate}` : ''}
                </div>
              </div>
              <div className="space-y-4 my-6 flex-1 overflow-hidden">
                {filtered.slice(0, exportRatio === '1080x1080' ? 6 : 8).map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between px-6 py-4 bg-[#120E14] border border-white/15"
                  >
                    <div className="text-xl font-heading text-[#FF8C00] w-32">
                      {m.time || '--:--'} · {m.code}
                    </div>
                    <div className="flex-1 text-2xl font-heading text-center">
                      {teamById.get(m.homeTeamId || '')?.name ?? 'TBD'} vs{' '}
                      {teamById.get(m.awayTeamId || '')?.name ?? 'TBD'}
                    </div>
                    <div className="text-lg text-gray-400 w-44 text-right truncate">
                      {venueById.get(m.venueId || '')?.name || ''}
                    </div>
                  </div>
                ))}
              </div>
              <div className="text-sm uppercase tracking-widest text-gray-400">
                FIT CUP FOOTBALL SYSTEM
              </div>
            </div>
          </div>
        </>
      )}
    </PublicLeagueLayout>
  );
}

/* ==================== 3. /football/league/standings ==================== */
export function LeagueStandingsPage() {
  const { tournament, loading, hasLive } = usePublicTournament();
  const [exporting, setExporting] = useState(false);
  const [exportRatio, setExportRatio] = useState<FanpageRatio>('1080x1080');
  const posterRef = useRef<HTMLDivElement>(null);

  const stage = tournament?.stages.find((s) => s.type === 'group' || s.type === 'league');
  const tables = useMemo(() => {
    if (!tournament || !stage) return [];
    if (stage.type === 'league') {
      return [
        {
          id: 'league',
          name: stage.name,
          rows: calculateStandings({
            teamIds: tournament.teams.map((t) => t.id),
            teams: tournament.teams,
            matches: tournament.matches,
            rules: tournament.rules,
            stageId: stage.id,
          }),
        },
      ];
    }
    return stage.groups.map((g) => ({
      id: g.id,
      name: g.name,
      rows: calculateStandings({
        teamIds: g.teamIds,
        teams: tournament.teams,
        matches: tournament.matches,
        rules: tournament.rules,
        stageId: stage.id,
        groupId: g.id,
      }),
    }));
  }, [tournament, stage]);

  const handleExport = async (ratio: FanpageRatio) => {
    setExportRatio(ratio);
    setExporting(true);
    await new Promise((r) => setTimeout(r, 80));
    if (posterRef.current && tournament) {
      await exportElementAsFanpagePng(posterRef.current, ratio, `Bang_xep_hang_${tournament.name}`);
    }
    setExporting(false);
  };

  return (
    <PublicLeagueLayout
      tournament={tournament}
      hasLive={hasLive}
      pageTitle="Bảng xếp hạng"
      pageDescription="Bảng xếp hạng chính thức giải bóng đá FIT CUP"
    >
      {!tournament ? (
        <EmptyPublicState loading={loading} />
      ) : (
        <>
          <div className="flex justify-end">
            <FanpageExportBar title="Xuất ảnh BXH" onExport={handleExport} exporting={exporting} />
          </div>
          <div className={`grid grid-cols-1 ${tables.length === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'} gap-4`}>
            {tables.map((tbl) => (
              <Card key={tbl.id} chamfer accentTop="primary" className="p-4 overflow-x-auto">
                <h2 className="font-heading text-base text-fc-primary-light uppercase mb-3">
                  {tbl.name}
                </h2>
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-fc-muted-fg border-b border-white/10 text-left">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2 pr-2">Đội</th>
                      <th className="py-2 px-1 text-center">Tr</th>
                      <th className="py-2 px-1 text-center">HS</th>
                      <th className="py-2 pl-1 text-right">Điểm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tbl.rows.map((r) => (
                      <tr key={r.teamId} className="border-b border-white/5">
                        <td className="py-2 pr-2 font-heading font-bold text-fc-muted-fg">{r.rank}</td>
                        <td className="py-2 pr-2">
                          <Link
                            to={`/football/league/team/${r.teamId}`}
                            className="flex items-center gap-2 hover:text-fc-primary-light"
                          >
                            <TeamMiniLogo team={r.team} />
                            <span className="font-medium text-white truncate">{r.team.name}</span>
                          </Link>
                        </td>
                        <td className="py-2 px-1 text-center tabular-nums">{r.played}</td>
                        <td className="py-2 px-1 text-center tabular-nums">
                          {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                        </td>
                        <td className="py-2 pl-1 text-right font-heading font-bold text-white tabular-nums">
                          {r.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>
            ))}
          </div>

          <div className="fixed -left-[9999px] top-0 pointer-events-none">
            <div
              ref={posterRef}
              style={{ width: 1080, height: exportRatio === '1080x1080' ? 1080 : 1350 }}
              className="bg-[#08060A] text-white p-14 flex flex-col justify-between font-body border-t-8 border-[#FF8C00]"
            >
              <div>
                <div className="text-xl uppercase tracking-[0.25em] text-[#FFB800] font-heading">
                  {tournament.name} · MÙA {tournament.season}
                </div>
                <div className="font-heading text-5xl uppercase mt-2">BẢNG XẾP HẠNG</div>
              </div>
              <div className="grid grid-cols-2 gap-6 my-6 flex-1">
                {tables.slice(0, 4).map((tbl) => (
                  <div key={tbl.id} className="bg-[#120E14] border border-white/15 p-5 space-y-3">
                    <div className="font-heading text-2xl text-[#FF8C00] uppercase">{tbl.name}</div>
                    {tbl.rows.map((r) => (
                      <div key={r.teamId} className="flex justify-between text-lg border-b border-white/10 pb-1.5">
                        <span>{r.rank}. {r.team.name}</span>
                        <span className="font-heading font-bold">{r.points}đ ({r.goalDiff >= 0 ? `+${r.goalDiff}` : r.goalDiff})</span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
              <div className="text-sm uppercase tracking-widest text-gray-400">FIT CUP FOOTBALL SYSTEM</div>
            </div>
          </div>
        </>
      )}
    </PublicLeagueLayout>
  );
}

/* ==================== 4. /football/league/bracket ==================== */
export function LeagueBracketPage() {
  const { tournament, loading, hasLive } = usePublicTournament();
  const koStage = tournament?.stages.find((s) => s.type === 'knockout');
  const koMatches = tournament?.matches.filter((m) => m.stageId === koStage?.id) ?? [];
  const rounds = Array.from(new Set(koMatches.map((m) => m.round))).sort((a, b) => a - b);
  const teamById = new Map(tournament?.teams.map((t) => [t.id, t]) ?? []);

  return (
    <PublicLeagueLayout
      tournament={tournament}
      hasLive={hasLive}
      pageTitle="Nhánh đấu"
      pageDescription="Sơ đồ nhánh đấu vòng loại trực tiếp"
    >
      {!tournament ? (
        <EmptyPublicState loading={loading} />
      ) : koMatches.length === 0 ? (
        <Card className="p-8 text-center text-xs text-fc-muted-fg">
          <GitBranch className="w-8 h-8 mx-auto mb-2 text-fc-primary" />
          Nhánh đấu loại trực tiếp chưa được công bố.
        </Card>
      ) : (
        <div className="overflow-x-auto pb-3">
          <div className="flex gap-5 min-w-max">
            {rounds.map((r) => {
              const list = koMatches.filter((m) => m.round === r);
              return (
                <div key={r} className="w-64 space-y-3">
                  <div className="font-heading text-xs uppercase tracking-widest text-fc-primary-light border-b border-white/10 pb-1.5">
                    {list.every((m) => m.code === 'CK' || m.code === 'HB')
                      ? 'Chung kết & Hạng 3'
                      : list.length === 2
                      ? 'Bán kết'
                      : list.length === 4
                      ? 'Tứ kết'
                      : `Vòng ${r}`}
                  </div>
                  {list.map((m) => (
                    <Link key={m.id} to={`/football/league/match/${m.id}`} className="block">
                      <Card chamfer className="p-3 space-y-2 hover:border-fc-primary/50 transition">
                        <Badge variant="neutral">{m.code}</Badge>
                        <div className="flex justify-between text-xs">
                          <span className="text-white truncate">
                            {teamById.get(m.homeTeamId || '')?.name ??
                              formatTeamSource(m.homeSource, tournament.matches)}
                          </span>
                          <strong className="font-heading text-white ml-2">{m.score.home ?? '-'}</strong>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-white truncate">
                            {teamById.get(m.awayTeamId || '')?.name ??
                              formatTeamSource(m.awaySource, tournament.matches)}
                          </span>
                          <strong className="font-heading text-white ml-2">{m.score.away ?? '-'}</strong>
                        </div>
                      </Card>
                    </Link>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </PublicLeagueLayout>
  );
}

/* ==================== 5. /football/league/teams & team/:id ==================== */
export function LeagueTeamsPage() {
  const { tournament, loading, hasLive } = usePublicTournament();
  return (
    <PublicLeagueLayout tournament={tournament} hasLive={hasLive} pageTitle="Các đội bóng">
      {!tournament ? (
        <EmptyPublicState loading={loading} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {tournament.teams.map((t) => {
            const count = tournament.players.filter((p) => p.teamId === t.id).length;
            return (
              <Link key={t.id} to={`/football/league/team/${t.id}`}>
                <Card chamfer className="p-4 flex items-center gap-3 hover:border-fc-primary/60 transition">
                  <TeamMiniLogo team={t} />
                  <div className="min-w-0">
                    <div className="font-heading text-base text-white truncate">{t.name}</div>
                    <div className="text-xs text-fc-muted-fg">
                      {t.shortName} {t.groupId ? `· Bảng ${t.groupId}` : ''} · {count} cầu thủ
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </PublicLeagueLayout>
  );
}

export function LeagueTeamDetailPage() {
  const { id } = useParams();
  const goBack = useGoBack('/football/league');
  const { tournament, loading, hasLive } = usePublicTournament();
  const team = tournament?.teams.find((t) => t.id === id);
  const players =
    tournament?.players
      .filter((p) => p.teamId === id)
      .sort((a, b) => a.shirtNumber - b.shirtNumber) ?? [];
  const teamMatches =
    tournament?.matches.filter((m) => m.homeTeamId === id || m.awayTeamId === id) ?? [];
  const teamById = new Map(tournament?.teams.map((t) => [t.id, t]) ?? []);
  const venueById = new Map(tournament?.venues.map((v) => [v.id, v]) ?? []);

  return (
    <PublicLeagueLayout tournament={tournament} hasLive={hasLive} pageTitle={team?.name || 'Đội bóng'}>
      {!tournament || !team ? (
        <EmptyPublicState loading={loading} />
      ) : (
        <div className="space-y-5">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-fc-muted-fg hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại
          </button>
          <Card chamfer hatch accentTop="primary" className="p-5">
            <div className="flex items-center gap-4">
              <TeamMiniLogo team={team} />
              <div>
                <h1 className="font-heading text-2xl text-white uppercase">{team.name}</h1>
                <div className="text-xs text-fc-muted-fg">
                  {team.shortName} {team.groupId ? `· Bảng ${team.groupId}` : ''} · {players.length} cầu thủ
                </div>
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-4 space-y-3">
              <h2 className="font-heading text-sm uppercase text-fc-primary-light flex items-center gap-2">
                <Users className="w-4 h-4" /> Danh sách cầu thủ
              </h2>
              <div className="space-y-2">
                {players.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-3 px-3 py-2 rounded bg-fc-muted/40 text-xs">
                    <div className="flex items-center gap-2.5">
                      {p.photo ? (
                        <img src={p.photo} alt={p.fullName} width={28} height={28} loading="lazy" className="w-7 h-7 rounded-full object-cover" />
                      ) : (
                        <span className="w-7 h-7 rounded-full bg-black/40 flex items-center justify-center font-heading text-fc-primary">
                          {p.shirtNumber}
                        </span>
                      )}
                      <span className="font-medium text-white">
                        #{p.shirtNumber} {p.fullName}
                      </span>
                      {p.isCaptain && <Badge variant="primary">Đội trưởng</Badge>}
                    </div>
                    <span className="text-fc-muted-fg">{p.position || '—'}</span>
                  </div>
                ))}
              </div>
            </Card>

            <div className="space-y-3">
              <h2 className="font-heading text-sm uppercase text-white">Lịch & Kết quả đội</h2>
              {teamMatches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  tournament={tournament}
                  teamById={teamById}
                  venueById={venueById}
                />
              ))}
            </div>
          </div>
        </div>
      )}
    </PublicLeagueLayout>
  );
}

/* ==================== 6. /football/league/match/:id ==================== */
export function LeagueMatchDetailPage() {
  const { id } = useParams();
  const goBack = useGoBack('/football/league');
  const { tournament, loading, hasLive } = usePublicTournament();
  const match = tournament?.matches.find((m) => m.id === id);
  const home = match?.homeTeamId ? tournament?.teams.find((t) => t.id === match.homeTeamId) : null;
  const away = match?.awayTeamId ? tournament?.teams.find((t) => t.id === match.awayTeamId) : null;
  const venue = match?.venueId ? tournament?.venues.find((v) => v.id === match.venueId) : null;
  const playerById = new Map(tournament?.players.map((p) => [p.id, p]) ?? []);

  return (
    <PublicLeagueLayout tournament={tournament} hasLive={hasLive} pageTitle={match ? `Trận ${match.code}` : 'Chi tiết trận'}>
      {!tournament || !match ? (
        <EmptyPublicState loading={loading} />
      ) : (
        <div className="space-y-5">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-fc-muted-fg hover:text-white cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Quay lại
          </button>
          <Card chamfer hatch accentTop="primary" className="p-6 text-center space-y-4">
            <div className="text-xs text-fc-muted-fg uppercase">
              {match.code} · {match.date || 'Chưa xếp ngày'} {match.time || ''} · {venue?.name || 'Sân'}
            </div>
            <div className="grid grid-cols-3 items-center gap-4">
              <div className="flex flex-col items-center gap-2">
                <TeamMiniLogo team={home} />
                <div className="font-heading text-lg text-white">{home?.name ?? 'TBD'}</div>
              </div>
              <div className="font-heading text-4xl text-white tabular-nums">
                {match.score.home ?? '-'} : {match.score.away ?? '-'}
              </div>
              <div className="flex flex-col items-center gap-2">
                <TeamMiniLogo team={away} />
                <div className="font-heading text-lg text-white">{away?.name ?? 'TBD'}</div>
              </div>
            </div>
            {match.referees.main && (
              <div className="text-xs text-fc-muted-fg">Trọng tài chính: {match.referees.main}</div>
            )}
          </Card>

          <Card className="p-4 space-y-2.5">
            <h2 className="font-heading text-sm uppercase text-white">Diễn biến trận đấu</h2>
            {match.events.length === 0 ? (
              <div className="text-xs text-fc-muted-fg">Chưa có diễn biến được ghi nhận.</div>
            ) : (
              match.events.map((ev) => {
                const pl = ev.playerId ? playerById.get(ev.playerId) : null;
                return (
                  <div key={ev.id} className="flex items-center justify-between text-xs px-3 py-2 rounded bg-fc-muted/40">
                    <span>
                      <strong className="text-fc-primary mr-2">{ev.minute ? `${ev.minute}'` : ''}</strong>
                      {ev.type} · {pl ? `#${pl.shirtNumber} ${pl.fullName}` : ''}
                    </span>
                    <span className="text-fc-muted-fg">
                      {ev.teamId === home?.id ? home?.shortName : away?.shortName}
                    </span>
                  </div>
                );
              })
            )}
          </Card>
        </div>
      )}
    </PublicLeagueLayout>
  );
}

/* ==================== 7. /football/league/stats ==================== */
export function LeagueStatsPage() {
  const { tournament, loading, hasLive } = usePublicTournament();
  const stats = useMemo(() => {
    if (!tournament) return null;
    return calculateTournamentStats({
      teams: tournament.teams,
      players: tournament.players,
      matches: tournament.matches,
      rules: tournament.rules,
    });
  }, [tournament]);

  return (
    <PublicLeagueLayout tournament={tournament} hasLive={hasLive} pageTitle="Thống kê giải">
      {!tournament || !stats ? (
        <EmptyPublicState loading={loading} />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card chamfer accentTop="primary" className="p-4 space-y-3">
            <h2 className="font-heading text-base uppercase text-fc-primary-light flex items-center gap-2">
              <Award className="w-4 h-4" /> Vua phá lưới
            </h2>
            {stats.topScorers.length === 0 ? (
              <div className="text-xs text-fc-muted-fg">Chưa có bàn thắng nào.</div>
            ) : (
              stats.topScorers.slice(0, 10).map((s, idx) => (
                <div key={s.playerId} className="flex items-center justify-between text-xs py-1.5 border-b border-white/5">
                  <span>
                    <strong className="text-fc-muted-fg mr-2">{idx + 1}.</strong>
                    {s.player.fullName} ({s.team?.shortName})
                  </span>
                  <span className="font-heading font-bold text-white tabular-nums">{s.goals} bàn</span>
                </div>
              ))
            )}
          </Card>

          <Card chamfer accentTop="blue" className="p-4 space-y-3">
            <h2 className="font-heading text-base uppercase text-fc-blue flex items-center gap-2">
              <Shield className="w-4 h-4" /> Bảng Fair Play (ít thẻ nhất)
            </h2>
            {stats.fairPlayRanking.slice(0, 10).map((r, idx) => (
              <div key={r.teamId} className="flex items-center justify-between text-xs py-1.5 border-b border-white/5">
                <span>
                  <strong className="text-fc-muted-fg mr-2">{idx + 1}.</strong>
                  {r.team.name}
                </span>
                <span className="text-fc-muted-fg tabular-nums">
                  {r.yellowCards} vàng · {r.redCards} đỏ
                </span>
              </div>
            ))}
          </Card>
        </div>
      )}
    </PublicLeagueLayout>
  );
}
