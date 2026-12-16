import { useCallback, useEffect, useState } from 'react';
import { fetchAppConfig, fetchFootballLeagues, saveAppConfig } from './api';
import type { Match, Tournament } from './football/types';
import type { ScheduleState } from '../stores/scheduleStore';
import type { DrawState } from '../stores/drawStore';
import type { ThemeConfig } from '../stores/themeStore';

export type DisciplineKey = 'all' | 'football' | 'lq' | 'valorant';

export interface TimelineStep {
  id: string;
  title: string;
  dateLabel: string;
  status: 'done' | 'active' | 'upcoming';
  description?: string;
}

export interface PublicHubConfig {
  brandLogoUrl?: string;
  brandTitle?: string;
  brandSubtitle?: string;
  tournamentTitle: string;
  seasonBadge: string;
  heroHeadline: string;
  heroSubheadline: string;
  prizePool: string;
  venueSummary: string;
  formatSummary: string;
  rulesSummary: string;
  registrationOpen: boolean;
  registrationDeadline: string;
  timeline: TimelineStep[];
  livestreamUrl: string;
  livestreamTitle: string;
  livestreamChannel: string;
  isLiveStreamActive: boolean;
  contactFanpage: string;
  contactEmail: string;
  esportsScoring?: { win: number; draw: number; loss: number };
}

export const PUBLIC_HUB_CONFIG_KEY = 'public-hub-config-v1';
export const SHEET_MATCHES_KEY = 'sheet-matches-v1';

export interface SheetMatchItem {
  id: string;
  matchLabel: string;
  groupName?: string;
  linkedMatchCode?: string;
  discipline: 'football' | 'lq' | 'valorant';
  team1: string;
  team1Status: 'Đã xác nhận' | 'Chưa xác nhận';
  team2: string;
  team2Status: 'Đã xác nhận' | 'Chưa xác nhận';
  matchDate: string;
  matchTime: string;
  status: 'Đã xác nhận' | 'Chờ BTC xác nhận' | 'Đang diễn ra' | 'Kết thúc' | 'Hoãn';
  venueStatus: string;
  venueName?: string;
  venueMapUrl?: string;
  score1?: number | null;
  score2?: number | null;
  banPickSummary?: string;
  visible: boolean;
}

export async function saveSheetMatches(items: SheetMatchItem[]): Promise<boolean> {
  return saveAppConfig(SHEET_MATCHES_KEY, items);
}

/**
 * Chuẩn hóa link Google Maps hoặc trích xuất URL từ mã nhúng <iframe>.
 */
export function normalizeGoogleMapUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const iframeSrcMatch = trimmed.match(/<iframe[^>]+src=["']([^"']+)["']/i);
  const candidate = (iframeSrcMatch ? iframeSrcMatch[1] : trimmed).trim();
  if (/^https?:\/\//i.test(candidate)) return candidate;
  if (/^(maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.com|www\.google\.com\/maps)/i.test(candidate)) {
    return `https://${candidate}`;
  }
  return '';
}

/**
 * Đồng bộ kết quả từ Biên bản trận đấu (Bóng đá / Liên Quân / Valorant)
 * về danh sách trận đấu chung (sheet-matches-v1) trên backend để Frontend tự hiển thị.
 */
