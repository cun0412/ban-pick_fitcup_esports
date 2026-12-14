import { useEffect, useRef, useCallback } from 'react';
import { fetchLiveRoom, pushLiveRoom, type GameScope } from '../lib/api';
import type { BroadcastMsg } from '../types';

/**
 * Danh sách tập trung các loại sự kiện được phép đẩy lên Backend (/api/live).
 * Thêm overlay/kênh mới chỉ cần đăng ký event_type vào đây.
 */
export const BACKEND_SYNC_EVENTS = new Set<string>([
  'lq-sync',
  'val-sync',
  'val-spin-start',
  'schedule-sync',
  'theme-sync',
  'overlay-sync',
  'master-scene-sync',
  'draw-sync',
]);

/** Các sự kiện cần đẩy ngay lập tức không debounce (VD: bắt đầu quay map) */
const IMMEDIATE_PUSH_EVENTS = new Set<string>(['val-spin-start']);

const FAST_POLL_MS = 300;
const IDLE_POLL_MS = 1500;
const IDLE_THRESHOLD_MS = 10_000;

interface UseBroadcastOptions {
  /** Bật nhận cập nhật từ Backend API (dùng cho trang Overlay khi chạy khác máy / OBS) */
  remoteListen?: boolean;
}

function inferGameFromChannel(channelName: string): GameScope {
  if (channelName.startsWith('lq')) return 'lq';
  if (channelName.startsWith('val')) return 'valorant';
  return 'common';
}

function isObsBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean((window as any).obsstudio) || /obs/i.test(navigator.userAgent);
}

function stripSyncMeta(payload: any): any {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return payload;
  if (!('_tabId' in payload) && !('_seq' in payload)) return payload;
  const { _tabId: _ignoredTab, _seq: _ignoredSeq, ...rest } = payload;
  return rest;
}

/**
 * Hook đồng bộ trạng thái giữa trang Control và Màn hình chiếu:
 * - Cùng trình duyệt: BroadcastChannel (0ms)
 * - Khác máy / OBS: đồng bộ qua Backend API /api/live với polling thích ứng (300ms khi hoạt động, 1500ms khi nhàn rỗi)
 */
