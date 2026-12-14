import crypto from 'node:crypto';
import { getServerSupabase, memoryStore } from './_db.js';

export interface ApiRequest {
  method: string;
  query: Record<string, string>;
  body: any;
  headers?: Record<string, string | string[] | undefined>;
}

export interface ApiResponse {
  status: number;
  data: any;
  headers?: Record<string, string>;
}

const SESSION_COOKIE_NAME = 'fc_ctrl_session';
const SESSION_TTL_SEC = 12 * 60 * 60; // 12 giờ

function getControlPin(): string {
  return (process.env.CONTROL_PIN || '').trim();
}

function getAdminUsername(): string {
  return (process.env.ADMIN_USERNAME || 'fitcup_admin').trim();
}

function getAdminPassword(): string {
  return (process.env.ADMIN_PASSWORD || 'FitCup@2026!').trim();
}

function getSigningSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    `fitcup-auth-secret:${getAdminUsername()}:${getAdminPassword()}:${getControlPin()}`
  );
}

function safeCompare(aStr: string, bStr: string): boolean {
  const a = Buffer.from(aStr);
  const b = Buffer.from(bStr);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function parseCookies(cookieHeader: string | string[] | undefined): Record<string, string> {
  const raw = Array.isArray(cookieHeader) ? cookieHeader.join('; ') : cookieHeader || '';
  const out: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

function signSessionToken(expMs: number): string {
  const payload = String(expMs);
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex');
  return `${payload}.${sig}`;
}

function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return false;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expMs = Number(payload);
  if (!Number.isFinite(expMs) || Date.now() > expMs) return false;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('hex');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expectedBuf);
}

function isRequestAuthenticated(req: ApiRequest): boolean {
  const cookies = parseCookies(req.headers?.cookie);
  return verifySessionToken(cookies[SESSION_COOKIE_NAME]);
}

function requireWriteAuth(req: ApiRequest): ApiResponse | null {
  if (isRequestAuthenticated(req)) return null;
  return {
    status: 401,
    data: { error: 'Chưa xác thực mã PIN điều khiển', code: 'PIN_REQUIRED' },
  };
}

function inferGameFromRoom(room: string): 'lq' | 'valorant' | 'common' {
  if (room.startsWith('lq')) return 'lq';
  if (room.startsWith('val')) return 'valorant';
  return 'common';
}

export async function handleTime(): Promise<ApiResponse> {
  const now = Date.now();
  return {
    status: 200,
    data: {
      now,
      iso: new Date(now).toISOString(),
    },
  };
}

