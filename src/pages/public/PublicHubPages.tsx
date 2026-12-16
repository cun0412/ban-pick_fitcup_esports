import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  CalendarPlus,
  Download,
  ExternalLink,
  GitBranch,
  MapPin,
  Radio,
  Shield,
  Trophy,
  Users,
} from 'lucide-react';
import PublicShell, {
  PublicStatusPill,
  useDisciplineFilter,
} from '../../components/public/PublicShell';
import { HeroShowcaseCard } from '../../components/public/HeroShowcaseCard';
import {
  fetchPublicRegistrations,
  normalizeGoogleMapUrl,
  resolveSheetMatch,
  usePublicHubData,
  type PublicRegistration,
  type SheetMatchItem,
} from '../../lib/publicHub';
import { computeEsportsStandings } from '../../lib/esportsDraw';
import {
  calculateStandings,
  calculateTournamentStats,
  formatTeamSource,
  isMatchCompleted,
} from '../../lib/football';
import { generateRoundRobin } from '../../lib/football/roundRobin';
import {
  downloadMatchIcs,
  exportElementAsFanpagePng,
  type FanpageRatio,
} from '../../lib/football/share';
import type { Match, Team, Venue } from '../../lib/football/types';
import type { ScheduleMatch } from '../../stores/scheduleStore';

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
      ? 'w-12 h-12 text-sm'
      : size === 'sm'
      ? 'w-7 h-7 text-[10px]'
      : 'w-9 h-9 text-xs';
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
      ? 'w-16 h-12 px-1.5 text-xs'
      : size === 'sm'
      ? 'w-12 h-7 px-1 text-[9px]'
      : 'w-14 h-9 px-1.5 text-[10px]';
  return (
    <div
      className={`${badgeBoxCls} rounded flex items-center justify-center font-bold text-white shrink-0 border border-white/15 leading-none tracking-tight whitespace-nowrap overflow-hidden`}
      style={{ backgroundColor: color || '#2A3948' }}
    >
      {badgeText}
    </div>
  );
}

type EnrichedFootballMatch = Match & {
  venueStatus?: string;
  venueName?: string;
  venueMapUrl?: string;
  displayGroup?: string;
  displayCode?: string;
};

function enrichFootballMatchesWithSheets(
  matches: Match[],
  sheetMatches: SheetMatchItem[] | undefined,
  teamById: Map<string, Team>
): EnrichedFootballMatch[] {
  const sheets = (sheetMatches || []).filter((s) => s.discipline === 'football');
  const norm = (s?: string) => (s || '').trim().toLowerCase();
  return matches.map((m) => {
    const h = m.homeTeamId ? teamById.get(m.homeTeamId) : undefined;
    const a = m.awayTeamId ? teamById.get(m.awayTeamId) : undefined;
    const matchSheet = sheets.find((sm) => {
      if (sm.linkedMatchCode && norm(sm.linkedMatchCode) === norm(m.code)) return true;
      if (!h || !a) return false;
      const s1 = norm(sm.team1);
      const s2 = norm(sm.team2);
      const hMatch = s1 === norm(h.name) || s1 === norm(h.shortName);
      const aMatch = s2 === norm(a.name) || s2 === norm(a.shortName);
      if (hMatch && aMatch) return true;
      const hSwap = s2 === norm(h.name) || s2 === norm(h.shortName);
      const aSwap = s1 === norm(a.name) || s1 === norm(a.shortName);
      return hSwap && aSwap;
    });
    if (!matchSheet) return m;

    const sheetDate =
      matchSheet.matchDate && !/chưa chốt/i.test(matchSheet.matchDate)
        ? matchSheet.matchDate
        : m.date;
    const sheetTime =
      matchSheet.matchTime && !/chưa chốt/i.test(matchSheet.matchTime)
        ? matchSheet.matchTime
        : m.time;

    let nextStatus = m.status;
    if (matchSheet.status === 'Đang diễn ra') nextStatus = 'live';
    else if (matchSheet.status === 'Kết thúc') nextStatus = 'finished';
    else if (matchSheet.status === 'Hoãn') nextStatus = 'postponed';

    const isSwapped =
      Boolean(h && a) &&
      (norm(matchSheet.team2) === norm(h!.name) || norm(matchSheet.team2) === norm(h!.shortName)) &&
      (norm(matchSheet.team1) === norm(a!.name) || norm(matchSheet.team1) === norm(a!.shortName));

    const nextScore =
      matchSheet.score1 != null && matchSheet.score2 != null
        ? {
            home: isSwapped ? matchSheet.score2 : matchSheet.score1,
            away: isSwapped ? matchSheet.score1 : matchSheet.score2,
          }
        : m.score;

    const explicitVenue = matchSheet.venueName?.trim() || undefined;
    const mapUrl = normalizeGoogleMapUrl(matchSheet.venueMapUrl) || undefined;

    return {
      ...m,
      date: sheetDate || m.date,
      time: sheetTime || m.time,
      status: nextStatus,
      score: nextScore,
      displayCode: matchSheet.linkedMatchCode?.trim() || m.code,
      displayGroup: matchSheet.groupName?.trim() || (m.groupId ? `Bảng ${m.groupId}` : undefined),
      venueStatus:
        nextStatus === 'finished' || (nextScore?.home != null && nextScore?.away != null)
          ? 'Đã hoàn thành'
          : explicitVenue
          ? 'Đã đặt'
          : matchSheet.venueStatus,
      venueName: explicitVenue,
      venueMapUrl: mapUrl,
    };
  });
}

function hasSpecificSchedule(m: EnrichedFootballMatch): boolean {
  const d = (m.date || '').trim();
  return Boolean(d && !/chưa chốt|chưa ấn định/i.test(d));
}

function hasBookedVenue(m: EnrichedFootballMatch): boolean {
  if (m.venueName?.trim()) return true;
  if (m.venueStatus && !/chưa đặt/i.test(m.venueStatus)) return true;
  return false;
}

function parseMatchTimestamp(dateStr?: string | null, timeStr?: string | null): number {
  const d = (dateStr || '').trim();
  if (!d || /chưa chốt|chưa ấn định/i.test(d)) return Number.MAX_SAFE_INTEGER;

  let year = new Date().getFullYear();
  let month = -1;
  let day = -1;

  const iso = d.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const dmy = d.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (iso) {
    year = Number(iso[1]);
    month = Number(iso[2]) - 1;
    day = Number(iso[3]);
  } else if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]) - 1;
    if (dmy[3]) {
      const y = Number(dmy[3]);
      year = y < 100 ? 2000 + y : y;
    }
  } else {
    return Number.MAX_SAFE_INTEGER - 1;
  }

  let hour = 23;
  let minute = 59;
  const t = (timeStr || '').trim();
  const tm = t.match(/(\d{1,2})[:h](\d{0,2})/i);
  if (tm) {
    hour = Number(tm[1]);
    minute = tm[2] ? Number(tm[2]) : 0;
  }

  return new Date(year, month, day, hour, minute).getTime();
}

function compareUpcomingMatches(a: EnrichedFootballMatch, b: EnrichedFootballMatch): number {
  const aSched = hasSpecificSchedule(a);
  const bSched = hasSpecificSchedule(b);
  if (aSched !== bSched) return aSched ? -1 : 1;

  const aVenue = hasBookedVenue(a);
  const bVenue = hasBookedVenue(b);
  if (aVenue !== bVenue) return aVenue ? -1 : 1;

  const ta = parseMatchTimestamp(a.date, a.time);
  const tb = parseMatchTimestamp(b.date, b.time);
  if (ta !== tb) return ta - tb;

  return `${a.date || ''} ${a.time || ''}`.localeCompare(`${b.date || ''} ${b.time || ''}`);
}

function compareScheduleMatches(a: EnrichedFootballMatch, b: EnrichedFootballMatch): number {
  const aDone = isMatchCompleted(a);
  const bDone = isMatchCompleted(b);
  if (aDone !== bDone) return aDone ? 1 : -1;

  const aLive = a.status === 'live';
  const bLive = b.status === 'live';
  if (aLive !== bLive) return aLive ? -1 : 1;

  if (!aDone && !bDone) {
    const aReady = hasBookedVenue(a) && hasSpecificSchedule(a);
    const bReady = hasBookedVenue(b) && hasSpecificSchedule(b);
    if (aReady !== bReady) return aReady ? -1 : 1;
    return compareUpcomingMatches(a, b);
  }

  const ta = parseMatchTimestamp(a.date, a.time);
  const tb = parseMatchTimestamp(b.date, b.time);
  if (ta !== tb) return tb - ta;
  return `${b.date || ''} ${b.time || ''}`.localeCompare(`${a.date || ''} ${a.time || ''}`);
}