export async function syncResultToSheetMatches(params: {
  discipline: 'football' | 'lq' | 'valorant';
  team1: string;
  team2: string;
  score1: number;
  score2: number;
  linkedCode?: string;
  groupName?: string;
  status?: SheetMatchItem['status'];
  banPickSummary?: string;
}): Promise<boolean> {
  const existing = (await fetchAppConfig<SheetMatchItem[]>(SHEET_MATCHES_KEY)) || [];
  const t1 = normTeamKey(params.team1);
  const t2 = normTeamKey(params.team2);
  const codeKey = normTeamKey(params.linkedCode);
  const nextStatus: SheetMatchItem['status'] = params.status ?? 'Kết thúc';

  let updated = false;
  const next = existing.map((item) => {
    if (item.discipline !== params.discipline) return item;
    if (codeKey && normTeamKey(item.linkedMatchCode) === codeKey) {
      updated = true;
      const isSwapped = normTeamKey(item.team1) === t2 && normTeamKey(item.team2) === t1;
      return {
        ...item,
        score1: isSwapped ? params.score2 : params.score1,
        score2: isSwapped ? params.score1 : params.score2,
        status: nextStatus,
        ...(params.banPickSummary ? { banPickSummary: params.banPickSummary } : {}),
      };
    }
    const it1 = normTeamKey(item.team1);
    const it2 = normTeamKey(item.team2);
    if (it1 === t1 && it2 === t2) {
      updated = true;
      return {
        ...item,
        score1: params.score1,
        score2: params.score2,
        status: nextStatus,
        ...(params.linkedCode ? { linkedMatchCode: params.linkedCode } : {}),
        ...(params.banPickSummary ? { banPickSummary: params.banPickSummary } : {}),
      };
    }
    if (it1 === t2 && it2 === t1) {
      updated = true;
      return {
        ...item,
        score1: params.score2,
        score2: params.score1,
        status: nextStatus,
        ...(params.linkedCode ? { linkedMatchCode: params.linkedCode } : {}),
        ...(params.banPickSummary ? { banPickSummary: params.banPickSummary } : {}),
      };
    }
    return item;
  });

  if (!updated && params.team1.trim() && params.team2.trim()) {
    next.push({
      id: `sm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      matchLabel: params.linkedCode || `Trận ${next.length + 1}`,
      groupName: params.groupName,
      linkedMatchCode: params.linkedCode,
      discipline: params.discipline,
      team1: params.team1.trim(),
      team1Status: 'Đã xác nhận',
      team2: params.team2.trim(),
      team2Status: 'Đã xác nhận',
      matchDate: new Date().toLocaleDateString('vi-VN'),
      matchTime: 'Đã đấu',
      status: nextStatus,
      venueStatus: params.discipline === 'football' ? 'Sân thi đấu' : 'Online / Hội trường',
      score1: params.score1,
      score2: params.score2,
      banPickSummary: params.banPickSummary,
      visible: true,
    });
  }

  return saveSheetMatches(next);
}

/** Parse tab-separated (Google Sheets / Excel) or comma-separated match rows */
export function parseSheetMatchesText(
  rawText: string,
  discipline: 'football' | 'lq' | 'valorant' = 'football'
): SheetMatchItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  const result: SheetMatchItem[] = [];
  let currentGroup = '';

  lines.forEach((line, idx) => {
    const cols = (line.includes('\t') ? line.split('\t') : line.split(',')).map((c) =>
      c.trim()
    );
    const first = (cols[0] || '').toLowerCase();

    // Dòng tiêu đề bảng riêng (VD: "Bảng A" hoặc "Bảng B:")
    if (!cols[1] && !cols[2] && /^(bảng|bang|group)\s+[a-z0-9]+/i.test(cols[0] || '')) {
      currentGroup = (cols[0] || '').replace(/:$/, '').trim();
      return;
    }

    if (
      idx === 0 &&
      (first === 'trận' || first === 'tran' || first === 'stt' || first === 'bảng' || first === 'bang')
    ) {
      return; // skip header row
    }

    // Hỗ trợ cả 10 cột (Bảng | Trận | Đội 1 | ...) và 9 cột (Trận | Đội 1 | ...)
    const hasLeadingGroup = /^(bảng|bang|group)\s+[a-z0-9]+$/i.test(cols[0] || '') && cols.length >= 4;
    const offset = hasLeadingGroup ? 1 : 0;

    const matchLabel = cols[offset] || `Trận ${result.length + 1}`;
    const team1 = cols[offset + 1] || '';
    const t1Raw = (cols[offset + 2] || '').toLowerCase();
    const team1Status: SheetMatchItem['team1Status'] =
      t1Raw.includes('đã') || t1Raw.includes('da') ? 'Đã xác nhận' : 'Chưa xác nhận';
    const team2 = cols[offset + 3] || '';
    const t2Raw = (cols[offset + 4] || '').toLowerCase();
    const team2Status: SheetMatchItem['team2Status'] =
      t2Raw.includes('đã') || t2Raw.includes('da') ? 'Đã xác nhận' : 'Chưa xác nhận';
    const matchDate = cols[offset + 5] || 'Chưa chốt';
    const matchTime = cols[offset + 6] || 'Chưa chốt';
    const stRaw = (cols[offset + 7] || '').toLowerCase();
    let status: SheetMatchItem['status'] = 'Chờ BTC xác nhận';
    if (stRaw.includes('đang')) status = 'Đang diễn ra';
    else if (stRaw.includes('kết thúc') || stRaw.includes('ket thuc')) status = 'Kết thúc';
    else if (stRaw.includes('hoãn') || stRaw.includes('hoan')) status = 'Hoãn';
    else if (stRaw.includes('đã xác nhận') || stRaw.includes('da xac nhan'))
      status = 'Đã xác nhận';
    const venueStatus =
      cols[offset + 8] || (discipline === 'football' ? 'Chưa đặt' : 'Online / Hội trường');

    const trailingGroup = !hasLeadingGroup ? cols[9] || '' : '';
    const extractedFromLabel = matchLabel.match(/(Bảng\s+[A-Za-z0-9]+)/i)?.[1] || '';
    const groupName =
      (hasLeadingGroup ? cols[0] : trailingGroup || extractedFromLabel || currentGroup).trim() ||
      undefined;

    if (!team1 && !team2) return;
    result.push({
      id: `sm-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      matchLabel,
      groupName,
      discipline,
      team1,
      team1Status,
      team2,
      team2Status,
      matchDate,
      matchTime,
      status,
      venueStatus,
      visible: true,
    });
  });

  return result;
}