export function useBroadcast(
  channelName: string,
  options: UseBroadcastOptions = {}
) {
  const { remoteListen = false } = options;
  const bcRef = useRef<BroadcastChannel | null>(null);
  const listenersRef = useRef<Set<(msg: BroadcastMsg) => void>>(new Set());
  const pushTimerRef = useRef<number | null>(null);
  const pushInFlightRef = useRef(false);
  const pendingPushRef = useRef<{
    game: GameScope;
    type: string;
    payload: any;
  } | null>(null);

  const lastRemoteUpdateRef = useRef<string>('');
  const lastActivityAtRef = useRef<number>(Date.now());
  const tabIdRef = useRef<string>(Math.random().toString(36).slice(2, 10));
  const seqRef = useRef<number>(0);
  const seenSeqByTabRef = useRef<Map<string, number>>(new Map());

  const recordAndCheckFresh = useCallback((payload: any): boolean => {
    if (!payload || typeof payload !== 'object') return true;
    const tabId = payload._tabId;
    const seq = payload._seq;
    if (typeof tabId !== 'string' || typeof seq !== 'number') return true;
    const prev = seenSeqByTabRef.current.get(tabId) ?? 0;
    if (seq <= prev) return false;
    seenSeqByTabRef.current.set(tabId, seq);
    return true;
  }, []);

  const deliverSnapshot = useCallback(
    (snap: { event_type?: string; payload?: any; updated_at?: string; unchanged?: boolean } | null) => {
      if (!snap || snap.unchanged || !snap.payload || !snap.event_type) return;
      if (snap.updated_at && snap.updated_at === lastRemoteUpdateRef.current) return;
      lastRemoteUpdateRef.current = snap.updated_at || '';
      lastActivityAtRef.current = Date.now();

      if (!recordAndCheckFresh(snap.payload)) return;

      const msg: BroadcastMsg = {
        type: snap.event_type,
        payload: stripSyncMeta(snap.payload),
        timestamp: Date.now(),
      };
      listenersRef.current.forEach((fn) => fn(msg));
    },
    [recordAndCheckFresh]
  );

  const flushPushQueue = useCallback(async () => {
    if (pushInFlightRef.current) return;
    pushInFlightRef.current = true;
    try {
      while (pendingPushRef.current) {
        const next = pendingPushRef.current;
        pendingPushRef.current = null;
        await pushLiveRoom(channelName, next.game, next.type, next.payload);
      }
    } finally {
      pushInFlightRef.current = false;
    }
  }, [channelName]);

  useEffect(() => {
    try {
      bcRef.current = new BroadcastChannel(channelName);
      bcRef.current.onmessage = (e: MessageEvent<BroadcastMsg>) => {
        const data = e.data;
        if (!data) return;
        lastActivityAtRef.current = Date.now();
        recordAndCheckFresh(data.payload);
        listenersRef.current.forEach((fn) =>
          fn({
            ...data,
            payload: stripSyncMeta(data.payload),
          })
        );
      };
    } catch {
      bcRef.current = null;
    }

    return () => {
      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      bcRef.current?.close();
    };
  }, [channelName, recordAndCheckFresh]);

  // Nếu là Overlay: polling thích ứng tuần tự (300ms khi có thay đổi gần đây, 1500ms khi nhàn rỗi)
  // Dừng khi tab ẩn (trừ môi trường OBS Browser Source)
  useEffect(() => {
    if (!remoteListen) return;
    let active = true;
    let timerId: number | null = null;
    const obs = isObsBrowser();

    const scheduleNext = () => {
      if (!active) return;
      if (timerId !== null) clearTimeout(timerId);
      const isIdle = Date.now() - lastActivityAtRef.current > IDLE_THRESHOLD_MS;
      const delay = isIdle ? IDLE_POLL_MS : FAST_POLL_MS;
      timerId = window.setTimeout(loop, delay);
    };

    const loop = async () => {
      if (!active) return;
      if (!obs && typeof document !== 'undefined' && document.hidden) {
        return;
      }
      const snap = await fetchLiveRoom(
        channelName,
        lastRemoteUpdateRef.current || undefined
      );
      if (!active) return;
      deliverSnapshot(snap);
      scheduleNext();
    };

    const onVisibilityChange = () => {
      if (!active || obs) return;
      if (!document.hidden) {
        lastActivityAtRef.current = Date.now();
        if (timerId !== null) clearTimeout(timerId);
        loop();
      } else if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    };

    if (!obs && typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibilityChange);
    }

    loop();

    return () => {
      active = false;
      if (timerId !== null) clearTimeout(timerId);
      if (!obs && typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibilityChange);
      }
    };
  }, [channelName, remoteListen, deliverSnapshot]);

  const send = useCallback(
    (type: string, payload: any) => {
      if (type === 'request-sync' || type === 'request-schedule-sync') {
        const msg: BroadcastMsg = { type, payload, timestamp: Date.now() };
        bcRef.current?.postMessage(msg);
        fetchLiveRoom(channelName).then((snap) => {
          deliverSnapshot(snap);
        });
        return;
      }

      const nextSeq = ++seqRef.current;
      const wirePayload =
        payload && typeof payload === 'object' && !Array.isArray(payload)
          ? { ...payload, _tabId: tabIdRef.current, _seq: nextSeq }
          : payload;

      // Gửi tức thì 0ms qua BroadcastChannel cho các tab cùng trình duyệt
      bcRef.current?.postMessage({
        type,
        payload: wirePayload,
        timestamp: Date.now(),
      });

      if (!BACKEND_SYNC_EVENTS.has(type)) return;

      const game = inferGameFromChannel(channelName);

      if (IMMEDIATE_PUSH_EVENTS.has(type)) {
        if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
        pendingPushRef.current = { game, type, payload: wirePayload };
        flushPushQueue();
        return;
      }

      if (pushTimerRef.current) clearTimeout(pushTimerRef.current);
      pendingPushRef.current = { game, type, payload: wirePayload };
      // Gom các cập nhật đồng bộ trong 1 frame (35ms) rồi đẩy ngay theo hàng đợi
      pushTimerRef.current = window.setTimeout(() => {
        flushPushQueue();
      }, 35);
    },
    [channelName, deliverSnapshot, flushPushQueue]
  );

  const subscribe = useCallback((fn: (msg: BroadcastMsg) => void) => {
    listenersRef.current.add(fn);
    return () => {
      listenersRef.current.delete(fn);
    };
  }, []);

  return { send, subscribe };
}