export async function handleAuth(req: ApiRequest): Promise<ApiResponse> {
  if (req.method === 'GET') {
    return {
      status: 200,
      data: {
        pinRequired: true,
        authenticated: isRequestAuthenticated(req),
      },
    };
  }

  if (req.method === 'POST') {
    const inputUser = String(req.body?.username ?? '').trim();
    const inputPass = String(req.body?.password ?? '').trim();
    const inputPin = String(req.body?.pin ?? '').trim();
    const expectedPin = getControlPin();

    let match = false;
    if (inputUser || inputPass) {
      match =
        safeCompare(inputUser, getAdminUsername()) &&
        safeCompare(inputPass, getAdminPassword());
    } else if (inputPin && expectedPin) {
      match = safeCompare(inputPin, expectedPin);
    }

    if (!match) {
      return {
        status: 401,
        data: { error: 'Tài khoản hoặc mật khẩu không chính xác' },
      };
    }

    const token = signSessionToken(Date.now() + SESSION_TTL_SEC * 1000);
    const isProd = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
    const cookieParts = [
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
      'HttpOnly',
      'Path=/',
      'SameSite=Lax',
      `Max-Age=${SESSION_TTL_SEC}`,
      ...(isProd ? ['Secure'] : []),
    ];
    return {
      status: 200,
      data: { ok: true, pinRequired: true, authenticated: true },
      headers: { 'Set-Cookie': cookieParts.join('; ') },
    };
  }

  if (req.method === 'DELETE') {
    return {
      status: 200,
      data: { ok: true },
      headers: {
        'Set-Cookie': `${SESSION_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`,
      },
    };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}

export async function handleHealth(): Promise<ApiResponse> {
  const db = getServerSupabase();
  return {
    status: 200,
    data: {
      ok: true,
      storage: db ? 'postgres' : 'memory',
    },
  };
}

export async function handleConfig(req: ApiRequest): Promise<ApiResponse> {
  const db = getServerSupabase();
  const key = req.query.key;

  if (req.method === 'GET') {
    if (!key) return { status: 400, data: { error: 'Thiếu key' } };
    if (db) {
      const { data, error } = await db
        .from('app_configs')
        .select('value')
        .eq('key', key)
        .maybeSingle();
      if (error) return { status: 500, data: { error: error.message } };
      return { status: 200, data: { value: data?.value ?? null } };
    }
    return { status: 200, data: { value: memoryStore.configs.get(key) ?? null } };
  }

  if (req.method === 'POST' || req.method === 'PUT') {
    const authErr = requireWriteAuth(req);
    if (authErr) return authErr;
    const bodyKey = key || req.body?.key;
    const value = req.body?.value;
    if (!bodyKey || value === undefined) {
      return { status: 400, data: { error: 'Thiếu key hoặc value' } };
    }
    if (db) {
      const { error } = await db.from('app_configs').upsert(
        {
          key: bodyKey,
          value,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'key' }
      );
      if (error) return { status: 500, data: { error: error.message } };
      return { status: 200, data: { ok: true } };
    }
    memoryStore.configs.set(bodyKey, value);
    return { status: 200, data: { ok: true } };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}

export async function handleLive(req: ApiRequest): Promise<ApiResponse> {
  const db = getServerSupabase();
  const room = req.query.room || req.body?.room;
  const since = req.query.since;

  if (req.method === 'GET') {
    if (!room) return { status: 400, data: { error: 'Thiếu room' } };
    if (db) {
      const { data, error } = await db
        .from('live_rooms')
        .select('event_type, payload, updated_at')
        .eq('room_id', room)
        .maybeSingle();
      if (error) return { status: 500, data: { error: error.message } };
      if (data && since && data.updated_at === since) {
        return {
          status: 200,
          data: { unchanged: true, updated_at: data.updated_at },
        };
      }
      return { status: 200, data: data || null };
    }
    const mem = memoryStore.liveRooms.get(room);
    if (mem && since && mem.updated_at === since) {
      return {
        status: 200,
        data: { unchanged: true, updated_at: mem.updated_at },
      };
    }
    return { status: 200, data: mem || null };
  }

  if (req.method === 'POST') {
    const authErr = requireWriteAuth(req);
    if (authErr) return authErr;
    const { game, event_type, payload } = req.body || {};
    if (!room || !event_type || payload === undefined) {
      return { status: 400, data: { error: 'Thiếu dữ liệu live room' } };
    }
    const resolvedGame = game || inferGameFromRoom(room);
    const now = new Date().toISOString();
    if (db) {
      const { error } = await db.from('live_rooms').upsert(
        {
          room_id: room,
          game: resolvedGame,
          event_type,
          payload,
          updated_at: now,
        },
        { onConflict: 'room_id' }
      );
      if (error) return { status: 500, data: { error: error.message } };
      return { status: 200, data: { ok: true, updated_at: now } };
    }
    memoryStore.liveRooms.set(room, {
      game: resolvedGame,
      event_type,
      payload,
      updated_at: now,
    });
    return { status: 200, data: { ok: true, updated_at: now } };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}

export async function handleMatches(req: ApiRequest): Promise<ApiResponse> {
  const db = getServerSupabase();

  if (req.method === 'GET') {
    if (db) {
      const { data, error } = await db
        .from('matches')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) return { status: 500, data: { error: error.message } };
      return { status: 200, data: { matches: data || [], storage: 'postgres' } };
    }
    return { status: 200, data: { matches: memoryStore.matches, storage: 'memory' } };
  }

  if (req.method === 'POST') {
    const authErr = requireWriteAuth(req);
    if (authErr) return authErr;
    const entry = req.body;
    if (!entry || !entry.game || !entry.result) {
      return { status: 400, data: { error: 'Dữ liệu trận đấu không hợp lệ' } };
    }
    if (db) {
      const { data, error } = await db
        .from('matches')
        .insert({
          game: entry.game,
          tournament_name: entry.tournament_name || 'FITCUP',
          round_name: entry.round_name || '',
          mode: entry.mode || 'banpick',
          team_a: entry.team_a || {},
          team_b: entry.team_b || {},
          result: entry.result,
        })
        .select()
        .single();
      if (error) return { status: 500, data: { error: error.message } };
      return { status: 201, data: { match: data, storage: 'postgres' } };
    }
    const created = {
      ...entry,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    };
    memoryStore.matches.unshift(created);
    return { status: 201, data: { match: created, storage: 'memory' } };
  }

  if (req.method === 'DELETE') {
    const authErr = requireWriteAuth(req);
    if (authErr) return authErr;
    const id = req.query.id;
    if (!id) return { status: 400, data: { error: 'Thiếu id' } };
    if (db) {
      const { error } = await db.from('matches').delete().eq('id', id);
      if (error) return { status: 500, data: { error: error.message } };
      return { status: 200, data: { ok: true } };
    }
    const idx = memoryStore.matches.findIndex((m) => m.id === id);
    if (idx !== -1) memoryStore.matches.splice(idx, 1);
    return { status: 200, data: { ok: true } };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}

export async function handleHeroes(req: ApiRequest): Promise<ApiResponse> {
  const db = getServerSupabase();

  if (req.method === 'GET') {
    if (db) {
      const { data, error } = await db
        .from('hero_overrides')
        .select('hero_id, role, visible, image_url');
      if (error) return { status: 500, data: { error: error.message } };
      const overrides: Record<string, { role?: string; visible?: boolean; image?: string }> = {};
      for (const row of data || []) {
        overrides[row.hero_id] = {
          role: row.role,
          visible: row.visible,
          ...(row.image_url ? { image: row.image_url } : {}),
        };
      }
      return { status: 200, data: { overrides } };
    }
    const overrides: Record<string, any> = {};
    memoryStore.heroOverrides.forEach((v, k) => {
      overrides[k] = {
        role: v.role,
        visible: v.visible,
        ...(v.image_url ? { image: v.image_url } : {}),
      };
    });
    return { status: 200, data: { overrides } };
  }

  if (req.method === 'POST') {
    const authErr = requireWriteAuth(req);
    if (authErr) return authErr;
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    if (items.length === 0) {
      return { status: 400, data: { error: 'Danh sách trống' } };
    }
    const now = new Date().toISOString();
    if (db) {
      const rows = items.map((it: any) => ({
        hero_id: it.hero_id,
        role: it.role ?? '',
        visible: it.visible ?? true,
        ...(it.image !== undefined ? { image_url: it.image } : {}),
        updated_at: now,
      }));
      const { error } = await db
        .from('hero_overrides')
        .upsert(rows, { onConflict: 'hero_id' });
      if (error) return { status: 500, data: { error: error.message } };
      return { status: 200, data: { ok: true } };
    }
    for (const it of items) {
      const prev = memoryStore.heroOverrides.get(it.hero_id);
      memoryStore.heroOverrides.set(it.hero_id, {
        role: it.role ?? prev?.role ?? '',
        visible: it.visible ?? prev?.visible ?? true,
        image_url: it.image !== undefined ? it.image : prev?.image_url,
      });
    }
    return { status: 200, data: { ok: true } };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}

const FOOTBALL_KEY_PREFIX = 'football_report:';

export async function handleFootballReports(req: ApiRequest): Promise<ApiResponse> {
  const db = getServerSupabase();

  if (req.method === 'GET') {
    if (db) {
      const { data, error } = await db
        .from('app_configs')
        .select('key, value, updated_at')
        .like('key', `${FOOTBALL_KEY_PREFIX}%`)
        .order('updated_at', { ascending: false })
        .limit(200);
      if (error) return { status: 500, data: { error: error.message } };
      const reports = (data || []).map((row: any) => ({
        ...(row.value || {}),
        id: row.value?.id || String(row.key).replace(FOOTBALL_KEY_PREFIX, ''),
        updated_at: row.updated_at,
      }));
      return { status: 200, data: { reports, storage: 'postgres' } };
    }

    const reports: any[] = [];
    memoryStore.configs.forEach((val, key) => {
      if (key.startsWith(FOOTBALL_KEY_PREFIX)) {
        reports.push({
          ...(val || {}),
          id: val?.id || key.replace(FOOTBALL_KEY_PREFIX, ''),
        });
      }
    });
    reports.sort((a, b) =>
      String(b.updated_at || b.created_at || '').localeCompare(
        String(a.updated_at || a.created_at || '')
      )
    );
    return { status: 200, data: { reports, storage: 'memory' } };
  }

  if (req.method === 'POST') {
    const authErr = requireWriteAuth(req);
    if (authErr) return authErr;
    const report = req.body?.report;
    if (!report || typeof report !== 'object') {
      return { status: 400, data: { error: 'Dữ liệu biên bản bóng đá không hợp lệ' } };
    }
    const id = req.body?.id || report.id || crypto.randomUUID();
    const now = new Date().toISOString();
    const savedRecord = {
      ...report,
      id,
      created_at: report.created_at || now,
      updated_at: now,
    };

    if (db) {
      const { error } = await db.from('app_configs').upsert(
        {
          key: `${FOOTBALL_KEY_PREFIX}${id}`,
          value: savedRecord,
          updated_at: now,
        },
        { onConflict: 'key' }
      );
      if (error) return { status: 500, data: { error: error.message } };
      return { status: 201, data: { report: savedRecord, storage: 'postgres' } };
    }

    memoryStore.configs.set(`${FOOTBALL_KEY_PREFIX}${id}`, savedRecord);
    return { status: 201, data: { report: savedRecord, storage: 'memory' } };
  }

  if (req.method === 'DELETE') {
    const authErr = requireWriteAuth(req);
    if (authErr) return authErr;
    const id = req.query.id;
    if (!id) return { status: 400, data: { error: 'Thiếu id' } };
    if (db) {
      const { error } = await db
        .from('app_configs')
        .delete()
        .eq('key', `${FOOTBALL_KEY_PREFIX}${id}`);
      if (error) return { status: 500, data: { error: error.message } };
      return { status: 200, data: { ok: true } };
    }
    memoryStore.configs.delete(`${FOOTBALL_KEY_PREFIX}${id}`);
    return { status: 200, data: { ok: true } };
  }

  return { status: 405, data: { error: 'Method not allowed' } };
}

const ALLOWED_UPLOAD_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
]);
const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // 4MB

export async function handleUpload(req: ApiRequest): Promise<ApiResponse> {
  if (req.method !== 'POST') {
    return { status: 405, data: { error: 'Method not allowed' } };
  }
  const authErr = requireWriteAuth(req);
  if (authErr) return authErr;

  const { filename, contentType, dataBase64 } = req.body || {};
  if (!contentType || !ALLOWED_UPLOAD_MIME.has(String(contentType))) {
    return {
      status: 400,
      data: { error: 'Định dạng tệp không hợp lệ (chỉ hỗ trợ PNG, JPG, WEBP, SVG, GIF)' },
    };
  }
  if (!dataBase64 || typeof dataBase64 !== 'string') {
    return { status: 400, data: { error: 'Thiếu dữ liệu ảnh' } };
  }

  const pureBase64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
  const buffer = Buffer.from(pureBase64, 'base64');
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_BYTES) {
    return {
      status: 400,
      data: { error: 'Dung lượng ảnh phải lớn hơn 0 và tối đa 4MB' },
    };
  }

  const db = getServerSupabase();
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || 'broadcast-assets';
  const ext = String(contentType).split('/')[1]?.replace('svg+xml', 'svg') || 'png';
  const safeBase = String(filename || 'asset')
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, 40);
  const objectPath = `uploads/${Date.now()}-${safeBase}.${ext}`;

  if (db) {
    const { error: uploadErr } = await db.storage
      .from(bucket)
      .upload(objectPath, buffer, {
        contentType: String(contentType),
        upsert: false,
      });

    if (!uploadErr) {
      const { data: pub } = db.storage.from(bucket).getPublicUrl(objectPath);
      return {
        status: 200,
        data: { ok: true, url: pub.publicUrl, storage: 'supabase' },
      };
    }
  }

  // Fallback khi chạy local chưa gắn Supabase Storage hoặc chưa tạo bucket
  return {
    status: 200,
    data: {
      ok: true,
      url: `data:${contentType};base64,${pureBase64}`,
      storage: 'inline',
    },
  };
}