function normTeamKey(s: string | undefined): string {
  return (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function teamMatchesName(
  team: { name: string; shortName: string } | undefined,
  label: string
): boolean {
  if (!team) return false;
  const k = normTeamKey(label);
  if (!k) return false;
  return normTeamKey(team.name) === k || normTeamKey(team.shortName) === k;
}

/**
 * Đồng bộ kết quả & trạng thái giữa bảng nhập Sheets/Excel (sheetMatches)
 * và bảng trận đấu chính thức của giải (tournament.matches) theo mã trận hoặc cặp đội.
 */
export function resolveSheetMatch(
  sm: SheetMatchItem,
  tournament: Tournament | null
): {
  linkedCode?: string;
  score1: number | null;
  score2: number | null;
  status: SheetMatchItem['status'];
  groupName?: string;
} {
  let score1 = sm.score1 ?? null;
  let score2 = sm.score2 ?? null;
  let status: SheetMatchItem['status'] = sm.status;
  let groupName = sm.groupName;
  let linkedCode = sm.linkedMatchCode?.trim() || undefined;

  if (sm.discipline === 'football' && tournament) {
    const teamById = new Map(tournament.teams.map((t) => [t.id, t]));
    let matched: Match | undefined;
    let swapped = false;

    if (linkedCode) {
      matched = tournament.matches.find(
        (m) => m.code.toLowerCase() === linkedCode!.toLowerCase()
      );
      if (matched) {
        const h = matched.homeTeamId ? teamById.get(matched.homeTeamId) : undefined;
        const a = matched.awayTeamId ? teamById.get(matched.awayTeamId) : undefined;
        if (teamMatchesName(a, sm.team1) && teamMatchesName(h, sm.team2)) {
          swapped = true;
        }
      }
    }

    if (!matched) {
      for (const m of tournament.matches) {
        const h = m.homeTeamId ? teamById.get(m.homeTeamId) : undefined;
        const a = m.awayTeamId ? teamById.get(m.awayTeamId) : undefined;
        if (teamMatchesName(h, sm.team1) && teamMatchesName(a, sm.team2)) {
          matched = m;
          swapped = false;
          break;
        }
        if (teamMatchesName(a, sm.team1) && teamMatchesName(h, sm.team2)) {
          matched = m;
          swapped = true;
          break;
        }
      }
    }

    if (matched) {
      linkedCode = matched.code;
      if (!groupName && matched.groupId) {
        groupName = `Bảng ${matched.groupId}`;
      }
      if (matched.score?.home != null && matched.score?.away != null) {
        score1 = swapped ? matched.score.away : matched.score.home;
        score2 = swapped ? matched.score.home : matched.score.away;
      }
      if (matched.status === 'finished' || matched.status === 'forfeit') {
        status = 'Kết thúc';
      } else if (matched.status === 'live') {
        status = 'Đang diễn ra';
      } else if (matched.status === 'postponed') {
        status = 'Hoãn';
      }
    }
  }

  return { linkedCode, score1, score2, status, groupName };
}

export const DEFAULT_PUBLIC_HUB_CONFIG: PublicHubConfig = {
  brandLogoUrl: '/ava.png',
  brandTitle: 'FIT CUP S3',
  brandSubtitle: 'LIÊN CHI ĐOÀN KHOA CNTT - ĐH KINH TẾ QUỐC DÂN',
  tournamentTitle: 'FIT CUP S3 · FIT ESPORT S2',
  seasonBadge: 'MÙA GIẢI 2026 · KHOA CNTT - NEU',
  heroHeadline: 'THI ĐẤU HẾT MÌNH.\nKẾT NỐI ĐAM MÊ.',
  heroSubheadline:
    'Hệ thống giải đấu thường niên của Liên Chi Đoàn Khoa Công nghệ Thông tin · Đại học Kinh tế Quốc dân gồm 3 bộ môn: Bóng đá nam, Liên Quân Mobile và Valorant.',
  prizePool: '25.000.000 VNĐ',
  venueSummary: 'Sân bóng ĐH Kinh tế Quốc dân & Hội trường / Online',
  formatSummary: 'Vòng bảng tính điểm · Loại trực tiếp từ Tứ kết',
  rulesSummary:
    'Sinh viên đang theo học tại Khoa CNTT - NEU (hoặc theo điều lệ từng bộ môn). Tuân thủ lịch thi đấu, trang phục/tài khoản đã đăng ký và quyết định của trọng tài/BTC.',
  registrationOpen: true,
  registrationDeadline: '20/11/2026',
  timeline: [
    { id: 'reg', title: 'ĐĂNG KÝ', dateLabel: '01/11 – 20/11', status: 'done', description: 'Nộp hồ sơ đội & danh sách thành viên' },
    { id: 'draw', title: 'BỐC THĂM', dateLabel: '22/11/2026', status: 'done', description: 'Chia bảng & công bố lịch thi đấu' },
    { id: 'group', title: 'VÒNG BẢNG', dateLabel: '29/11 – 15/12', status: 'active', description: 'Thi đấu vòng tròn tính điểm xếp hạng' },
    { id: 'qf', title: 'TỨ KẾT', dateLabel: '20/12 – 22/12', status: 'upcoming', description: '8 đội xuất sắc nhất đối đầu loại trực tiếp' },
    { id: 'sf', title: 'BÁN KẾT', dateLabel: '27/12/2026', status: 'upcoming', description: 'Tranh vé vào chung kết tổng' },
    { id: 'final', title: 'CHUNG KẾT', dateLabel: '07/01/2027', status: 'upcoming', description: 'Chung kết & Lễ trao giải FIT CUP' },
  ],
  livestreamUrl: '',
  livestreamTitle: 'TRỰC TIẾP · FIT CUP S3 / FIT ESPORT S2',
  livestreamChannel: 'FIT NEU Esports · Fanpage & YouTube',
  isLiveStreamActive: false,
  contactFanpage: 'fb.com/fitcup.neu',
  contactEmail: 'fitcup@neu.edu.vn',
  esportsScoring: { win: 3, draw: 1, loss: 0 },
};

export interface PublicRegistrationPlayer {
  id: string;
  fullName: string;
  shirtNumber: number;
  position: string;
  studentId?: string;
  className?: string;
  inGameId?: string;
  isCaptain?: boolean;
}

export interface PublicRegistration {
  id: string;
  trackingCode: string;
  discipline: 'football' | 'lq' | 'valorant';
  teamName: string;
  shortName: string;
  color: string;
  logo: string;
  unitName?: string;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string;
  notes?: string;
  players?: PublicRegistrationPlayer[];
  playerCount?: number;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
  createdAt: string;
}

export async function savePublicHubConfig(cfg: PublicHubConfig): Promise<boolean> {
  const ok = await saveAppConfig(PUBLIC_HUB_CONFIG_KEY, cfg);
  if (ok && cachedHubSnapshot) {
    cachedHubSnapshot = {
      ...cachedHubSnapshot,
      hubConfig: { ...DEFAULT_PUBLIC_HUB_CONFIG, ...cfg },
    };
  }
  return ok;
}

export async function fetchPublicRegistrations(code?: string): Promise<PublicRegistration[]> {
  try {
    const q = code ? `?code=${encodeURIComponent(code)}` : '';
    const res = await fetch(`/api/public-register${q}`, {
      cache: 'no-store',
      credentials: 'include',
    });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json.registrations) ? json.registrations : [];
  } catch {
    return [];
  }
}

export async function submitPublicRegistration(payload: {
  discipline: 'football' | 'lq' | 'valorant';
  teamName: string;
  shortName: string;
  color?: string;
  logo?: string;
  unitName?: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  notes?: string;
  players: PublicRegistrationPlayer[];
}): Promise<{ ok: boolean; registration?: PublicRegistration; error?: string }> {
  try {
    const res = await fetch('/api/public-register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) return { ok: false, error: json.error || 'Gửi đăng ký thất bại' };
    return { ok: true, registration: json.registration };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Lỗi kết nối máy chủ' };
  }
}

export async function updatePublicRegistrationStatus(
  id: string,
  status: 'pending' | 'approved' | 'rejected',
  reviewNote?: string
): Promise<boolean> {
  try {
    const res = await fetch('/api/public-register', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ id, status, reviewNote }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deletePublicRegistration(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/public-register?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    return res.ok;
  } catch {
    return false;
  }
}

/** Trích xuất URL sạch từ link trực tiếp hoặc đoạn mã <iframe> */
export function extractStreamHref(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';
  if (/<iframe/i.test(trimmed)) {
    const match = trimmed.match(/src\s*=\s*["']([^"']+)["']/i);
    if (match?.[1]) return match[1].trim();
  }
  return trimmed;
}

/** Chuyển đổi link YouTube / Facebook / Twitch / Kick hoặc mã <iframe> sang URL nhúng iframe an toàn */
export function toEmbedStreamUrl(rawUrl: string): string | null {
  const url = extractStreamHref(rawUrl);
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtube.com')) {
      if (u.pathname.startsWith('/embed/')) return url;
      const v = u.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}?autoplay=0&rel=0`;
      if (u.pathname.startsWith('/live/')) {
        const id = u.pathname.split('/live/')[1]?.split('/')[0];
        if (id) return `https://www.youtube.com/embed/${id}?autoplay=0&rel=0`;
      }
      if (u.pathname.startsWith('/shorts/')) {
        const id = u.pathname.split('/shorts/')[1]?.split('/')[0];
        if (id) return `https://www.youtube.com/embed/${id}?autoplay=0&rel=0`;
      }
    }
    if (u.hostname === 'youtu.be') {
      const id = u.pathname.replace('/', '');
      if (id) return `https://www.youtube.com/embed/${id}?autoplay=0&rel=0`;
    }
    if (
      u.hostname.includes('facebook.com') ||
      u.hostname.includes('fb.watch') ||
      u.hostname.includes('fb.gg')
    ) {
      if (u.pathname.includes('/plugins/video.php')) return url;
      return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&width=1280`;
    }
    if (u.hostname.includes('twitch.tv')) {
      const channel = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (channel) {
        return `https://player.twitch.tv/?channel=${channel}&parent=${window.location.hostname}`;
      }
    }
    if (u.hostname.includes('kick.com')) {
      const channel = u.pathname.replace(/^\/+/, '').split('/')[0];
      if (channel) return `https://player.kick.com/${channel}`;
    }
    return url;
  } catch {
    return null;
  }
}

