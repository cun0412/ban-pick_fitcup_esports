import { useEffect, useState } from 'react';
import { useBroadcast } from './useBroadcast';
import { getServerNow, syncServerTime } from '../lib/serverTime';
import { useSettingsStore } from '../stores/settingsStore';
import {
  extractBroadcastPayload,
  useBroadcastStore,
  type BroadcastState,
} from '../stores/broadcastStore';

/**
 * Hook đồng bộ dùng chung cho tất cả Overlay phát sóng (C1 & C4).
 * Tự động hydrate từ backend (settings + broadcast state), đồng bộ giờ server (/api/time),
 * và lắng nghe cập nhật live qua BroadcastChannel + Adaptive Polling.
 */
export function useBroadcastOverlayState() {
  const { subscribe, send } = useBroadcast('overlay-channel', { remoteListen: true });
  const [state, setState] = useState<BroadcastState>(() =>
    extractBroadcastPayload(useBroadcastStore.getState())
  );
  const teamA = useSettingsStore((s) => s.teamA);
  const teamB = useSettingsStore((s) => s.teamB);

  useEffect(() => {
    let receivedLive = false;
    syncServerTime();
    useSettingsStore.getState().hydrate();
    useBroadcastStore
      .getState()
      .hydrate()
      .then(() => {
        if (!receivedLive) {
          setState(extractBroadcastPayload(useBroadcastStore.getState()));
        }
      });

    const unsub = subscribe((msg) => {
      if (msg.type === 'overlay-sync' && msg.payload) {
        receivedLive = true;
        setState(msg.payload as BroadcastState);
      }
    });
    send('request-sync', {});
    return unsub;
  }, [subscribe, send]);

  // Countdown tính theo giờ server
  const [countdownSeconds, setCountdownSeconds] = useState(state.countdownPausedRemaining);
  useEffect(() => {
    if (!state.countdownRunning || !state.countdownDeadline) {
      setCountdownSeconds(state.countdownPausedRemaining);
      return;
    }
    const update = () => {
      setCountdownSeconds(
        Math.max(0, Math.ceil((state.countdownDeadline! - getServerNow()) / 1000))
      );
    };
    update();
    const id = window.setInterval(update, 200);
    return () => clearInterval(id);
  }, [state.countdownRunning, state.countdownDeadline, state.countdownPausedRemaining]);

  return {
    state,
    teamA,
    teamB,
    countdownSeconds,
  };
}