const LEAGUE_PREFIX = 'football_league:trn:';
const LEAGUE_HISTORY_PREFIX = 'football_league:hist:';
const LEAGUE_ACTIVE_KEY = 'football_league:active';

function sanitizeTournamentForPublic(t: any): any {
  if (!t || typeof t !== 'object') return t;
  return {
    ...t,
    teams: Array.isArray(t.teams)
      ? t.teams.map((tm: any) => {
          const { contactName: _cn, contactPhone: _cp, ...rest } = tm || {};
          return rest;
        })
      : [],
    players: Array.isArray(t.players)
      ? t.players.map((pl: any) => {
          const { studentId: _sid, className: _cls, phone: _ph, ...rest } = pl || {};
          return rest;
        })
      : [],
  };
}

function summarizeTournament(t: any) {
  return {
    id: t.id,
    name: t.name,
    season: t.season,
    status: t.status || 'draft',
    startDate: t.startDate || '',
    endDate: t.endDate || '',
    updatedAt: t.updatedAt || new Date().toISOString(),
  };
}

export async function handleFootballLeague(req: ApiRequest): Promise<ApiResponse> {
  const db = getServerSupabase();
  const isAdmin = isRequestAuthenticated(req);

  const readKey = async (key: string): Promise<any | null> => {
    if (db) {
      const { data, error } = await db
        .from('app_configs')
        .select('value')
        .eq('key', key)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return data?.value ?? null;
    }
    return memoryStore.configs.get(key) ?? null;
  };

  const writeKey = async (key: string, value: any) => {
    const now = new Date().toISOString();
    if (db) {
      const { error } = await db
        .from('app_configs')
        .upsert({ key, value, updated_at: now }, { onConflict: 'key' });
      if (error) throw new Error(error.message);
      return;
    }
    memoryStore.configs.set(key, value);
  };

  const deleteKey = async (key: string) => {
    if (db) {
      const { error } = await db.from('app_configs').delete().eq('key', key);
      if (error) throw new Error(error.message);
      return;
    }
    memoryStore.configs.delete(key);
  };

  const listAllTournaments = async (): Promise<any[]> => {
    if (db) {
      const { data, error } = await db
        .from('app_configs')
        .select('key, value')
        .like('key', `${LEAGUE_PREFIX}%`)
        .order('updated_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data || []).map((r: any) => r.value).filter(Boolean);
    }
    const list: any[] = [];
    memoryStore.configs.forEach((val, k) => {
      if (k.startsWith(LEAGUE_PREFIX) && val) list.push(val);
    });
    return list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  };

  try {
    if (req.method === 'GET') {
      const all = await listAllTournaments();
      const activeCfg = await readKey(LEAGUE_ACTIVE_KEY);
      const activeId: string | null = activeCfg?.id || all[0]?.id || null;
      const targetId = req.query.id || activeId;
      const found = targetId ? all.find((t) => t.id === targetId) ?? all[0] ?? null : null;
      const history = isAdmin && found ? (await readKey(`${LEAGUE_HISTORY_PREFIX}${found.id}`)) || [] : [];

      return {
        status: 200,
        data: {
          tournaments: all.map(summarizeTournament),
          activeId,
          tournament: found ? (isAdmin ? found : sanitizeTournamentForPublic(found)) : null,
          history,
          storage: db ? 'postgres' : 'memory',
        },
      };
    }

    if (req.method === 'POST') {
      const authErr = requireWriteAuth(req);
      if (authErr) return authErr;

      const { action, tournament, history, id, setActive } = req.body || {};

      if (action === 'set-active') {
        if (!id) return { status: 400, data: { error: 'Thiếu id giải đấu' } };
        await writeKey(LEAGUE_ACTIVE_KEY, { id });
        return { status: 200, data: { ok: true, activeId: id } };
      }

      if (!tournament || typeof tournament !== 'object' || !tournament.id) {
        return { status: 400, data: { error: 'Dữ liệu giải đấu không hợp lệ' } };
      }

      const now = new Date().toISOString();
      const saved = {
        ...tournament,
        version: Number(tournament.version || 0) + 1,
        updatedAt: now,
      };
      await writeKey(`${LEAGUE_PREFIX}${saved.id}`, saved);
      if (Array.isArray(history)) {
        await writeKey(`${LEAGUE_HISTORY_PREFIX}${saved.id}`, history.slice(0, 100));
      }
      if (setActive) {
        await writeKey(LEAGUE_ACTIVE_KEY, { id: saved.id });
      } else {
        const curActive = await readKey(LEAGUE_ACTIVE_KEY);
        if (!curActive?.id) {
          await writeKey(LEAGUE_ACTIVE_KEY, { id: saved.id });
        }
      }

      return {
        status: 200,
        data: {
          ok: true,
          tournament: saved,
          storage: db ? 'postgres' : 'memory',
        },
      };
    }

    if (req.method === 'DELETE') {
      const authErr = requireWriteAuth(req);
      if (authErr) return authErr;
      const id = req.query.id;
      if (!id) return { status: 400, data: { error: 'Thiếu id' } };
      await deleteKey(`${LEAGUE_PREFIX}${id}`);
      await deleteKey(`${LEAGUE_HISTORY_PREFIX}${id}`);
      const curActive = await readKey(LEAGUE_ACTIVE_KEY);
      if (curActive?.id === id) {
        const remaining = await listAllTournaments();
        await writeKey(LEAGUE_ACTIVE_KEY, { id: remaining[0]?.id || null });
      }
      return { status: 200, data: { ok: true } };
    }

    return { status: 405, data: { error: 'Method not allowed' } };
  } catch (err: any) {
    return { status: 500, data: { error: err?.message || 'Internal Server Error' } };
  }
}

/* ==================== PUBLIC TEAM REGISTRATION ==================== */
const PUBLIC_REG_KEY = 'public-registrations-v1';

function sanitizeRegistrationForPublic(r: any) {
  return {
    id: r.id,
    trackingCode: r.trackingCode,
    discipline: r.discipline,
    teamName: r.teamName,
    shortName: r.shortName,
    color: r.color || '#FF4655',
    logo: r.logo || '',
    unitName: r.unitName || '',
    playerCount: Array.isArray(r.players) ? r.players.length : 0,
    status: r.status || 'pending',
    reviewNote: r.reviewNote || '',
    createdAt: r.createdAt,
  };
}

export async function handlePublicRegister(req: ApiRequest): Promise<ApiResponse> {
  const db = getServerSupabase();
  const isAdmin = isRequestAuthenticated(req);

  const readList = async (): Promise<any[]> => {
    if (db) {
      const { data, error } = await db
        .from('app_configs')
        .select('value')
        .eq('key', PUBLIC_REG_KEY)
        .maybeSingle();
      if (error) throw new Error(error.message);
      return Array.isArray(data?.value) ? data.value : [];
    }
    const raw = memoryStore.configs.get(PUBLIC_REG_KEY);
    return Array.isArray(raw) ? raw : [];
  };

  const writeList = async (list: any[]) => {
    const now = new Date().toISOString();
    if (db) {
      const { error } = await db
        .from('app_configs')
        .upsert({ key: PUBLIC_REG_KEY, value: list, updated_at: now }, { onConflict: 'key' });
      if (error) throw new Error(error.message);
      return;
    }
    memoryStore.configs.set(PUBLIC_REG_KEY, list);
  };

  try {
    if (req.method === 'GET') {
      const list = await readList();
      const code = String(req.query.code || '').trim().toUpperCase();
      const filtered = code
        ? list.filter((r) => String(r.trackingCode || '').toUpperCase() === code)
        : list;
      return {
        status: 200,
        data: {
          registrations: isAdmin ? filtered : filtered.map(sanitizeRegistrationForPublic),
        },
      };
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      const teamName = String(body.teamName || '').trim();
      const shortName = String(body.shortName || '').trim().toUpperCase().slice(0, 4);
      const discipline = ['football', 'lq', 'valorant'].includes(body.discipline)
        ? body.discipline
        : 'football';
      const contactName = String(body.contactName || '').trim();
      const contactPhone = String(body.contactPhone || '').trim();
      if (!teamName || !shortName || !contactName || !contactPhone) {
        return { status: 400, data: { error: 'Vui lòng điền đầy đủ tên đội, tên viết tắt và thông tin đại diện.' } };
      }

      const players = Array.isArray(body.players)
        ? body.players
            .filter((p: any) => p && String(p.fullName || '').trim())
            .slice(0, 25)
            .map((p: any, i: number) => ({
              id: p.id || `regp_${Date.now()}_${i}`,
              fullName: String(p.fullName || '').trim(),
              shirtNumber: Number(p.shirtNumber) || i + 1,
              position: String(p.position || '').trim(),
              studentId: String(p.studentId || '').trim(),
              className: String(p.className || '').trim(),
              inGameId: String(p.inGameId || '').trim(),
              isCaptain: Boolean(p.isCaptain || i === 0),
            }))
        : [];

      const id = `reg_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const trackingCode = `FC-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const record = {
        id,
        trackingCode,
        discipline,
        teamName,
        shortName,
        color: String(body.color || '#FF4655'),
        logo: String(body.logo || ''),
        unitName: String(body.unitName || '').trim(),
        contactName,
        contactPhone,
        contactEmail: String(body.contactEmail || '').trim(),
        notes: String(body.notes || '').trim(),
        players,
        status: 'pending',
        reviewNote: '',
        createdAt: new Date().toISOString(),
      };

      const list = await readList();
      await writeList([record, ...list]);
      return {
        status: 200,
        data: { ok: true, registration: sanitizeRegistrationForPublic(record) },
      };
    }

    if (req.method === 'PUT') {
      const authErr = requireWriteAuth(req);
      if (authErr) return authErr;
      const { id, status, reviewNote } = req.body || {};
      if (!id || !['pending', 'approved', 'rejected'].includes(status)) {
        return { status: 400, data: { error: 'Thiếu id hoặc trạng thái không hợp lệ.' } };
      }
      const list = await readList();
      const idx = list.findIndex((r) => r.id === id);
      if (idx < 0) return { status: 404, data: { error: 'Không tìm thấy hồ sơ.' } };
      list[idx] = {
        ...list[idx],
        status,
        reviewNote: reviewNote !== undefined ? String(reviewNote) : list[idx].reviewNote,
        reviewedAt: new Date().toISOString(),
      };
      await writeList(list);
      return { status: 200, data: { ok: true, registration: list[idx] } };
    }

    if (req.method === 'DELETE') {
      const authErr = requireWriteAuth(req);
      if (authErr) return authErr;
      const id = req.query.id;
      if (!id) return { status: 400, data: { error: 'Thiếu id.' } };
      const list = await readList();
      await writeList(list.filter((r) => r.id !== id));
      return { status: 200, data: { ok: true } };
    }

    return { status: 405, data: { error: 'Method not allowed' } };
  } catch (err: any) {
    return { status: 500, data: { error: err?.message || 'Internal Server Error' } };
  }
}