export interface LiveEsportsMatchSummary {
  teamAName: string;
  teamALogo?: string;
  teamBName: string;
  teamBLogo?: string;
  scoreA: number;
  scoreB: number;
  bo?: string;
}

export interface PublicHubData {
  tournament: Tournament | null;
  esportsSchedule: ScheduleState | null;
  esportsDraw: DrawState | null;
  esportsKind: 'lq' | 'valorant';
  lqLive: LiveEsportsMatchSummary | null;
  valLive: LiveEsportsMatchSummary | null;
  sheetMatches: SheetMatchItem[];
  hubConfig: PublicHubConfig;
  themeConfig: ThemeConfig | null;
  registrations: PublicRegistration[];
  loading: boolean;
  hasLive: boolean;
  reload: () => Promise<void>;
}

interface CachedHubSnapshot {
  tournament: Tournament | null;
  esportsSchedule: ScheduleState | null;
  esportsDraw: DrawState | null;
  lqLive: LiveEsportsMatchSummary | null;
  valLive: LiveEsportsMatchSummary | null;
  sheetMatches: SheetMatchItem[];
  hubConfig: PublicHubConfig;
  themeConfig: ThemeConfig | null;
  registrations: PublicRegistration[];
}

let cachedHubSnapshot: CachedHubSnapshot | null = null;

