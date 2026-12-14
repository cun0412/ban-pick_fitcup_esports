let serverOffsetMs = 0;
let syncedOnce = false;
let syncInFlight: Promise<number> | null = null;

/**
 * Đồng bộ độ lệch đồng hồ giữa trình duyệt (Control / OBS) và Server (/api/time).
 * Dùng midpoint của RTT để ước lượng chính xác thời gian server.
 */
export async function syncServerTime(force = false): Promise<number> {
  if (syncedOnce && !force) return serverOffsetMs;
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    try {
      const t0 = Date.now();
      const res = await fetch('/api/time', { cache: 'no-store' });
      const t1 = Date.now();
      if (res.ok) {
        const data = await res.json();
        if (typeof data?.now === 'number') {
          const rtt = Math.max(0, t1 - t0);
          const localMid = t0 + rtt / 2;
          serverOffsetMs = data.now - localMid;
          syncedOnce = true;
        }
      }
    } catch {
      // Giữ nguyên offset hiện tại nếu lỗi mạng tạm thời
    } finally {
      syncInFlight = null;
    }
    return serverOffsetMs;
  })();

  return syncInFlight;
}

/** Trả về timestamp hiện tại theo đồng hồ server (ms) */
export function getServerNow(): number {
  return Math.round(Date.now() + serverOffsetMs);
}

/** Lấy độ lệch hiện tại (ms) */
export function getServerOffsetMs(): number {
  return serverOffsetMs;
}
