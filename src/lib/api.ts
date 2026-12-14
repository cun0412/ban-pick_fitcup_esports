import type { HeroRole, TeamConfig } from '../types';
import type { HistoryEntry, Tournament, TournamentSummary } from './football/types';

export type GameScope = 'lq' | 'valorant' | 'common';

const authRequiredListeners = new Set<() => void>();

export function onAuthRequired(fn: () => void): () => void {
  authRequiredListeners.add(fn);
  return () => {
    authRequiredListeners.delete(fn);
  };
}

function notifyIfUnauthorized(res: Response) {
  if (res.status === 401) {
    authRequiredListeners.forEach((fn) => fn());
  }
}

export async function fetchAuthStatus(): Promise<{
  pinRequired: boolean;
  authenticated: boolean;
}> {
  try {
    const res = await fetch('/api/auth', { cache: 'no-store', credentials: 'same-origin' });
    if (res.ok) return await res.json();
  } catch {}
  return { pinRequired: true, authenticated: false };
}

export async function loginWithCredentials(
  username: string,
  password: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ username, password }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true };
    return { ok: false, error: json?.error || 'Tài khoản hoặc mật khẩu không đúng' };
  } catch {
    return { ok: false, error: 'Không thể kết nối máy chủ' };
  }
}

export async function loginWithPin(pin: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ pin }),
    });
    const json = await res.json().catch(() => ({}));
    if (res.ok) return { ok: true };
    return { ok: false, error: json?.error || 'Mã PIN không đúng' };
  } catch {
    return { ok: false, error: 'Không thể kết nối máy chủ' };
  }
}

export async function logoutPin(): Promise<void> {
  try {
    await fetch('/api/auth', { method: 'DELETE', credentials: 'same-origin' });
  } catch {}
}

export interface SavedMatchRecord {
  id: string;
  game: 'lq' | 'valorant';
  tournament_name: string;
  round_name: string;
  mode: string;
  team_a: TeamConfig;
  team_b: TeamConfig;
  result: any;
  created_at: string;
}

export interface HeroOverridePayload {
  hero_id: string;
  role: HeroRole;
  visible: boolean;
  image?: string;
}

export async function getBackendHealth(): Promise<{
  ok: boolean;
  storage: 'postgres' | 'memory';
}> {
  try {
    const res = await fetch('/api/health');
    if (res.ok) return await res.json();
  } catch {}
  return { ok: false, storage: 'memory' };
}

export async function fetchAppConfig<T>(key: string): Promise<T | null> {
  try {
    const res = await fetch(`/api/config?key=${encodeURIComponent(key)}`);
    if (!res.ok) return null;
    const json = await res.json();
    return (json.value as T) ?? null;
  } catch {
    return null;
  }
}

export async function saveAppConfig(key: string, value: any): Promise<boolean> {
  try {
    const res = await fetch(`/api/config?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ key, value }),
    });
    notifyIfUnauthorized(res);
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchLiveRoom(
  room: string,
  since?: string
): Promise<{
  event_type?: string;
  payload?: any;
  updated_at?: string;
  unchanged?: boolean;
} | null> {
  try {
    const query = since
      ? `room=${encodeURIComponent(room)}&since=${encodeURIComponent(since)}`
      : `room=${encodeURIComponent(room)}`;
    const res = await fetch(`/api/live?${query}`, { cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function pushLiveRoom(
  room: string,
  game: GameScope,
  eventType: string,
  payload: any
): Promise<boolean> {
  try {
    const res = await fetch(`/api/live?room=${encodeURIComponent(room)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ room, game, event_type: eventType, payload }),
    });
    notifyIfUnauthorized(res);
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchMatchRecords(): Promise<{
  data: SavedMatchRecord[];
  storage: 'postgres' | 'memory';
}> {
  try {
    const res = await fetch('/api/matches');
    if (res.ok) {
      const json = await res.json();
      return {
        data: (json.matches || []) as SavedMatchRecord[],
        storage: json.storage === 'postgres' ? 'postgres' : 'memory',
      };
    }
  } catch {}
  return { data: [], storage: 'memory' };
}

export async function saveMatchRecord(
  entry: Omit<SavedMatchRecord, 'id' | 'created_at'>
): Promise<{ ok: boolean; storage: 'postgres' | 'memory' }> {
  try {
    const res = await fetch('/api/matches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify(entry),
    });
    notifyIfUnauthorized(res);
    if (res.ok) {
      const json = await res.json();
      return {
        ok: true,
        storage: json.storage === 'postgres' ? 'postgres' : 'memory',
      };
    }
  } catch {}
  return { ok: false, storage: 'memory' };
}