export function usePublicHubData(): PublicHubData {
  const [tournament, setTournament] = useState<Tournament | null>(() => cachedHubSnapshot?.tournament ?? null);
  const [esportsSchedule, setEsportsSchedule] = useState<ScheduleState | null>(() => cachedHubSnapshot?.esportsSchedule ?? null);
  const [esportsDraw, setEsportsDraw] = useState<DrawState | null>(() => cachedHubSnapshot?.esportsDraw ?? null);
  const [lqLive, setLqLive] = useState<LiveEsportsMatchSummary | null>(() => cachedHubSnapshot?.lqLive ?? null);
  const [valLive, setValLive] = useState<LiveEsportsMatchSummary | null>(() => cachedHubSnapshot?.valLive ?? null);
  const [sheetMatches, setSheetMatches] = useState<SheetMatchItem[]>(() => cachedHubSnapshot?.sheetMatches ?? []);
  const [hubConfig, setHubConfig] = useState<PublicHubConfig>(() => cachedHubSnapshot?.hubConfig ?? DEFAULT_PUBLIC_HUB_CONFIG);
  const [themeConfig, setThemeConfig] = useState<ThemeConfig | null>(() => cachedHubSnapshot?.themeConfig ?? null);
  const [registrations, setRegistrations] = useState<PublicRegistration[]>(() => cachedHubSnapshot?.registrations ?? []);
  const [loading, setLoading] = useState(() => cachedHubSnapshot === null);

  const load = useCallback(async () => {
    const [leagueRes, sched, draw, hub, theme, lqState, valState, sheetList, regList] = await Promise.all([
      fetchFootballLeagues(),
      fetchAppConfig<ScheduleState>('schedule-state-v1'),
      fetchAppConfig<DrawState>('draw-state-v1'),
      fetchAppConfig<PublicHubConfig>(PUBLIC_HUB_CONFIG_KEY),
      fetchAppConfig<ThemeConfig>('theme-config-v1'),
      fetchAppConfig<any>('lq-state-v2'),
      fetchAppConfig<any>('val-state'),
      fetchAppConfig<SheetMatchItem[]>(SHEET_MATCHES_KEY),
      fetchPublicRegistrations(),
    ]);
    const nextSheets = Array.isArray(sheetList) ? sheetList : [];
    const nextLqLive: LiveEsportsMatchSummary | null =
      lqState?.teamA?.name && lqState?.teamB?.name
        ? {
            teamAName: lqState.teamA.name,
            teamALogo: lqState.teamA.logo,
            teamBName: lqState.teamB.name,
            teamBLogo: lqState.teamB.logo,
            scoreA: lqState.teamA.score ?? 0,
            scoreB: lqState.teamB.score ?? 0,
            bo: lqState.bo,
          }
        : null;
    const nextValLive: LiveEsportsMatchSummary | null =
      valState?.teamA?.name && valState?.teamB?.name
        ? {
            teamAName: valState.teamA.name,
            teamALogo: valState.teamA.logo,
            teamBName: valState.teamB.name,
            teamBLogo: valState.teamB.logo,
            scoreA: valState.teamA.score ?? 0,
            scoreB: valState.teamB.score ?? 0,
            bo: valState.bo,
          }
        : null;
    const nextHubConfig = hub ? { ...DEFAULT_PUBLIC_HUB_CONFIG, ...hub } : DEFAULT_PUBLIC_HUB_CONFIG;
    const nextRegs = Array.isArray(regList) ? regList : [];

    cachedHubSnapshot = {
      tournament: leagueRes.tournament,
      esportsSchedule: sched,
      esportsDraw: draw,
      lqLive: nextLqLive,
      valLive: nextValLive,
      sheetMatches: nextSheets,
      hubConfig: nextHubConfig,
      themeConfig: theme,
      registrations: nextRegs,
    };

    setTournament(leagueRes.tournament);
    setEsportsSchedule(sched);
    setEsportsDraw(draw);
    setSheetMatches(nextSheets);
    setLqLive(nextLqLive);
    setValLive(nextValLive);
    setHubConfig(nextHubConfig);
    setThemeConfig(theme);
    setRegistrations(nextRegs);
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const esportsKind: 'lq' | 'valorant' =
    esportsSchedule?.gameLabel?.toLowerCase().includes('valorant') ||
    esportsDraw?.title?.toLowerCase().includes('valorant')
      ? 'valorant'
      : 'lq';

  const hasLive = Boolean(
    tournament?.matches.some((m) => m.status === 'live') ||
      esportsSchedule?.matches.some((m) => m.status === 'live') ||
      hubConfig.isLiveStreamActive
  );

  useEffect(() => {
    if (!hasLive) return;
    const id = window.setInterval(() => {
      load();
    }, 15000);
    return () => clearInterval(id);
  }, [hasLive, load]);

  return {
    tournament,
    esportsSchedule,
    esportsDraw,
    esportsKind,
    lqLive,
    valLive,
    sheetMatches,
    hubConfig,
    themeConfig,
    registrations,
    loading,
    hasLive,
    reload: load,
  };
}