function FootballMatchCard({
  match,
  tournament,
  teamById,
  venueById,
  showIcs = false,
}: {
  match: EnrichedFootballMatch;
  tournament: NonNullable<ReturnType<typeof usePublicHubData>['tournament']>;
  teamById: Map<string, Team>;
  venueById: Map<string, Venue>;
  showIcs?: boolean;
}) {
  const home = match.homeTeamId ? teamById.get(match.homeTeamId) : null;
  const away = match.awayTeamId ? teamById.get(match.awayTeamId) : null;
  const venue = match.venueId ? venueById.get(match.venueId) : null;
  const done = isMatchCompleted(match);
  const explicitVenue = match.venueName?.trim();
  const mapHref = normalizeGoogleMapUrl(match.venueMapUrl);
  const isVenueUnbooked =
    !explicitVenue && Boolean(match.venueStatus && /chưa đặt/i.test(match.venueStatus));
  const venueLabel = isVenueUnbooked
    ? venue?.name
      ? `${venue.name} · Chưa đặt sân`
      : 'Chưa đặt sân'
    : explicitVenue || venue?.name || tournament.venues?.[0]?.name || 'Đã đặt sân';

  const statusPill =
    match.status === 'live' ? (
      <PublicStatusPill status="live" />
    ) : match.status === 'postponed' ? (
      <PublicStatusPill status="warning" label="HOÃN" />
    ) : done ? (
      <PublicStatusPill status="finished" />
    ) : (
      <PublicStatusPill status="upcoming" />
    );

  return (
    <div className="bg-[#212E3B] border border-white/10 hover:border-[#FF4655]/60 transition p-4 flex flex-col gap-3 rounded-[5px]">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#A3ABB3]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 bg-[#0F1923] border border-white/10 text-[#ECE8E1] font-bold uppercase tracking-wider">
            Bóng đá · {match.displayCode || match.code}
          </span>
          {(match.displayGroup || match.groupId) && (
            <span>{match.displayGroup || `Bảng ${match.groupId}`}</span>
          )}
          {match.date && (
            <span className="truncate tabular-nums">
              · {match.date} {match.time}
            </span>
          )}
        </div>
        {statusPill}
      </div>

      <Link
        to={`/tran/${match.id}`}
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 group"
      >
        <div className="flex items-center justify-end gap-2.5 min-w-0">
          <span className="text-sm font-bold text-[#F9F9F9] group-hover:text-[#FF7A85] transition truncate text-right">
            {home ? home.name : formatTeamSource(match.homeSource)}
          </span>
          <TeamCrest
            name={home?.name || '?'}
            shortName={home?.shortName}
            logo={home?.logo}
            color={home?.color}
            size="sm"
          />
        </div>

        <div className="px-3 py-1 bg-[#0F1923] border border-white/10 text-center min-w-[74px] rounded-[5px]">
          {done || match.status === 'live' ? (
            <div className="font-anton text-lg tracking-wider tabular-nums text-[#F9F9F9]">
              {match.score?.home ?? 0} - {match.score?.away ?? 0}
              {match.penalties && (
                <div className="text-[10px] font-body text-amber-300">
                  ({match.penalties.home}-{match.penalties.away} PEN)
                </div>
              )}
            </div>
          ) : (
            <span className="font-anton text-sm tracking-widest text-[#FF4655]">VS</span>
          )}
        </div>

        <div className="flex items-center gap-2.5 min-w-0">
          <TeamCrest
            name={away?.name || '?'}
            shortName={away?.shortName}
            logo={away?.logo}
            color={away?.color}
            size="sm"
          />
          <span className="text-sm font-bold text-[#F9F9F9] group-hover:text-[#FF7A85] transition truncate">
            {away ? away.name : formatTeamSource(match.awaySource)}
          </span>
        </div>
      </Link>

      <div className="flex items-center justify-between gap-2 text-[11px] text-[#A3ABB3] pt-2 border-t border-white/5">
        {mapHref ? (
          <a
            href={mapHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 truncate text-[#ECE8E1] hover:text-[#FF7A85] transition"
            title="Mở vị trí sân trên Google Maps"
          >
            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#3FB68B]" />
            <span className="truncate">{venueLabel}</span>
            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase text-sky-400 shrink-0">
              <ExternalLink className="w-3 h-3" />
              Bản đồ
            </span>
          </a>
        ) : (
          <span className={`flex items-center gap-1 truncate ${isVenueUnbooked ? 'text-amber-300' : ''}`}>
            <MapPin className={`w-3.5 h-3.5 shrink-0 ${isVenueUnbooked ? 'text-amber-400' : 'text-[#FF4655]'}`} />
            {venueLabel}
          </span>
        )}
        <div className="flex items-center gap-3 shrink-0">
          {showIcs && match.date && (
            <button
              type="button"
              onClick={() =>
                downloadMatchIcs({
                  match,
                  homeTeam: home,
                  awayTeam: away,
                  venue,
                  tournament,
                })
              }
              className="inline-flex items-center gap-1 text-[#ECE8E1] hover:text-[#FF7A85] cursor-pointer"
            >
              <CalendarPlus className="w-3.5 h-3.5" />
              Lưu lịch
            </button>
          )}
          <Link to={`/tran/${match.id}`} className="text-[#FF7A85] hover:underline font-semibold">
            Chi tiết →
          </Link>
        </div>
      </div>
    </div>
  );
}

function EsportsMatchCard({
  match,
  gameLabel,
  roundLabel,
}: {
  match: ScheduleMatch;
  gameLabel: string;
  roundLabel?: string;
}) {
  const pill =
    match.status === 'live' ? (
      <PublicStatusPill status="live" />
    ) : match.status === 'done' ? (
      <PublicStatusPill status="finished" />
    ) : match.status === 'next' ? (
      <PublicStatusPill status="warning" label="SẮP ĐẤU" />
    ) : (
      <PublicStatusPill status="upcoming" />
    );

  return (
    <div className="bg-[#212E3B] border border-white/10 p-4 flex flex-col gap-3 rounded-[5px]">
      <div className="flex items-center justify-between gap-2 text-[11px] text-[#A3ABB3]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="px-2 py-0.5 bg-[#0F1923] border border-white/10 text-[#ECE8E1] font-bold uppercase tracking-wider">
            {gameLabel} · {match.boLabel}
          </span>
          {roundLabel && <span className="truncate">· {roundLabel}</span>}
        </div>
        {pill}
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex items-center justify-end gap-2.5 min-w-0">
          <span className="text-sm font-bold text-[#F9F9F9] truncate text-right">
            {match.teamAName}
          </span>
          <TeamCrest name={match.teamAName} logo={match.teamALogo} color="#2B82FF" size="sm" />
        </div>
        <div className="px-3 py-1 bg-[#0F1923] border border-white/10 text-center min-w-[70px] rounded-[5px]">
          {match.status === 'live' || match.status === 'done' ? (
            <span className="font-anton text-lg tabular-nums text-[#F9F9F9]">
              {match.scoreA} - {match.scoreB}
            </span>
          ) : (
            <span className="font-anton text-sm tracking-widest text-[#FF4655]">VS</span>
          )}
        </div>
        <div className="flex items-center gap-2.5 min-w-0">
          <TeamCrest name={match.teamBName} logo={match.teamBLogo} color="#FF4655" size="sm" />
          <span className="text-sm font-bold text-[#F9F9F9] truncate">{match.teamBName}</span>
        </div>
      </div>
    </div>
  );
}

/* ==================== 01. TRANG CHỦ CÔNG KHAI (/) ==================== */
export function PublicHomePage() {
  const data = usePublicHubData();
  const [discipline] = useDisciplineFilter();
  const {
    tournament,
    esportsSchedule,
    esportsDraw,
    esportsKind,
    lqLive,
    valLive,
    sheetMatches,
    registrations,
    hubConfig,
    loading,
  } = data;

  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );
  const venueById = useMemo(
    () => new Map((tournament?.venues || []).map((v) => [v.id, v])),
    [tournament]
  );

  const enrichedHomeFootball = useMemo(
    () => enrichFootballMatchesWithSheets(tournament?.matches || [], sheetMatches, teamById),
    [tournament?.matches, sheetMatches, teamById]
  );

  const liveFootball = useMemo(
    () => enrichedHomeFootball.filter((m) => m.status === 'live'),
    [enrichedHomeFootball]
  );
  const scheduledUpcomingFootball = useMemo(
    () =>
      enrichedHomeFootball
        .filter(
          (m) =>
            (m.status === 'scheduled' || m.status === 'postponed') &&
            hasSpecificSchedule(m)
        )
        .sort(compareUpcomingMatches),
    [enrichedHomeFootball]
  );

  const upcomingFootball = useMemo(
    () =>
      enrichedHomeFootball
        .filter((m) => m.status === 'scheduled' || m.status === 'postponed')
        .sort(compareUpcomingMatches)
        .slice(0, 6),
    [enrichedHomeFootball]
  );
  const recentFootball = useMemo(
    () =>
      enrichedHomeFootball
        .filter((m) => isMatchCompleted(m))
        .slice(-6)
        .reverse(),
    [enrichedHomeFootball]
  );

  const esportsMatches = useMemo(() => {
    const scheduleList = esportsSchedule?.matches || [];
    const targetDis =
      discipline === 'valorant' || discipline === 'lq' ? discipline : null;
    const sheetEsports = (sheetMatches || [])
      .filter((m) =>
        targetDis
          ? m.visible && m.discipline === targetDis
          : m.visible && (m.discipline === 'valorant' || m.discipline === 'lq')
      )
      .map((m) => ({
        id: m.id,
        boLabel: m.matchLabel || (m.discipline === 'valorant' ? 'VALORANT' : 'LIÊN QUÂN'),
        teamAName: m.team1,
        teamALogo: '',
        teamBName: m.team2,
        teamBLogo: '',
        scoreA: m.score1 ?? 0,
        scoreB: m.score2 ?? 0,
        status: (m.status === 'Đang diễn ra'
          ? 'live'
          : m.status === 'Kết thúc' || (m.score1 != null && m.score2 != null)
          ? 'done'
          : 'vs') as 'live' | 'done' | 'vs' | 'next',
      }));
    if (sheetEsports.length > 0) return sheetEsports;
    return scheduleList;
  }, [esportsSchedule?.matches, sheetMatches, discipline]);
  const esportsGameLabel =
    discipline === 'valorant'
      ? 'Valorant'
      : discipline === 'lq'
      ? 'Liên Quân Mobile'
      : esportsSchedule?.gameLabel || 'Esports';

  const groupIds = useMemo(() => {
    const set = new Set<string>();
    (tournament?.teams || []).forEach((t) => {
      if (t.groupId) set.add(t.groupId);
    });
    return Array.from(set).sort();
  }, [tournament]);

  const [selectedGroup, setSelectedGroup] = useState<string>('A');
  const [scheduleTab, setScheduleTab] = useState<'today' | 'upcoming' | 'done'>('today');
  const activeGroup = groupIds.includes(selectedGroup) ? selectedGroup : groupIds[0] || '';
  const standings = useMemo(() => {
    if (!tournament || !activeGroup) return [];
    const groupTeamIds = tournament.teams
      .filter((t) => t.groupId === activeGroup)
      .map((t) => t.id);
    return calculateStandings({
      teamIds: groupTeamIds,
      teams: tournament.teams,
      matches: tournament.matches,
      rules: tournament.rules,
      groupId: activeGroup,
    });
  }, [tournament, activeGroup]);

  const stats = useMemo(
    () => (tournament ? calculateTournamentStats(tournament) : null),
    [tournament]
  );

  const {
    totalTeamsCount,
    totalMatchesCount,
    playedMatchesCount,
    remainingMatchesCount,
    totalDaysCount,
  } = useMemo(() => {
    const fbTeams = tournament?.teams.length || 0;
    const valTeamSet = new Set<string>();
    const lqTeamSet = new Set<string>();

    (registrations || []).forEach((r) => {
      if (r.status !== 'approved') return;
      const name = r.teamName.trim().toLowerCase();
      if (!name) return;
      if (r.discipline === 'valorant') valTeamSet.add(name);
      if (r.discipline === 'lq') lqTeamSet.add(name);
    });

    (sheetMatches || []).forEach((m) => {
      const t1 = m.team1.trim().toLowerCase();
      const t2 = m.team2.trim().toLowerCase();
      if (m.discipline === 'valorant') {
        if (t1 && t1 !== 'tbd') valTeamSet.add(t1);
        if (t2 && t2 !== 'tbd') valTeamSet.add(t2);
      } else if (m.discipline === 'lq') {
        if (t1 && t1 !== 'tbd') lqTeamSet.add(t1);
        if (t2 && t2 !== 'tbd') lqTeamSet.add(t2);
      }
    });

    (esportsDraw?.poolTeams || []).forEach((t) => {
      const name = t.name.trim().toLowerCase();
      if (!name) return;
      if (esportsKind === 'valorant') valTeamSet.add(name);
      else lqTeamSet.add(name);
    });

    const fbMatches = enrichedHomeFootball.length;
    const fbPlayed = enrichedHomeFootball.filter((m) => isMatchCompleted(m)).length;

    const valSheetList = (sheetMatches || []).filter((m) => m.discipline === 'valorant');
    const lqSheetList = (sheetMatches || []).filter((m) => m.discipline === 'lq');
    const valSheetMatches = valSheetList.length;
    const lqSheetMatches = lqSheetList.length;

    const isSheetDone = (m: SheetMatchItem) =>
      m.status === 'Kết thúc' || (m.score1 != null && m.score2 != null);
    const valSheetPlayed = valSheetList.filter(isSheetDone).length;
    const lqSheetPlayed = lqSheetList.filter(isSheetDone).length;
    const esportsDoneCount = esportsMatches.filter((m) => m.status === 'done').length;

    const valPlayed =
      esportsKind === 'valorant'
        ? Math.max(valSheetPlayed, esportsDoneCount)
        : valSheetPlayed;
    const lqPlayed =
      esportsKind === 'lq'
        ? Math.max(lqSheetPlayed, esportsDoneCount)
        : lqSheetPlayed;

    const activeEsportsMatches =
      esportsKind === 'valorant'
        ? Math.max(valSheetMatches, esportsMatches.length) + lqSheetMatches
        : Math.max(lqSheetMatches, esportsMatches.length) + valSheetMatches;

    const dateSet = new Set<string>();
    (tournament?.matches || []).forEach((m) => {
      if (m.date && !/chưa/i.test(m.date)) dateSet.add(m.date.trim());
    });
    (sheetMatches || []).forEach((m) => {
      if (m.matchDate && !/chưa/i.test(m.matchDate)) dateSet.add(m.matchDate.trim());
    });

    const teamsTotal =
      discipline === 'football'
        ? fbTeams
        : discipline === 'valorant'
        ? valTeamSet.size
        : discipline === 'lq'
        ? lqTeamSet.size
        : fbTeams + valTeamSet.size + lqTeamSet.size;

    const matchesTotal =
      discipline === 'football'
        ? fbMatches
        : discipline === 'valorant'
        ? esportsKind === 'valorant'
          ? Math.max(valSheetMatches, esportsMatches.length)
          : valSheetMatches
        : discipline === 'lq'
        ? esportsKind === 'lq'
          ? Math.max(lqSheetMatches, esportsMatches.length)
          : lqSheetMatches
        : fbMatches + activeEsportsMatches;

    const matchesPlayed =
      discipline === 'football'
        ? fbPlayed
        : discipline === 'valorant'
        ? valPlayed
        : discipline === 'lq'
        ? lqPlayed
        : fbPlayed + valPlayed + lqPlayed;

    return {
      totalTeamsCount: teamsTotal,
      totalMatchesCount: matchesTotal,
      playedMatchesCount: matchesPlayed,
      remainingMatchesCount: Math.max(0, matchesTotal - matchesPlayed),
      totalDaysCount: dateSet.size || 12,
    };
  }, [
    discipline,
    tournament,
    enrichedHomeFootball,
    registrations,
    sheetMatches,
    esportsDraw,
    esportsKind,
    esportsMatches,
  ]);

  const showFootball = discipline === 'all' || discipline === 'football';
  const showEsports =
    discipline === 'all' ||
    ((discipline === 'lq' || discipline === 'valorant') && esportsKind === discipline);
  const activeEsportsLive =
    discipline === 'valorant' ? valLive : discipline === 'lq' ? lqLive : valLive || lqLive;

  const heroMeta =
    discipline === 'valorant'
      ? {
          eyebrow: 'VALORANT · FIT ESPORT S2',
          eyebrowColor: 'text-[#FF4655]',
          headline: 'VALORANT.\nCHIẾN THUẬT 5V5.',
          subline:
            'Thể thức BO3 · Map Veto 7 bản đồ thi đấu · Trực tiếp tại Hội trường & Trực tuyến.',
          artTop: 'VALORANT · MAP VETO',
          artTitle: 'VAL\nFIT\nS2',
          artBottom: 'ASCENT · BIND · HAVEN · LOTUS · SPLIT',
          roomLink: '/phat-song',
          roomLabel: 'XEM TRỰC TIẾP',
        }
      : discipline === 'lq'
      ? {
          eyebrow: 'LIÊN QUÂN MOBILE · FIT ESPORT S2',
          eyebrowColor: 'text-[#F59E0B]',
          headline: 'LIÊN QUÂN MOBILE.\nĐẤU TRƯỜNG 5V5.',
          subline:
            'Thể thức BO3 / BO5 · Cấm & Chọn tướng · Thi đấu vòng tròn & Loại trực tiếp.',
          artTop: 'LIÊN QUÂN · BAN/PICK',
          artTitle: 'AOV\nFIT\nS2',
          artBottom: 'CẤM TƯỚNG · CHỌN ĐỘI HÌNH',
          roomLink: '/phat-song',
          roomLabel: 'XEM TRỰC TIẾP',
        }
      : discipline === 'football'
      ? {
          eyebrow: 'BÓNG ĐÁ NAM · FIT CUP S3',
          eyebrowColor: 'text-[#3FB68B]',
          headline: 'BÓNG ĐÁ NAM.\nFIT CUP S3.',
          subline:
            'Giải bóng đá sinh viên Khoa CNTT · Vòng bảng tính điểm & Loại trực tiếp từ Tứ kết.',
          artTop: 'BÓNG ĐÁ NAM · SÂN CỎ',
          artTitle: 'FIT\nCUP\nS3',
          artBottom: (tournament?.venues?.[0]?.name || hubConfig.venueSummary || 'SÂN CỎ FIT CUP S3').toUpperCase(),
          roomLink: '/lich-dau?bo-mon=bong-da',
          roomLabel: 'XEM LỊCH BÓNG ĐÁ',
        }
      : {
          eyebrow: hubConfig.seasonBadge,
          eyebrowColor: 'text-[#FF4655]',
          headline: hubConfig.heroHeadline,
          subline: hubConfig.heroSubheadline,
          artTop: 'HÌNH ẢNH GIẢI ĐẤU',
          artTitle: 'FIT\nCUP\nS3',
          artBottom: 'BÓNG ĐÁ / VALORANT / LIÊN QUÂN',
          roomLink: '/phat-song',
          roomLabel: 'XEM TRỰC TIẾP',
        };

  const knockoutMatches = useMemo(() => {
    const koStage = tournament?.stages.find((s) => s.type === 'knockout');
    if (!tournament || !koStage) return [];
    return tournament.matches.filter((m) => m.stageId === koStage.id);
  }, [tournament]);

  const nextMatch = scheduledUpcomingFootball[0] || null;
  const topLeader = standings[0];
  const topLeaderTeam = topLeader ? teamById.get(topLeader.teamId) : null;
  const topScorer = stats?.topScorers?.[0] || null;

  const visibleScheduleFootball = useMemo(() => {
    if (scheduleTab === 'today') {
      return [...liveFootball, ...upcomingFootball].slice(0, 4);
    }
    if (scheduleTab === 'upcoming') {
      return upcomingFootball.slice(0, 4);
    }
    return recentFootball.slice(0, 4);
  }, [scheduleTab, liveFootball, upcomingFootball, recentFootball]);

  const visibleScheduleEsports = useMemo(() => {
    if (scheduleTab === 'today') return esportsMatches.slice(0, 3);
    if (scheduleTab === 'upcoming')
      return esportsMatches.filter((m) => m.status === 'vs' || m.status === 'next').slice(0, 3);
    return esportsMatches.filter((m) => m.status === 'done').slice(0, 3);
  }, [scheduleTab, esportsMatches]);

  return (
    <PublicShell
      data={data}
      pageTitle="Trung tâm giải đấu"
      pageDescription="Trang thông tin chính thức giải đấu FIT CUP Khoa CNTT - NEU: lịch thi đấu, bảng xếp hạng, nhánh đấu và trực tiếp."
    >
      {/* 1. HERO BAND (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-7">
          {/* Eyebrow */}
          <div className="flex flex-wrap items-center gap-3 pub-root text-[12px] font-bold uppercase tracking-[0.12em]">
            {loading && discipline === 'all' ? (
              <span className="inline-block h-4 w-56 bg-white/10 animate-pulse rounded" />
            ) : (
              <>
                <span className={heroMeta.eyebrowColor}>{heroMeta.eyebrow}</span>
                <span className="text-[#A3ABB3]">// SÂN CHƠI CỦA KHOA</span>
              </>
            )}
          </div>

          {/* Hero Main */}
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_420px] gap-8 items-center">
            {loading && discipline === 'all' ? (
              <div className="space-y-4">
                <div className="h-20 sm:h-24 w-4/5 bg-white/10 animate-pulse rounded" />
                <div className="h-16 sm:h-20 w-3/5 bg-white/10 animate-pulse rounded" />
                <div className="h-7 w-72 bg-white/10 animate-pulse rounded" />
                <div className="h-4 w-96 max-w-full bg-white/10 animate-pulse rounded" />
                <div className="h-12 w-full max-w-2xl bg-white/10 animate-pulse rounded" />
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link to={heroMeta.roomLink} className="pub-btn-primary py-5 px-8">
                    {heroMeta.roomLabel}
                  </Link>
                  <Link to="/lich-dau" className="pub-btn-secondary py-5 px-8">
                    LỊCH THI ĐẤU
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <h1 className="font-anton text-[48px] sm:text-[64px] lg:text-[80px] leading-[1.2] text-[#F9F9F9] uppercase whitespace-pre-line">
                  {heroMeta.headline}
                </h1>
                <div className="pub-ui font-bold text-[22px] sm:text-[24px] leading-[34px] text-[#ECE8E1]">
                  {hubConfig.tournamentTitle}
                </div>
                <div className="text-[13px] text-[#A3ABB3]">
                  22/11/2026 — 07/01/2027 · {hubConfig.venueSummary}
                </div>
                <p className="pub-ui font-normal text-[17px] sm:text-[18px] leading-[25px] text-[#F9F9F9] max-w-2xl">
                  {heroMeta.subline}
                </p>
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link to={heroMeta.roomLink} className="pub-btn-primary py-5 px-8">
                    {heroMeta.roomLabel}
                  </Link>
                  <Link to="/lich-dau" className="pub-btn-secondary py-5 px-8">
                    LỊCH THI ĐẤU
                  </Link>
                </div>
              </div>
            )}

            {/* Right Key Art Card — Dynamic Agent / Hero / Football Showcase */}
            <HeroShowcaseCard
              discipline={discipline}
              artTop={heroMeta.artTop}
              artTitle={heroMeta.artTitle}
              artBottom={heroMeta.artBottom}
              footballTeamsCount={tournament?.teams.length || 0}
              footballMatchesCount={tournament?.matches.length || 0}
              venueName={tournament?.venues?.[0]?.name || hubConfig.venueSummary}
            />
          </div>

          {activeEsportsLive && (discipline === 'lq' || discipline === 'valorant') && (
            <div className="bg-[#1A242E] border border-[#343434] p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                ● TRẬN {discipline === 'valorant' ? 'VALORANT' : 'LIÊN QUÂN'} ĐANG MỞ PHÒNG
              </div>
              <div className="pub-ui font-bold text-[16px] text-[#F9F9F9]">
                {activeEsportsLive.teamAName} {activeEsportsLive.scoreA} : {activeEsportsLive.scoreB}{' '}
                {activeEsportsLive.teamBName}
              </div>
              <Link
                to={heroMeta.roomLink}
                className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] hover:text-[#FF4655]"
              >
                THEO DÕI →
              </Link>
            </div>
          )}

          {/* Tournament Stats Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 pt-2">
            {[
              { value: loading ? '—' : totalTeamsCount, label: 'ĐỘI THAM DỰ', sub: null },
              {
                value: loading ? '—' : totalMatchesCount,
                label: 'TRẬN ĐẤU',
                sub: loading
                  ? null
                  : `${playedMatchesCount} đã đấu · Còn ${remainingMatchesCount} trận`,
              },
              { value: loading ? '—' : totalDaysCount, label: 'NGÀY THI ĐẤU', sub: null },
              { value: loading ? '—' : hubConfig.prizePool, label: 'TỔNG GIẢI THƯỞNG', sub: null },
            ].map((st) => (
              <div key={st.label} className="space-y-1">
                <div className="pub-ui font-bold text-[28px] leading-[39px] text-[#F9F9F9] tabular-nums">
                  {st.value}
                </div>
                <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                  {st.label}
                </div>
                {st.sub && (
                  <div className="text-[11px] font-semibold text-[#3FB68B] tabular-nums">
                    {st.sub}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Countdown Strip */}
          <div className="bg-[#212E3B] px-4 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                TRẬN TIẾP THEO
              </span>
              <span className="pub-ui font-bold text-[16px] text-[#F9F9F9]">
                {nextMatch
                  ? `${nextMatch.date || ''} ${nextMatch.time || ''} · ${
                      (nextMatch.homeTeamId && teamById.get(nextMatch.homeTeamId)?.shortName) ||
                      formatTeamSource(nextMatch.homeSource)
                    } vs ${
                      (nextMatch.awayTeamId && teamById.get(nextMatch.awayTeamId)?.shortName) ||
                      formatTeamSource(nextMatch.awaySource)
                    }`
                  : 'Đang cập nhật lịch thi đấu kế tiếp'}
              </span>
            </div>
            <Link
              to="/lich-dau"
              className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655] hover:underline"
            >
              XEM LỊCH ĐẤU →
            </Link>
          </div>
        </div>
      </section>

      {/* 2. LIVE STRIP (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 pub-ui font-bold text-[18px] uppercase text-[#F9F9F9]">
              <span className="text-[#FF4655]">●</span> ĐANG DIỄN RA
            </div>
            <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
              {loading ? 'ĐANG TẢI...' : 'CẬP NHẬT TRỰC TIẾP'}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {showFootball &&
              tournament &&
              [...liveFootball, ...upcomingFootball].slice(0, 3).map((m) => (
                <FootballMatchCard
                  key={m.id}
                  match={m}
                  tournament={tournament}
                  teamById={teamById}
                  venueById={venueById}
                />
              ))}
            {showEsports &&
              esportsMatches.slice(0, showFootball && liveFootball.length + upcomingFootball.length > 0 ? 1 : 3).map((m) => (
                <EsportsMatchCard
                  key={m.id}
                  match={m}
                  gameLabel={esportsGameLabel}
                  roundLabel={esportsSchedule?.roundName}
                />
              ))}
            {!loading &&
              liveFootball.length === 0 &&
              upcomingFootball.length === 0 &&
              esportsMatches.length === 0 && (
                <div className="md:col-span-3 bg-[#212E3B] border border-[#343434] p-6 text-center text-xs text-[#A3ABB3]">
                  Hiện chưa có trận đấu đang diễn ra. Hãy xem lịch thi đấu hoặc bật dữ liệu mẫu trong trang Quản trị BTC.
                </div>
              )}
          </div>
        </div>
      </section>

      {/* 3. SCHEDULE & RESULTS (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-5">
          <div className="space-y-1.5">
            <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#A3ABB3]">
              01 / THEO DÕI MÙA GIẢI
            </div>
            <h2 className="font-anton text-[32px] leading-[1.15] uppercase text-[#F9F9F9]">
              LỊCH THI ĐẤU & KẾT QUẢ
            </h2>
            <p className="text-[13px] text-[#A3ABB3]">
              Cập nhật những trận đấu đáng chú ý trong ngày.
            </p>
          </div>

          {/* Schedule Tabs */}
          <div className="flex items-center gap-8 border-b border-[#343434] pb-2">
            {[
              { key: 'today' as const, label: 'HÔM NAY' },
              { key: 'upcoming' as const, label: 'SẮP TỚI' },
              { key: 'done' as const, label: 'KẾT QUẢ' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setScheduleTab(t.key)}
                className={`text-[13px] font-bold uppercase tracking-[0.06em] pb-2 -mb-[9px] border-b-2 transition cursor-pointer ${
                  scheduleTab === t.key
                    ? 'text-[#F9F9F9] border-[#FF4655]'
                    : 'text-[#A3ABB3] border-transparent hover:text-[#F9F9F9]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Schedule List */}
          <div className="space-y-2">
            {showFootball &&
              tournament &&
              visibleScheduleFootball.map((m) => (
                <FootballMatchCard
                  key={m.id}
                  match={m}
                  tournament={tournament}
                  teamById={teamById}
                  venueById={venueById}
                />
              ))}
            {showEsports &&
              visibleScheduleEsports.map((m) => (
                <EsportsMatchCard
                  key={m.id}
                  match={m}
                  gameLabel={esportsGameLabel}
                  roundLabel={esportsSchedule?.roundName}
                />
              ))}
            {(() => {
              const shownFootballCodes = new Set(
                (showFootball ? visibleScheduleFootball : []).map((m) => m.code.toLowerCase())
              );
              return (data.sheetMatches || [])
                .filter((sm) => sm.visible && (discipline === 'all' || sm.discipline === discipline))
                .map((sm) => ({ sm, resolved: resolveSheetMatch(sm, tournament) }))
                .filter(({ resolved }) => {
                  if (resolved.linkedCode && shownFootballCodes.has(resolved.linkedCode.toLowerCase())) {
                    return false;
                  }
                  const isDone = resolved.status === 'Kết thúc';
                  if (scheduleTab === 'done') return isDone;
                  if (scheduleTab === 'upcoming') return !isDone;
                  return true;
                })
                .slice(0, 6)
                .map(({ sm, resolved }) => {
                  const hasScore = resolved.score1 != null && resolved.score2 != null;
                  return (
                    <div
                      key={sm.id}
                      className="bg-[#212E3B] border border-[#343434] px-5 py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                          {sm.matchLabel}
                          {resolved.linkedCode ? ` · ${resolved.linkedCode}` : ''}
                          {resolved.groupName ? ` · ${resolved.groupName}` : ''} · {sm.matchDate} · {sm.matchTime} · {sm.venueStatus}
                        </div>
                        <div className="pub-ui font-bold text-[16px] text-[#F9F9F9] flex items-center gap-2.5">
                          <span>{sm.team1}</span>
                          {hasScore ? (
                            <span className="px-2.5 py-0.5 bg-[#0F1923] border border-[#343434] font-anton text-[18px] tracking-wider text-[#F9F9F9] tabular-nums">
                              {resolved.score1} - {resolved.score2}
                            </span>
                          ) : (
                            <span className="text-[#FF4655]">vs</span>
                          )}
                          <span>{sm.team2}</span>
                        </div>
                        {sm.banPickSummary && (
                          <div className="text-[11px] text-[#A3ABB3]">{sm.banPickSummary}</div>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-1 text-[11px] font-bold uppercase ${
                          resolved.status === 'Đã xác nhận'
                            ? 'bg-sky-500/20 text-sky-300'
                            : resolved.status === 'Đang diễn ra'
                            ? 'bg-[#FF4655]/20 text-[#FF6B77]'
                            : resolved.status === 'Kết thúc'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {resolved.status}
                      </span>
                    </div>
                  );
                });
            })()}
            {visibleScheduleFootball.length === 0 &&
              visibleScheduleEsports.length === 0 &&
              (data.sheetMatches || []).filter(
                (sm) => sm.visible && (discipline === 'all' || sm.discipline === discipline)
              ).length === 0 && (
              <div className="bg-[#212E3B] border border-[#343434] p-6 text-center text-xs text-[#A3ABB3]">
                Không có trận đấu trong mục này.
              </div>
            )}
          </div>

          <div>
            <Link
              to="/lich-dau"
              className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#F9F9F9] hover:text-[#FF4655] transition"
            >
              XEM TOÀN BỘ LỊCH THI ĐẤU →
            </Link>
          </div>
        </div>
      </section>

      {/* 4. STANDINGS — LIGHT PAPER BAND (#ECE8E1) */}
      {showFootball && tournament && groupIds.length > 0 && (
        <section className="bg-[#ECE8E1] text-[#0F1923] border-b border-[#343434]/20">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-5">
            <div className="space-y-1.5">
              <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#0F1923]">
                02 / BÓNG ĐÁ
              </div>
              <h2 className="font-anton text-[32px] leading-[1.15] uppercase text-[#0F1923]">
                BẢNG XẾP HẠNG
              </h2>
              <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#0F1923]/75">
                KẾT QUẢ ĐÃ HOÀN TẤT · VÒNG BẢNG
              </div>
            </div>

            <div className="flex items-center gap-6">
              {groupIds.map((gid) => (
                <button
                  key={gid}
                  type="button"
                  onClick={() => setSelectedGroup(gid)}
                  className={`text-[13px] font-bold uppercase tracking-[0.06em] pb-1 border-b-2 transition cursor-pointer ${
                    activeGroup === gid
                      ? 'text-[#0F1923] border-[#FF4655]'
                      : 'text-[#0F1923]/60 border-transparent hover:text-[#0F1923]'
                  }`}
                >
                  BẢNG {gid}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto border border-[#343434]">
              <table className="w-full text-[13px]">
                <thead className="bg-[#0F1923] text-[#F9F9F9] uppercase">
                  <tr>
                    <th className="py-3 px-4 text-left font-bold w-16">HẠNG</th>
                    <th className="py-3 px-4 text-left font-bold">ĐỘI TUYỂN</th>
                    <th className="py-3 px-3 text-center font-bold">TR</th>
                    <th className="py-3 px-3 text-center font-bold">TH</th>
                    <th className="py-3 px-3 text-center font-bold">H</th>
                    <th className="py-3 px-3 text-center font-bold">B</th>
                    <th className="py-3 px-3 text-center font-bold">BT</th>
                    <th className="py-3 px-3 text-center font-bold">BB</th>
                    <th className="py-3 px-3 text-center font-bold">HS</th>
                    <th className="py-3 px-4 text-center font-bold">ĐIỂM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#343434]/30 bg-[#ECE8E1] text-[#0F1923]">
                  {standings.map((row, idx) => {
                    const t = teamById.get(row.teamId);
                    return (
                      <tr
                        key={row.teamId}
                        className={`hover:bg-black/5 ${
                          idx < 2 ? 'border-l-4 border-l-emerald-600' : ''
                        }`}
                      >
                        <td className="py-3 px-4 font-bold tabular-nums">
                          {String(row.rank).padStart(2, '0')}
                        </td>
                        <td className="py-3 px-4 font-semibold">
                          <Link
                            to={`/doi-tuyen/${row.teamId}`}
                            className="hover:text-[#FF4655] transition"
                          >
                            {t?.name || row.teamId}
                          </Link>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums">{row.played}</td>
                        <td className="py-3 px-3 text-center tabular-nums">{row.won}</td>
                        <td className="py-3 px-3 text-center tabular-nums">{row.drawn}</td>
                        <td className="py-3 px-3 text-center tabular-nums">{row.lost}</td>
                        <td className="py-3 px-3 text-center tabular-nums">{row.goalsFor}</td>
                        <td className="py-3 px-3 text-center tabular-nums">{row.goalsAgainst}</td>
                        <td className="py-3 px-3 text-center tabular-nums">
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>
                        <td className="py-3 px-4 text-center font-bold tabular-nums">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
              <span className="text-[#0F1923]/75">
                Xếp hạng theo điểm, hiệu số rồi số bàn thắng. Đội top đầu mỗi bảng đi tiếp vào vòng loại trực tiếp.
              </span>
              <Link
                to="/bang-xep-hang"
                className="font-bold uppercase tracking-[0.06em] text-[#0F1923] hover:text-[#FF4655]"
              >
                XEM ĐẦY ĐỦ →
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* 5. BRACKET PREVIEW (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-5">
          <div className="space-y-1.5">
            <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#A3ABB3]">
              03 / CHẶNG ĐƯỜNG ĐẾN CHUNG KẾT
            </div>
            <h2 className="font-anton text-[32px] leading-[1.15] uppercase text-[#F9F9F9]">
              SƠ ĐỒ NHÁNH ĐẤU
            </h2>
            <p className="text-[13px] text-[#A3ABB3]">
              Các cặp đấu được xác định sau khi kết thúc vòng bảng.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {(knockoutMatches.length > 0
              ? knockoutMatches.slice(0, 3).map((m) => ({
                  stage: m.code,
                  home: (m.homeTeamId && teamById.get(m.homeTeamId)?.name) || formatTeamSource(m.homeSource),
                  away: (m.awayTeamId && teamById.get(m.awayTeamId)?.name) || formatTeamSource(m.awaySource),
                }))
              : [
                  { stage: 'TỨ KẾT', home: 'Nhất bảng A', away: 'Nhì bảng B' },
                  { stage: 'BÁN KẾT', home: 'Thắng tứ kết 1', away: 'Thắng tứ kết 2' },
                  { stage: 'CHUNG KẾT', home: 'Thắng bán kết 1', away: 'Thắng bán kết 2' },
                ]
            ).map((node, i) => (
              <div
                key={i}
                className="bg-[#212E3B] border border-[#343434] p-5 space-y-2.5"
              >
                <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                  {node.stage}
                </div>
                <div className="pub-ui font-bold text-[18px] text-[#F9F9F9]">{node.home}</div>
                <div className="text-[13px] text-[#A3ABB3]">{node.away}</div>
              </div>
            ))}
          </div>

          <div>
            <Link
              to="/nhanh-dau"
              className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#F9F9F9] hover:text-[#FF4655]"
            >
              XEM TOÀN BỘ NHÁNH ĐẤU →
            </Link>
          </div>
        </div>
      </section>

      {/* 6. TOURNAMENT INFORMATION — LIGHT PAPER BAND (#ECE8E1) */}
      <section className="bg-[#ECE8E1] text-[#0F1923] border-b border-[#343434]/20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
          <div className="space-y-1.5">
            <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#0F1923]">
              04 / THÔNG TIN GIẢI
            </div>
            <h2 className="font-anton text-[32px] leading-[1.15] uppercase text-[#0F1923]">
              MỘT MÙA GIẢI. BA BỘ MÔN.
            </h2>
            <p className="text-[15px] text-[#0F1923]/80">
              Từ vòng bảng đến chung kết, các đội tranh tài qua từng chặng để chạm tới ngôi vô địch.
            </p>
          </div>

          {/* 3 Dark Fact Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'THỂ THỨC', body: hubConfig.formatSummary },
              { title: 'ĐỊA ĐIỂM', body: hubConfig.venueSummary },
              { title: 'GIẢI THƯỞNG', body: `Tổng giá trị giải thưởng ${hubConfig.prizePool}.` },
            ].map((fact) => (
              <div key={fact.title} className="bg-[#0F1923] text-[#F9F9F9] p-5 space-y-2">
                <div className="text-[13px] font-bold uppercase tracking-[0.08em]">
                  {fact.title}
                </div>
                <div className="text-[13px] text-[#ECE8E1]/85 leading-relaxed">
                  {fact.body}
                </div>
              </div>
            ))}
          </div>

          {/* 6-step Timeline */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pt-2">
            {hubConfig.timeline.map((step, i) => (
              <div key={step.id} className="space-y-1 border-t-2 border-[#0F1923]/20 pt-3">
                <div className="text-[12px] font-bold text-[#FF4655]">0{i + 1}</div>
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#0F1923]">
                  {step.title}
                </div>
                <div className="text-[13px] text-[#0F1923]/75">{step.dateLabel}</div>
              </div>
            ))}
          </div>

          {/* Registration / Info Accent Band */}
          <div
            className="p-6 flex flex-wrap items-center justify-between gap-4"
            style={{
              background: 'linear-gradient(135deg, #FF3342 0%, #FF7D66 71%)',
            }}
          >
            <div className="space-y-1 text-[#0F1923]">
              <div className="pub-ui font-bold text-[18px] uppercase">
                SẴN SÀNG CỔ VŨ & ĐĂNG KÝ?
              </div>
              <div className="text-[13px] font-medium">
                Theo dõi điều lệ, lịch thi đấu và nộp hồ sơ đội tham gia mùa giải mới.
              </div>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                to="/thong-tin-giai"
                className="bg-[#0F1923] hover:bg-[#1A242E] text-[#F9F9F9] px-5 py-3.5 text-[13px] font-bold uppercase tracking-[0.06em] transition"
              >
                XEM THÔNG TIN GIẢI →
              </Link>
              {hubConfig.registrationOpen && (
                <Link
                  to="/dang-ky"
                  className="bg-[#ECE8E1] hover:bg-white text-[#0F1923] px-5 py-3.5 text-[13px] font-bold uppercase tracking-[0.06em] transition"
                >
                  ĐĂNG KÝ ĐỘI →
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 7. HIGHLIGHTS (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-5">
          <div className="space-y-1.5">
            <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#A3ABB3]">
              05 / NHỮNG GƯƠNG MẶT NỔI BẬT
            </div>
            <h2 className="font-anton text-[32px] leading-[1.15] uppercase text-[#F9F9F9]">
              ĐIỂM NHẤN MÙA GIẢI
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              to={topLeaderTeam ? `/doi-tuyen/${topLeaderTeam.id}` : '/doi-tuyen'}
              className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] transition p-5 space-y-2"
            >
              <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                ĐỘI DẪN ĐẦU BẢNG {activeGroup || 'A'}
              </div>
              <div className="pub-ui font-bold text-[20px] text-[#F9F9F9]">
                {topLeaderTeam?.name || 'Khoa CNTT'}
              </div>
              <div className="text-[13px] text-[#A3ABB3]">
                {topLeader ? `${topLeader.points} điểm · Bóng đá` : 'Đang cập nhật'}
              </div>
            </Link>

            <Link
              to={topScorer ? `/tuyen-thu/${topScorer.playerId}` : '/doi-tuyen'}
              className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] transition p-5 space-y-2"
            >
              <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                CẦU THỦ NỔI BẬT
              </div>
              <div className="pub-ui font-bold text-[20px] text-[#F9F9F9]">
                {topScorer ? topScorer.player.fullName : 'Đang cập nhật'}
              </div>
              <div className="text-[13px] text-[#A3ABB3]">
                {topScorer
                  ? `${topScorer.goals} bàn thắng · ${topScorer.team?.name || ''}`
                  : 'Vua phá lưới mùa giải'}
              </div>
            </Link>

            <Link
              to="/lich-dau"
              className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] transition p-5 space-y-2"
            >
              <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                TÂM ĐIỂM TIẾP THEO
              </div>
              <div className="pub-ui font-bold text-[20px] text-[#F9F9F9]">
                {esportsMatches[0]?.teamAName || 'FIT ESPORT S2'}
              </div>
              <div className="text-[13px] text-[#A3ABB3]">
                {esportsMatches[0]
                  ? `vs ${esportsMatches[0].teamBName} · ${esportsGameLabel}`
                  : 'Liên Quân Mobile & Valorant'}
              </div>
            </Link>
          </div>

          <div>
            <Link
              to="/doi-tuyen"
              className="text-[13px] font-bold uppercase tracking-[0.06em] text-[#F9F9F9] hover:text-[#FF4655]"
            >
              KHÁM PHÁ CÁC ĐỘI TUYỂN →
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}

/* ==================== 02. LỊCH THI ĐẤU (/lich-dau) ==================== */
export function PublicSchedulePage() {
  const data = usePublicHubData();
  const [discipline] = useDisciplineFilter();
  const { tournament, esportsSchedule, esportsDraw, esportsKind } = data;

  const [dateFilter, setDateFilter] = useState('all');
  const [groupFilter, setGroupFilter] = useState('all');
  const [teamFilter, setTeamFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [viewMode, setViewMode] = useState<'list' | 'group' | 'week'>('list');
  const [exportRatio, setExportRatio] = useState<FanpageRatio>('1080x1080');
  const cardRef = useRef<HTMLDivElement>(null);

  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );
  const venueById = useMemo(
    () => new Map((tournament?.venues || []).map((v) => [v.id, v])),
    [tournament]
  );

  const enrichedFootballMatches = useMemo<EnrichedFootballMatch[]>(
    () =>
      enrichFootballMatchesWithSheets(
        tournament?.matches || [],
        data.sheetMatches,
        teamById
      ),
    [tournament?.matches, teamById, data.sheetMatches]
  );

  const allDates = useMemo(() => {
    const s = new Set<string>();
    enrichedFootballMatches.forEach((m) => m.date && s.add(m.date));
    return Array.from(s).sort();
  }, [enrichedFootballMatches]);

  const allGroups = useMemo(() => {
    const s = new Set<string>();
    enrichedFootballMatches.forEach((m) => m.groupId && s.add(m.groupId));
    return Array.from(s).sort();
  }, [enrichedFootballMatches]);

  const filteredFootball = useMemo(() => {
    return enrichedFootballMatches
      .filter((m) => (dateFilter === 'all' ? true : m.date === dateFilter))
      .filter((m) => (groupFilter === 'all' ? true : m.groupId === groupFilter))
      .filter((m) =>
        teamFilter === 'all' ? true : m.homeTeamId === teamFilter || m.awayTeamId === teamFilter
      )
      .filter((m) => {
        if (statusFilter === 'all') return true;
        if (statusFilter === 'done') return isMatchCompleted(m);
        return m.status === statusFilter;
      })
      .sort(compareScheduleMatches);
  }, [enrichedFootballMatches, dateFilter, groupFilter, teamFilter, statusFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, EnrichedFootballMatch[]>();
    filteredFootball.forEach((m) => {
      let k: string;
      if (viewMode === 'group') {
        k = m.groupId ? `BẢNG ${m.groupId}` : 'VÒNG LOẠI TRỰC TIẾP';
      } else if (m.date) {
        k = m.date;
      } else if (m.time) {
        k = 'ĐÃ CÓ GIỜ · CHƯA CHỐT NGÀY';
      } else {
        k = m.groupId ? `BẢNG ${m.groupId} · CHƯA ẤN ĐỊNH NGÀY` : 'CHƯA ẤN ĐỊNH NGÀY';
      }
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(m);
    });
    return Array.from(map.entries());
  }, [filteredFootball, viewMode]);

  const esportsTeamById = useMemo(
    () => new Map((esportsDraw?.poolTeams || []).map((t) => [t.id, t])),
    [esportsDraw]
  );

  const esportsRoundRobin = useMemo(() => {
    if (!esportsDraw?.poolTeams?.length) return [];
    return generateRoundRobin(
      esportsDraw.poolTeams.map((t) => t.id),
      1
    );
  }, [esportsDraw]);

  const showFootball = discipline === 'all' || discipline === 'football';
  const showEsports =
    discipline === 'all' || discipline === 'lq' || discipline === 'valorant';

  return (
    <PublicShell data={data} pageTitle="Lịch thi đấu">
      {/* 1. Page introduction (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-3">
          <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
            TRUNG TÂM GIẢI ĐẤU / LỊCH THI ĐẤU
          </div>
          <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#FF4655]">
            02 / LỊCH & KẾT QUẢ
          </div>
          <h1 className="font-anton text-[40px] sm:text-[52px] leading-[1.12] uppercase text-[#F9F9F9]">
            LỊCH THI ĐẤU
          </h1>
          <p className="text-[14px] text-[#A3ABB3] max-w-2xl">
            Theo dõi lịch, kết quả và địa điểm thi đấu của cả ba bộ môn.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-[12px]">
            <span className="font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
              {data.hubConfig.tournamentTitle}
            </span>
            <span className="text-[#A3ABB3]">22/11/2026 — 07/01/2027</span>
          </div>
        </div>
      </section>

      {/* 2. Filters and controls (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-8 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="pub-ui font-bold text-[16px] uppercase tracking-[0.06em] text-[#F9F9F9]">
              BỘ LỌC TRẬN ĐẤU
            </h2>
            <button
              type="button"
              onClick={() => {
                setDateFilter('all');
                setGroupFilter('all');
                setTeamFilter('all');
                setStatusFilter('all');
              }}
              className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#FF4655] cursor-pointer"
            >
              XÓA BỘ LỌC
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                NGÀY
              </label>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full bg-[#212E3B] border border-[#343434] px-3 py-2.5 text-[13px] text-[#F9F9F9]"
              >
                <option value="all">Tất cả ngày</option>
                {allDates.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                BẢNG
              </label>
              <select
                value={groupFilter}
                onChange={(e) => setGroupFilter(e.target.value)}
                className="w-full bg-[#212E3B] border border-[#343434] px-3 py-2.5 text-[13px] text-[#F9F9F9]"
              >
                <option value="all">Tất cả bảng</option>
                {allGroups.map((g) => (
                  <option key={g} value={g}>Bảng {g}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                ĐỘI TUYỂN
              </label>
              <select
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                className="w-full bg-[#212E3B] border border-[#343434] px-3 py-2.5 text-[13px] text-[#F9F9F9]"
              >
                <option value="all">Tất cả đội</option>
                {(tournament?.teams || []).map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                TRẠNG THÁI
              </label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full bg-[#212E3B] border border-[#343434] px-3 py-2.5 text-[13px] text-[#F9F9F9]"
              >
                <option value="all">Mọi trạng thái</option>
                <option value="live">Đang đấu</option>
                <option value="scheduled">Sắp diễn ra</option>
                <option value="done">Đã kết thúc</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Primary content (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-anton text-[32px] uppercase text-[#F9F9F9]">
              LỊCH & KẾT QUẢ
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={exportRatio}
                onChange={(e) => setExportRatio(e.target.value as FanpageRatio)}
                className="bg-[#212E3B] border border-[#343434] px-3 py-2.5 text-xs text-[#F9F9F9]"
              >
                <option value="1080x1080">1080×1080</option>
                <option value="1080x1350">1080×1350</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  cardRef.current &&
                  exportElementAsFanpagePng(
                    cardRef.current,
                    exportRatio,
                    'fitcup-lich-dau'
                  )
                }
                className="pub-btn-primary py-2.5 px-6"
              >
                <Download className="w-3.5 h-3.5" />
                XUẤT PNG LỊCH ĐẤU
              </button>
            </div>
          </div>

          {/* View tabs */}
          <div className="flex items-center gap-8 border-b border-[#343434] pb-2">
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`text-[13px] font-bold uppercase tracking-[0.06em] pb-2 -mb-[9px] border-b-2 transition cursor-pointer ${
                viewMode === 'list'
                  ? 'text-[#F9F9F9] border-[#FF4655]'
                  : 'text-[#A3ABB3] border-transparent hover:text-[#F9F9F9]'
              }`}
            >
              DANH SÁCH
            </button>
            <button
              type="button"
              onClick={() => setViewMode('group')}
              className={`text-[13px] font-bold uppercase tracking-[0.06em] pb-2 -mb-[9px] border-b-2 transition cursor-pointer ${
                viewMode === 'group'
                  ? 'text-[#F9F9F9] border-[#FF4655]'
                  : 'text-[#A3ABB3] border-transparent hover:text-[#F9F9F9]'
              }`}
            >
              THEO BẢNG
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`text-[13px] font-bold uppercase tracking-[0.06em] pb-2 -mb-[9px] border-b-2 transition cursor-pointer ${
                viewMode === 'week'
                  ? 'text-[#F9F9F9] border-[#FF4655]'
                  : 'text-[#A3ABB3] border-transparent hover:text-[#F9F9F9]'
              }`}
            >
              LỊCH TUẦN
            </button>
          </div>

          <div ref={cardRef} className="space-y-8">
            {showFootball && tournament && (
              <div className="space-y-6">
                {groupedByDate.length === 0 ? (
                  <div className="bg-[#212E3B] border border-[#343434] p-8 text-center text-sm text-[#A3ABB3]">
                    Không có trận bóng đá nào khớp bộ lọc.
                  </div>
                ) : viewMode === 'week' ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {groupedByDate.map(([date, list]) => (
                      <div key={date} className="bg-[#212E3B] border border-[#343434] p-4 space-y-3">
                        <div className="font-anton text-lg text-[#FF4655] border-b border-[#343434] pb-2">
                          {date}
                        </div>
                        <div className="space-y-2.5">
                          {list.map((m) => (
                            <FootballMatchCard
                              key={m.id}
                              match={m}
                              tournament={tournament}
                              teamById={teamById}
                              venueById={venueById}
                              showIcs
                            />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  groupedByDate.map(([date, list]) => (
                    <div key={date} className="space-y-3">
                      <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#F9F9F9]">
                        {date} ({list.length} TRẬN)
                      </div>
                      <div className="space-y-2">
                        {list.map((m) => (
                          <FootballMatchCard
                            key={m.id}
                            match={m}
                            tournament={tournament}
                            teamById={teamById}
                            venueById={venueById}
                            showIcs
                          />
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {showEsports && (
              <div className="space-y-4">
                <div className="font-anton text-2xl uppercase text-[#F9F9F9]">
                  LỊCH THI ĐẤU{' '}
                  {discipline === 'valorant'
                    ? 'VALORANT'
                    : discipline === 'lq'
                    ? 'LIÊN QUÂN MOBILE'
                    : `ESPORTS (${esportsSchedule?.gameLabel || 'LIÊN QUÂN / VALORANT'})`}
                </div>
                {(discipline === 'all' || esportsKind === discipline) &&
                esportsSchedule?.matches?.length ? (
                  <div className="space-y-2">
                    {esportsSchedule.matches.map((m) => (
                      <EsportsMatchCard
                        key={m.id}
                        match={m}
                        gameLabel={esportsSchedule.gameLabel || 'Esports'}
                        roundLabel={esportsSchedule.roundName}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="bg-[#212E3B] border border-[#343434] p-6 text-[13px] text-[#A3ABB3]">
                    Chưa có lịch thi đấu cho bộ môn{' '}
                    {discipline === 'valorant' ? 'Valorant' : 'Liên Quân Mobile'}.
                  </div>
                )}

                {(discipline === 'all' || esportsKind === discipline) &&
                  esportsRoundRobin.length > 0 && (
                    <div className="bg-[#212E3B] border border-[#343434] p-5 space-y-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#FF4655]">
                        Lịch vòng tròn từ danh sách bốc thăm Esports ({esportsDraw?.poolTeams.length || 0} đội)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {esportsRoundRobin.map((r) => (
                          <div key={r.round} className="bg-[#0F1923] border border-[#343434] p-3 space-y-1.5">
                            <div className="text-xs font-bold text-[#ECE8E1]">Lượt {r.round}</div>
                            {r.pairings.map((p, idx) => (
                              <div key={idx} className="text-xs text-[#A3ABB3] flex items-center justify-between">
                                <span className="text-[#F9F9F9]">{esportsTeamById.get(p.home)?.name || p.home}</span>
                                <span className="text-[#FF4655] font-bold px-1.5">vs</span>
                                <span className="text-[#F9F9F9]">{esportsTeamById.get(p.away)?.name || p.away}</span>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}
          </div>

          <div className="text-[12px] text-[#A3ABB3]">
            Hiển thị theo giờ Việt Nam (GMT+7). Bấm "Lưu lịch" trên từng trận để thêm vào Google/Apple Calendar.
          </div>

          {/* Danh sách trận đấu do BTC công bố từ Sheets / Excel (nhóm theo Bảng và đồng bộ tỉ số) */}
          {(() => {
            const visibleSheets = (data.sheetMatches || [])
              .filter((sm) => sm.visible && (discipline === 'all' || sm.discipline === discipline))
              .map((sm) => ({ sm, resolved: resolveSheetMatch(sm, tournament) }));
            if (visibleSheets.length === 0) return null;

            const grouped = new Map<string, typeof visibleSheets>();
            visibleSheets.forEach((item) => {
              const key = item.resolved.groupName?.trim() || 'CHUNG';
              if (!grouped.has(key)) grouped.set(key, []);
              grouped.get(key)!.push(item);
            });
            const entries = Array.from(grouped.entries());

            return (
              <div className="space-y-6 pt-6 border-t border-[#343434]">
                <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9]">
                  DANH SÁCH TRẬN ĐẤU ĐÃ CẬP NHẬT
                </h2>
                {entries.map(([grpName, list]) => (
                  <div key={grpName} className="space-y-2.5">
                    {(entries.length > 1 || grpName !== 'CHUNG') && (
                      <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                        {grpName} ({list.length} trận)
                      </div>
                    )}
                    <div className="border border-[#343434] overflow-x-auto">
                      <table className="w-full min-w-[820px] text-left border-collapse text-[13px]">
                        <thead>
                          <tr className="bg-[#1A242E] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                            <th className="px-4 py-3">Trận</th>
                            <th className="px-4 py-3">Đội 1</th>
                            <th className="px-4 py-3 text-center">Tỉ số</th>
                            <th className="px-4 py-3">Đội 2</th>
                            <th className="px-4 py-3">Ngày thi đấu</th>
                            <th className="px-4 py-3">Giờ thi đấu</th>
                            <th className="px-4 py-3">Trạng thái</th>
                            <th className="px-4 py-3">Sân</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#343434]">
                          {list.map(({ sm, resolved }) => (
                            <tr key={sm.id} className="bg-[#212E3B]">
                              <td className="px-4 py-3 font-bold text-[#F9F9F9]">
                                <div>
                                  {sm.matchLabel}
                                  {resolved.linkedCode ? (
                                    <span className="ml-1.5 text-[10px] font-bold text-[#A3ABB3]">
                                      ({resolved.linkedCode})
                                    </span>
                                  ) : null}
                                </div>
                                {sm.banPickSummary && (
                                  <div className="text-[11px] font-normal text-[#A3ABB3] mt-0.5">
                                    {sm.banPickSummary}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <span className="font-semibold text-[#F9F9F9] mr-2">{sm.team1}</span>
                                <span
                                  className={`text-[10px] font-bold uppercase px-1.5 py-0.5 ${
                                    sm.team1Status === 'Đã xác nhận'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-red-500/20 text-red-300'
                                  }`}
                                >
                                  {sm.team1Status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-center font-anton text-[16px] text-[#F9F9F9] tabular-nums">
                                {resolved.score1 != null && resolved.score2 != null
                                  ? `${resolved.score1} - ${resolved.score2}`
                                  : '—'}
                              </td>
                              <td className="px-4 py-3">
                                <span className="font-semibold text-[#F9F9F9] mr-2">{sm.team2}</span>
                                <span
                                  className={`text-[10px] font-bold uppercase px-1.5 py-0.5 ${
                                    sm.team2Status === 'Đã xác nhận'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-red-500/20 text-red-300'
                                  }`}
                                >
                                  {sm.team2Status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-[#F9F9F9]">{sm.matchDate}</td>
                              <td className="px-4 py-3 text-[#F9F9F9]">{sm.matchTime}</td>
                              <td className="px-4 py-3">
                                <span
                                  className={`text-[11px] font-bold uppercase px-2 py-0.5 ${
                                    resolved.status === 'Đã xác nhận'
                                      ? 'bg-sky-500/20 text-sky-300'
                                      : resolved.status === 'Đang diễn ra'
                                      ? 'bg-[#FF4655]/20 text-[#FF6B77]'
                                      : resolved.status === 'Kết thúc'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : 'bg-amber-500/20 text-amber-300'
                                  }`}
                                >
                                  {resolved.status}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-[#A3ABB3]">
                                <div className="flex flex-col gap-0.5">
                                  <span className={sm.venueName?.trim() ? 'text-[#F9F9F9] font-semibold' : ''}>
                                    {sm.venueName?.trim() || sm.venueStatus}
                                  </span>
                                  {normalizeGoogleMapUrl(sm.venueMapUrl) && (
                                    <a
                                      href={normalizeGoogleMapUrl(sm.venueMapUrl)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                      Google Map
                                    </a>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      </section>
    </PublicShell>
  );
}

/* ==================== 03. BẢNG XẾP HẠNG (/bang-xep-hang) ==================== */
export function PublicStandingsPage() {
  const data = usePublicHubData();
  const [discipline] = useDisciplineFilter();
  const { tournament, esportsDraw, esportsKind } = data;
  const cardRef = useRef<HTMLDivElement>(null);

  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );

  const groupIds = useMemo(() => {
    const s = new Set<string>();
    (tournament?.teams || []).forEach((t) => t.groupId && s.add(t.groupId));
    return Array.from(s).sort();
  }, [tournament]);

  const showFootball = discipline === 'all' || discipline === 'football';
  const showValorant = discipline === 'all' || discipline === 'valorant';
  const showLq = discipline === 'all' || discipline === 'lq';
  const showEsports =
    discipline === 'all' || discipline === 'lq' || discipline === 'valorant';

  const [approvedRegs, setApprovedRegs] = useState<PublicRegistration[]>([]);
  useEffect(() => {
    fetchPublicRegistrations().then((list) =>
      setApprovedRegs(list.filter((r) => r.status === 'approved'))
    );
  }, []);

  const valorantSheetList = useMemo(
    () => (data.sheetMatches || []).filter((m) => m.visible && m.discipline === 'valorant'),
    [data.sheetMatches]
  );
  const lqSheetList = useMemo(
    () => (data.sheetMatches || []).filter((m) => m.visible && m.discipline === 'lq'),
    [data.sheetMatches]
  );

  const standingsMatchStats = useMemo(() => {
    const fbMatches = enrichFootballMatchesWithSheets(
      tournament?.matches || [],
      data.sheetMatches,
      teamById
    );
    const fbTotal = fbMatches.length;
    const fbPlayed = fbMatches.filter((m) => isMatchCompleted(m)).length;

    const isSheetDone = (m: SheetMatchItem) =>
      m.status === 'Kết thúc' || (m.score1 != null && m.score2 != null);
    const valTotal = valorantSheetList.length;
    const valPlayed = valorantSheetList.filter(isSheetDone).length;
    const lqTotal = lqSheetList.length;
    const lqPlayed = lqSheetList.filter(isSheetDone).length;

    const total =
      discipline === 'football'
        ? fbTotal
        : discipline === 'valorant'
        ? valTotal
        : discipline === 'lq'
        ? lqTotal
        : fbTotal + valTotal + lqTotal;
    const played =
      discipline === 'football'
        ? fbPlayed
        : discipline === 'valorant'
        ? valPlayed
        : discipline === 'lq'
        ? lqPlayed
        : fbPlayed + valPlayed + lqPlayed;

    return {
      total,
      played,
      remaining: Math.max(0, total - played),
      fbTotal,
      fbPlayed,
      fbRemaining: Math.max(0, fbTotal - fbPlayed),
    };
  }, [discipline, tournament?.matches, data.sheetMatches, teamById, valorantSheetList, lqSheetList]);

  const valorantStandings = useMemo(
    () =>
      computeEsportsStandings({
        teamNames: approvedRegs
          .filter((r) => r.discipline === 'valorant')
          .map((r) => r.teamName),
        matches: valorantSheetList,
        scoring: data.hubConfig.esportsScoring,
      }),
    [approvedRegs, valorantSheetList, data.hubConfig.esportsScoring]
  );

  const lqStandings = useMemo(
    () =>
      computeEsportsStandings({
        teamNames: approvedRegs
          .filter((r) => r.discipline === 'lq')
          .map((r) => r.teamName),
        matches: lqSheetList,
        scoring: data.hubConfig.esportsScoring,
      }),
    [approvedRegs, lqSheetList, data.hubConfig.esportsScoring]
  );

  return (
    <PublicShell data={data} pageTitle="Bảng xếp hạng">
      {/* 1. Page introduction (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-3">
          <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
            TRUNG TÂM GIẢI ĐẤU / BẢNG XẾP HẠNG
          </div>
          <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#FF4655]">
            03 / VÒNG BẢNG
          </div>
          <h1 className="font-anton text-[40px] sm:text-[52px] leading-[1.12] uppercase text-[#F9F9F9]">
            BẢNG XẾP HẠNG
          </h1>
          <p className="text-[14px] text-[#A3ABB3] max-w-2xl">
            Theo dõi thứ hạng các đội và hành trình giành vé vào vòng loại trực tiếp.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1 text-[12px]">
            <span className="font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
              {data.hubConfig.tournamentTitle}
            </span>
            <span className="text-[#A3ABB3]">22/11/2026 — 07/01/2027</span>
            <span className="px-2.5 py-0.5 bg-[#212E3B] border border-white/10 text-[#3FB68B] font-bold uppercase tracking-[0.06em] tabular-nums">
              Đã đấu: {standingsMatchStats.played} trận · Còn lại: {standingsMatchStats.remaining} trận
            </span>
          </div>
        </div>
      </section>

      {/* 2. Primary content — Light Paper Band (#ECE8E1) */}
      {showFootball && (
        <section className="bg-[#ECE8E1] text-[#0F1923] border-b border-[#343434]/20">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-anton text-[32px] uppercase text-[#0F1923]">
                BẢNG XẾP HẠNG · BÓNG ĐÁ
              </h2>
              <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#0F1923]/75">
                CHỈ TÍNH CÁC TRẬN ĐÃ KẾT THÚC · ĐÃ ĐẤU {standingsMatchStats.fbPlayed}/{standingsMatchStats.fbTotal} TRẬN (CÒN {standingsMatchStats.fbRemaining} TRẬN)
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                cardRef.current &&
                exportElementAsFanpagePng(
                  cardRef.current,
                  '1080x1080',
                  'fitcup-bang-xep-hang'
                )
              }
              className="bg-[#0F1923] hover:bg-[#1A242E] text-[#F9F9F9] px-5 py-3 text-[12px] font-bold uppercase tracking-[0.08em] inline-flex items-center gap-2 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              XUẤT ẢNH BXH
            </button>
          </div>

          <div ref={cardRef} className="space-y-8">
            {showFootball && tournament && (
              <div className="space-y-8">
                {(groupIds.length ? groupIds : ['']).map((gid) => {
                  const groupTeamIds = (gid
                    ? tournament.teams.filter((t) => t.groupId === gid)
                    : tournament.teams
                  ).map((t) => t.id);
                  const rows = calculateStandings({
                    teamIds: groupTeamIds,
                    teams: tournament.teams,
                    matches: tournament.matches,
                    rules: tournament.rules,
                    groupId: gid || null,
                  });
                  return (
                    <div key={gid || 'all'} className="space-y-3">
                      {gid && (
                        <div className="flex items-center justify-between">
                          <h3 className="pub-ui font-bold text-[18px] uppercase text-[#0F1923]">
                            {`BẢNG ${gid} · BÓNG ĐÁ`}
                          </h3>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                            Top 2 đi tiếp
                          </span>
                        </div>
                      )}
                      <div className="overflow-x-auto border border-[#343434]">
                        <table className="w-full text-[13px]">
                          <thead className="bg-[#0F1923] text-[#F9F9F9] uppercase">
                            <tr>
                              <th className="py-3 px-4 text-left font-bold w-16">HẠNG</th>
                              <th className="py-3 px-4 text-left font-bold">ĐỘI TUYỂN</th>
                              <th className="py-3 px-2.5 text-center font-bold">TR</th>
                              <th className="py-3 px-2.5 text-center font-bold">TH</th>
                              <th className="py-3 px-2.5 text-center font-bold">H</th>
                              <th className="py-3 px-2.5 text-center font-bold">B</th>
                              <th className="py-3 px-2.5 text-center font-bold">BT</th>
                              <th className="py-3 px-2.5 text-center font-bold">BB</th>
                              <th className="py-3 px-2.5 text-center font-bold">HS</th>
                              <th className="py-3 px-3 text-center font-bold">ĐIỂM</th>
                              <th className="py-3 px-3 text-center font-bold">PHONG ĐỘ</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#343434]/30 bg-[#ECE8E1] text-[#0F1923]">
                            {rows.map((r, i) => {
                              const tm = teamById.get(r.teamId);
                              return (
                                <tr
                                  key={r.teamId}
                                  className={`hover:bg-black/5 ${
                                    i < 2 ? 'border-l-4 border-l-emerald-600' : ''
                                  }`}
                                >
                                  <td className="py-3 px-4 font-bold tabular-nums">
                                    {String(r.rank).padStart(2, '0')}
                                  </td>
                                  <td className="py-3 px-4 font-semibold">
                                    <Link
                                      to={`/doi-tuyen/${r.teamId}`}
                                      className="flex items-center gap-2.5 hover:text-[#FF4655]"
                                    >
                                      <TeamCrest
                                        name={tm?.name || r.teamId}
                                        shortName={tm?.shortName}
                                        logo={tm?.logo}
                                        color={tm?.color}
                                        size="sm"
                                      />
                                      <span>{tm?.name || r.teamId}</span>
                                    </Link>
                                  </td>
                                  <td className="py-3 px-2.5 text-center tabular-nums">{r.played}</td>
                                  <td className="py-3 px-2.5 text-center tabular-nums">{r.won}</td>
                                  <td className="py-3 px-2.5 text-center tabular-nums">{r.drawn}</td>
                                  <td className="py-3 px-2.5 text-center tabular-nums">{r.lost}</td>
                                  <td className="py-3 px-2.5 text-center tabular-nums">{r.goalsFor}</td>
                                  <td className="py-3 px-2.5 text-center tabular-nums">{r.goalsAgainst}</td>
                                  <td className="py-3 px-2.5 text-center tabular-nums">
                                    {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                                  </td>
                                  <td className="py-3 px-3 text-center font-bold tabular-nums">
                                    {r.points}
                                  </td>
                                  <td className="py-3 px-3 text-center">
                                    <div className="inline-flex items-center gap-1">
                                      {(r.form || []).slice(-5).map((f, fi) => (
                                        <span
                                          key={fi}
                                          className={`w-5 h-5 text-[10px] font-bold flex items-center justify-center ${
                                            f === 'W'
                                              ? 'bg-emerald-600 text-white'
                                              : f === 'D'
                                              ? 'bg-amber-500 text-[#0F1923]'
                                              : 'bg-[#FF4655] text-white'
                                          }`}
                                        >
                                          {f === 'W' ? 'T' : f === 'D' ? 'H' : 'B'}
                                        </span>
                                      ))}
                                      {(!r.form || r.form.length === 0) && (
                                        <span className="text-[#0F1923]/50">—</span>
                                      )}
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-2 border-t border-[#343434]/20 text-[12px] text-[#0F1923]/80">
            <div>T = thắng · H = hòa · B = bại · BT/BB = bàn thắng/bàn bại · HS = hiệu số</div>
            <div className="font-bold uppercase tracking-[0.08em] text-[#0F1923]">ƯU TIÊN XẾP HẠNG</div>
            <div>Điểm số, hiệu số bàn thắng bại, số bàn thắng, kết quả đối đầu; nếu vẫn bằng nhau, BTC áp dụng điều lệ giải.</div>
          </div>
        </div>
      </section>
      )}

      {/* 2b. Esports Standings — Light Paper Band (#ECE8E1) */}
      {(showValorant || showLq) && (
        <section className="bg-[#ECE8E1] text-[#0F1923] border-b border-[#343434]/20">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-10">
            {[
              showValorant
                ? { key: 'valorant', title: 'BẢNG XẾP HẠNG · VALORANT', groups: valorantStandings }
                : null,
              showLq
                ? { key: 'lq', title: 'BẢNG XẾP HẠNG · LIÊN QUÂN MOBILE', groups: lqStandings }
                : null,
            ]
              .filter(Boolean)
              .map((sec) => (
                <div key={sec!.key} className="space-y-5">
                  <div className="space-y-1">
                    <h2 className="font-anton text-[32px] uppercase text-[#0F1923]">
                      {sec!.title}
                    </h2>
                    <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#0F1923]/75">
                      THẮNG = {data.hubConfig.esportsScoring?.win ?? 3} ĐIỂM · HÒA ={' '}
                      {data.hubConfig.esportsScoring?.draw ?? 1} ĐIỂM · THUA ={' '}
                      {data.hubConfig.esportsScoring?.loss ?? 0} ĐIỂM
                    </div>
                  </div>
                  {sec!.groups.length === 0 ? (
                    <div className="bg-white/60 border border-[#343434]/20 p-6 text-sm text-[#0F1923]/75">
                      Chưa có đội hoặc trận đấu nào trong bộ môn này.
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {sec!.groups.map((grp) => (
                        <div key={grp.groupName} className="space-y-2.5">
                          {(sec!.groups.length > 1 || !/bảng xếp hạng chung/i.test(grp.groupName)) && (
                            <h3 className="font-anton text-[22px] uppercase text-[#0F1923]">
                              {grp.groupName}
                            </h3>
                          )}
                          <div className="border border-[#343434]/25 overflow-x-auto bg-white/75">
                            <table className="w-full min-w-[640px] text-left border-collapse">
                              <thead>
                                <tr className="bg-[#0F1923] text-[#F9F9F9] text-[11px] font-bold uppercase tracking-[0.08em]">
                                  <th className="px-4 py-3 w-14">Hạng</th>
                                  <th className="px-4 py-3">Đội tuyển</th>
                                  <th className="px-3 py-3 text-center">Trận</th>
                                  <th className="px-3 py-3 text-center">Thắng</th>
                                  <th className="px-3 py-3 text-center">Hòa</th>
                                  <th className="px-3 py-3 text-center">Thua</th>
                                  <th className="px-3 py-3 text-center">HS</th>
                                  <th className="px-4 py-3 text-right">Điểm</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#343434]/15 text-[14px]">
                                {grp.rows.map((r, idx) => (
                                  <tr key={r.teamName} className={idx < 2 ? 'bg-emerald-500/10' : ''}>
                                    <td className="px-4 py-3 font-anton text-[18px] text-[#0F1923] tabular-nums">
                                      {idx + 1}
                                    </td>
                                    <td className="px-4 py-3 font-bold text-[#0F1923]">{r.teamName}</td>
                                    <td className="px-3 py-3 text-center tabular-nums">{r.played}</td>
                                    <td className="px-3 py-3 text-center tabular-nums">{r.wins}</td>
                                    <td className="px-3 py-3 text-center tabular-nums">{r.draws}</td>
                                    <td className="px-3 py-3 text-center tabular-nums">{r.losses}</td>
                                    <td className="px-3 py-3 text-center tabular-nums">
                                      {r.diff > 0 ? `+${r.diff}` : r.diff}
                                    </td>
                                    <td className="px-4 py-3 text-right font-anton text-[20px] text-[#0F1923] tabular-nums">
                                      {r.points}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
          </div>
        </section>
      )}

      {/* 3. Secondary content (#1A242E) — Esports Standings */}
      {showEsports &&
      (discipline === 'all' || esportsKind === discipline) &&
      esportsDraw?.groups?.length ? (
        <section className="bg-[#1A242E] border-b border-[#343434]">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-5">
            <div className="space-y-1">
              <h2 className="font-anton text-[28px] uppercase text-[#F9F9F9]">
                THỐNG KÊ THEO BỘ MÔN · ESPORTS
              </h2>
              <p className="text-[13px] text-[#A3ABB3]">
                Các bảng đấu từ danh sách bốc thăm ({esportsDraw.title}).
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {esportsDraw.groups.map((g) => (
                <div key={g.id} className="bg-[#212E3B] border border-[#343434] p-5 space-y-2.5">
                  <div className="font-anton text-lg text-[#FF4655] border-b border-[#343434] pb-2">
                    {g.name}
                  </div>
                  {g.slots.map((slot, idx) => (
                    <div key={idx} className="flex items-center justify-between text-xs py-1">
                      <span className="text-[#A3ABB3] font-bold">#{idx + 1}</span>
                      <span className="font-semibold text-[#F9F9F9]">
                        {slot ? slot.name : 'Chờ bốc thăm'}
                      </span>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </PublicShell>
  );
}

/* ==================== 04. SƠ ĐỒ NHÁNH ĐẤU (/nhanh-dau) ==================== */
export function PublicBracketPage() {
  const data = usePublicHubData();
  const { tournament } = data;
  const cardRef = useRef<HTMLDivElement>(null);

  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );

  const knockoutStage = tournament?.stages.find((s) => s.type === 'knockout');
  const koMatches = useMemo(() => {
    if (!tournament || !knockoutStage) return [];
    return tournament.matches.filter((m) => m.stageId === knockoutStage.id);
  }, [tournament, knockoutStage]);

  const rounds = useMemo(() => {
    const map = new Map<number, Match[]>();
    koMatches.forEach((m) => {
      if (!map.has(m.round)) map.set(m.round, []);
      map.get(m.round)!.push(m);
    });
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [koMatches]);

  return (
    <PublicShell data={data} pageTitle="Nhánh đấu">
      {/* 1. Page introduction (#0F1923) */}
      <section className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-10 space-y-3">
          <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
            TRUNG TÂM GIẢI ĐẤU / SƠ ĐỒ NHÁNH ĐẤU
          </div>
          <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#FF4655]">
            04 / VÒNG LOẠI TRỰC TIẾP
          </div>
          <h1 className="font-anton text-[40px] sm:text-[52px] leading-[1.12] uppercase text-[#F9F9F9]">
            SƠ ĐỒ NHÁNH ĐẤU
          </h1>
          <p className="text-[14px] text-[#A3ABB3] max-w-2xl">
            Đường đến chung kết của FIT CUP S3 và FIT ESPORT S2.
          </p>
        </div>
      </section>

      {/* 2. Primary content — Bracket (#1A242E) */}
      <section className="bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-anton text-[32px] uppercase text-[#F9F9F9]">
                VÒNG LOẠI TRỰC TIẾP
              </h2>
              <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                CÁC ĐỘI ĐỨNG ĐẦU MỖI BẢNG TIẾN VÀO NHÁNH ĐẤU
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                cardRef.current &&
                exportElementAsFanpagePng(
                  cardRef.current,
                  '1080x1080',
                  'fitcup-nhanh-dau'
                )
              }
              className="pub-btn-primary py-2.5 px-6"
            >
              <Download className="w-3.5 h-3.5" />
              XUẤT ẢNH NHÁNH
            </button>
          </div>

          <div ref={cardRef}>
            {rounds.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {[
                  {
                    title: 'TỨ KẾT',
                    items: [
                      { code: 'TỨ KẾT 1', a: 'Nhất bảng A', b: 'Hạng 4 bảng B' },
                      { code: 'TỨ KẾT 2', a: 'Nhì bảng B', b: 'Hạng 3 bảng A' },
                    ],
                  },
                  {
                    title: 'BÁN KẾT',
                    items: [
                      { code: 'BÁN KẾT 1', a: 'Thắng tứ kết 1', b: 'Thắng tứ kết 2' },
                    ],
                  },
                  {
                    title: 'CHUNG KẾT',
                    items: [
                      { code: 'CHUNG KẾT', a: 'Thắng bán kết 1', b: 'Thắng bán kết 2' },
                    ],
                  },
                ].map((col) => (
                  <div key={col.title} className="space-y-3">
                    <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#A3ABB3]">
                      {col.title}
                    </div>
                    {col.items.map((item) => (
                      <div key={item.code} className="bg-[#212E3B] border border-[#343434] p-5 space-y-2">
                        <div className="text-[11px] font-bold uppercase text-[#A3ABB3]">{item.code}</div>
                        <div className="pub-ui font-bold text-[18px] text-[#F9F9F9]">{item.a}</div>
                        <div className="text-[13px] text-[#A3ABB3]">{item.b}</div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-x-auto pb-4">
                <div className="flex gap-8 min-w-max items-stretch">
                  {rounds.map(([roundNo, list]) => (
                    <div key={roundNo} className="w-72 flex flex-col justify-around gap-4">
                      <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#FF4655]">
                        VÒNG {roundNo}
                      </div>
                      <div className="flex-1 flex flex-col justify-around gap-4">
                        {list.map((m) => {
                          const home = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
                          const away = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
                          const done = isMatchCompleted(m);
                          return (
                            <Link
                              key={m.id}
                              to={`/tran/${m.id}`}
                              className="block bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] transition p-4 space-y-2"
                            >
                              <div className="flex items-center justify-between text-[11px] text-[#A3ABB3] uppercase">
                                <span className="font-bold">{m.code}</span>
                                <span>{m.date ? `${m.date} ${m.time}` : 'Chờ lịch'}</span>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[14px] font-bold">
                                <span className="truncate text-[#F9F9F9]">
                                  {home ? home.name : formatTeamSource(m.homeSource)}
                                </span>
                                <span className="font-anton text-lg text-[#ECE8E1] tabular-nums">
                                  {done || m.status === 'live' ? m.score?.home ?? 0 : '—'}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 text-[14px] font-bold">
                                <span className="truncate text-[#F9F9F9]">
                                  {away ? away.name : formatTeamSource(m.awaySource)}
                                </span>
                                <span className="font-anton text-lg text-[#ECE8E1] tabular-nums">
                                  {done || m.status === 'live' ? m.score?.away ?? 0 : '—'}
                                </span>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="text-[12px] text-[#A3ABB3]">
            Các cặp đấu được xác định sau khi BTC xác nhận kết quả vòng bảng. Chọn một trận để xem chi tiết.
          </div>
        </div>
      </section>

      {/* 3. Secondary content — Light Paper Band (#ECE8E1) */}
      <section className="bg-[#ECE8E1] text-[#0F1923]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-12 space-y-5">
          <h2 className="font-anton text-[32px] uppercase text-[#0F1923]">
            NHÁNH THẮNG / NHÁNH THUA
          </h2>
          <p className="text-[14px] text-[#0F1923]/80 max-w-2xl">
            Với thể thức hai nhánh của bộ môn esports, đội thua nhánh thắng tiếp tục tranh tài tại nhánh thua để giành vé vào chung kết tổng.
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-3">
              <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#0F1923]">
                NHÁNH THẮNG
              </div>
              <div className="bg-[#0F1923] text-[#F9F9F9] p-5 space-y-1.5">
                <div className="text-[11px] font-bold text-[#A3ABB3]">TRẬN 1</div>
                <div className="pub-ui font-bold text-[18px]">Hạt giống số 1</div>
                <div className="text-[13px] text-[#A3ABB3]">Hạt giống số 4</div>
              </div>
            </div>
            <div className="space-y-3">
              <div className="text-[12px] font-bold uppercase tracking-[0.1em] text-[#0F1923]">
                NHÁNH THUA
              </div>
              <div className="bg-[#0F1923] text-[#F9F9F9] p-5 space-y-1.5">
                <div className="text-[11px] font-bold text-[#A3ABB3]">CHUNG KẾT NHÁNH THUA</div>
                <div className="pub-ui font-bold text-[18px]">Thắng nhánh thua 1</div>
                <div className="text-[13px] text-[#A3ABB3]">Thua chung kết nhánh thắng</div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
