import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import BroadcastShell from '../../components/common/BroadcastShell';
import {
  SceneHeader,
  SponsorStrip,
  TeamCrest,
} from '../../components/broadcast/CommonScenesPart1';
import { useBroadcast } from '../../hooks/useBroadcast';
import {
  extractDrawPayload,
  useDrawStore,
  type DrawState,
} from '../../stores/drawStore';

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Overlay Bốc thăm giải đấu (/overlay/draw):
 * Hiển thị kết quả bốc thăm chia bảng hoặc ghép cặp theo thời gian thực.
 */
export default function DrawOverlay() {
  const { subscribe, send } = useBroadcast('draw-channel', { remoteListen: true });
  const [state, setState] = useState<DrawState>(() =>
    extractDrawPayload(useDrawStore.getState())
  );

  useEffect(() => {
    let receivedLive = false;
    useDrawStore
      .getState()
      .hydrate()
      .then(() => {
        if (!receivedLive) {
          setState(extractDrawPayload(useDrawStore.getState()));
        }
      });

    const unsub = subscribe((msg) => {
      if (msg.type === 'draw-sync' && msg.payload) {
        receivedLive = true;
        setState(msg.payload as DrawState);
      }
    });
    send('request-sync', {});
    return unsub;
  }, [subscribe, send]);

  const gridCols =
    state.groups.length <= 2
      ? 'grid-cols-2 max-w-5xl mx-auto'
      : state.groups.length === 3
      ? 'grid-cols-3'
      : 'grid-cols-4';

  return (
    <BroadcastShell overlayId="common-draw">
      {({ theme }) => (
        <div className="w-full h-full px-24 py-14 flex flex-col justify-between gap-4">
          <SceneHeader theme={theme} />

          {/* Tiêu đề & Khung lá thăm đang bốc */}
          <div className="flex flex-col items-center gap-3">
            <div
              className="font-display font-bold text-3xl tracking-[0.18em] uppercase text-center"
              style={{ color: theme.secondaryColor }}
            >
              {state.title}
            </div>

            <AnimatePresence mode="wait">
              {state.activeDrawTeam && (
                <motion.div
                  key={`${state.activeDrawTeam.id}-${state.isDrawing ? 'spin' : 'win'}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.25, ease: EASE_OUT }}
                  className="relative fc-chamfer-sm hud-panel px-8 py-3.5 flex items-center gap-5 shadow-2xl overflow-hidden"
                  style={{
                    borderColor: state.isDrawing ? theme.primaryColor : theme.secondaryColor,
                  }}
                >
                  <div className="pointer-events-none absolute inset-0 fc-tactical-hatch opacity-40" />
                  <TeamCrest
                    logo={state.activeDrawTeam.logo}
                    name={state.activeDrawTeam.name}
                    color={state.isDrawing ? theme.primaryColor : theme.secondaryColor}
                    sizeClass="w-14 h-14"
                  />
                  <div>
                    <div
                      className="text-[11px] font-display font-bold tracking-[0.22em] uppercase"
                      style={{ color: state.isDrawing ? theme.primaryColor : theme.secondaryColor }}
                    >
                      {state.isDrawing ? 'ĐANG BỐC THĂM...' : state.activeTargetLabel}
                    </div>
                    <div className="font-display font-bold text-3xl uppercase text-white tracking-wider">
                      {state.activeDrawTeam.name}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Các bảng đấu / cặp đấu */}
          <div className={`w-full grid gap-5 flex-1 items-center ${gridCols}`}>
            {state.groups.map((grp) => (
              <div
                key={grp.id}
                className="fc-chamfer-md bg-[#120E14]/92 border border-white/14 overflow-hidden"
                style={{ borderTop: `3px solid ${theme.primaryColor}` }}
              >
                <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between bg-black/35">
                  <span
                    className="font-display font-bold text-lg tracking-wider uppercase"
                    style={{ color: theme.secondaryColor }}
                  >
                    {grp.name}
                  </span>
                  <span className="text-xs font-display font-semibold tabular-nums text-gray-400">
                    {grp.slots.filter(Boolean).length}/{grp.slots.length}
                  </span>
                </div>
                <div className="p-3 space-y-2">
                  {grp.slots.map((slot, sIdx) => (
                    <div
                      key={sIdx}
                      className={`h-14 px-3 rounded border flex items-center gap-3 transition-all ${
                        slot
                          ? 'bg-black/55 border-white/15'
                          : 'bg-black/25 border-white/8'
                      }`}
                    >
                      <span className="text-xs font-display font-bold tabular-nums text-gray-500 w-4">
                        {sIdx + 1}
                      </span>
                      {slot ? (
                        <motion.div
                          initial={{ opacity: 0, x: -10 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ duration: 0.3, ease: EASE_OUT }}
                          className="flex items-center gap-3 min-w-0 flex-1"
                        >
                          <TeamCrest
                            logo={slot.logo}
                            name={slot.name}
                            color={theme.teamAColor}
                            sizeClass="w-9 h-9"
                          />
                          <span className="font-display font-bold text-lg uppercase text-white truncate">
                            {slot.name}
                          </span>
                        </motion.div>
                      ) : (
                        <span className="text-xs font-display tracking-widest uppercase text-gray-600">
                          CHỜ BỐC THĂM
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Danh sách đội còn lại & nhà tài trợ */}
          <div className="space-y-3">
            {state.poolTeams.length > 0 && (
              <div className="fc-chamfer-sm bg-[#120E14]/85 border border-white/12 px-5 py-2.5 flex items-center gap-3 overflow-hidden">
                <span className="text-[11px] font-display font-bold tracking-[0.2em] uppercase text-gray-400 shrink-0">
                  CÒN LẠI ({state.poolTeams.length})
                </span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {state.poolTeams.map((t) => (
                    <span
                      key={t.id}
                      className="px-2.5 py-1 rounded bg-white/5 border border-white/10 text-xs font-display font-semibold text-gray-200 uppercase"
                    >
                      {t.name}
                    </span>
                  ))}
                </div>
              </div>
            )}
            <div className="flex justify-center">
              <SponsorStrip theme={theme} />
            </div>
          </div>
        </div>
      )}
    </BroadcastShell>
  );
}