export async function deleteMatchRecord(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/matches?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    notifyIfUnauthorized(res);
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchHeroOverrides(): Promise<
  Record<string, { role?: HeroRole; visible?: boolean; image?: string }>
> {
  try {
    const res = await fetch('/api/heroes');
    if (res.ok) {
      const json = await res.json();
      return json.overrides || {};
    }
  } catch {}
  return {};
}

export async function saveHeroOverrides(
  items: HeroOverridePayload[]
): Promise<boolean> {
  if (items.length === 0) return true;
  try {
    const res = await fetch('/api/heroes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ items }),
    });
    notifyIfUnauthorized(res);
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchFootballReports<T = any>(): Promise<{
  data: T[];
  storage: 'postgres' | 'memory';
}> {
  try {
    const res = await fetch('/api/football-reports', { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      return {
        data: (json.reports || []) as T[],
        storage: json.storage === 'postgres' ? 'postgres' : 'memory',
      };
    }
  } catch {}
  return { data: [], storage: 'memory' };
}

export async function saveFootballReport<T extends { id?: string }>(
  report: T
): Promise<{ ok: boolean; report?: T; storage: 'postgres' | 'memory' }> {
  try {
    const res = await fetch('/api/football-reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ id: report.id, report }),
    });
    notifyIfUnauthorized(res);
    if (res.ok) {
      const json = await res.json();
      return {
        ok: true,
        report: json.report as T,
        storage: json.storage === 'postgres' ? 'postgres' : 'memory',
      };
    }
  } catch {}
  return { ok: false, storage: 'memory' };
}

export async function deleteFootballReport(id: string): Promise<boolean> {
  try {
    const res = await fetch(
      `/api/football-reports?id=${encodeURIComponent(id)}`,
      { method: 'DELETE', credentials: 'same-origin' }
    );
    notifyIfUnauthorized(res);
    return res.ok;
  } catch {
    return false;
  }
}

export async function uploadAssetFile(
  file: File
): Promise<{ ok: boolean; url?: string; error?: string }> {
  if (file.size > 4 * 1024 * 1024) {
    return { ok: false, error: 'Ảnh vượt quá giới hạn 4MB' };
  }
  const dataBase64 = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Không đọc được tệp'));
    reader.readAsDataURL(file);
  }).catch(() => '');

  if (!dataBase64) return { ok: false, error: 'Không đọc được tệp' };

  try {
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({
        filename: file.name,
        contentType: file.type,
        dataBase64,
      }),
    });
    notifyIfUnauthorized(res);
    const json = await res.json().catch(() => ({}));
    if (res.ok && json.url) {
      return { ok: true, url: json.url };
    }
    return { ok: false, error: json?.error || 'Upload thất bại' };
  } catch {
    return { ok: false, error: 'Lỗi kết nối khi upload' };
  }
}

export async function fetchFootballLeagues(id?: string): Promise<{
  tournaments: TournamentSummary[];
  activeId: string | null;
  tournament: Tournament | null;
  history: HistoryEntry[];
  storage: 'postgres' | 'memory';
}> {
  try {
    const qs = id ? `?id=${encodeURIComponent(id)}` : '';
    const res = await fetch(`/api/football-league${qs}`, {
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (res.ok) {
      const json = await res.json();
      return {
        tournaments: json.tournaments || [],
        activeId: json.activeId ?? null,
        tournament: json.tournament ?? null,
        history: json.history || [],
        storage: json.storage === 'postgres' ? 'postgres' : 'memory',
      };
    }
  } catch {}
  return {
    tournaments: [],
    activeId: null,
    tournament: null,
    history: [],
    storage: 'memory',
  };
}

export async function saveFootballLeague(
  tournament: Tournament,
  history?: HistoryEntry[],
  setActive = false
): Promise<{ ok: boolean; tournament?: Tournament; storage: 'postgres' | 'memory'; error?: string }> {
  try {
    const res = await fetch('/api/football-league', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ action: 'save', tournament, history, setActive }),
    });
    notifyIfUnauthorized(res);
    const json = await res.json().catch(() => ({}));
    if (res.ok) {
      return {
        ok: true,
        tournament: json.tournament,
        storage: json.storage === 'postgres' ? 'postgres' : 'memory',
      };
    }
    return { ok: false, storage: 'memory', error: json?.error || 'Lưu giải đấu thất bại' };
  } catch {
    return { ok: false, storage: 'memory', error: 'Mất kết nối máy chủ' };
  }
}

export async function setActiveFootballLeague(id: string): Promise<boolean> {
  try {
    const res = await fetch('/api/football-league', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ action: 'set-active', id }),
    });
    notifyIfUnauthorized(res);
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteFootballLeague(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/football-league?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
      credentials: 'same-origin',
    });
    notifyIfUnauthorized(res);
    return res.ok;
  } catch {
    return false;
  }
}
