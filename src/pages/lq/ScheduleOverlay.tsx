import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useBroadcast } from '../../hooks/useBroadcast';
import OverlayWrapper from '../../components/common/OverlayWrapper';
import type { ScheduleState, ScheduleMatch } from '../../stores/scheduleStore';
import { useScheduleStore, buildSchedulePayload } from '../../stores/scheduleStore';
import { getServerNow, syncServerTime } from '../../lib/serverTime';

// ==================== Background Themes ====================
const BG_THEMES: Record<string, string> = {
  'gradient-blue':
    'linear-gradient(135deg, #071238 0%, #122E7A 35%, #0B1B4F 68%, #050D29 100%)',
  'gradient-dark':
    'linear-gradient(135deg, #08060A 0%, #180A18 40%, #100814 70%, #06040A 100%)',
  'gradient-ember':
    'linear-gradient(135deg, #1a0a00 0%, #3D1200 30%, #8B2500 55%, #250800 100%)',
  'gradient-crimson':
    'linear-gradient(135deg, #0D060A 0%, #2B0B14 40%, #4E1118 70%, #09060A 100%)',
};

// ==================== Status Display ====================
function StatusBadge({ match }: { match: ScheduleMatch }) {
  const { status, scoreA, scoreB } = match;
  if (status === 'done') {
    return (
      <div className="flex flex-col items-center">
        <div className="text-[13px] font-display font-black tracking-wider text-white/60">KẾT QUẢ</div>
        <div className="text-[42px] font-display font-black leading-none tabular-nums text-white">
          <span className="text-[#2B82FF]">{scoreA}</span>
          <span className="text-white/40 mx-2 text-3xl">-</span>
          <span className="text-[#FF343F]">{scoreB}</span>
        </div>
      </div>
    );
  }
  if (status === 'next') {
    return (
      <div className="flex flex-col items-center">
        <div
          className="px-5 py-1.5 text-[22px] font-display font-black tracking-[0.3em] text-black fc-chamfer-sm"
          style={{ background: 'linear-gradient(90deg, #FFB800, #FF8C00)' }}
        >
          NEXT
        </div>
        <div className="text-[11px] text-[#FFB800]/80 font-display font-bold tracking-[0.2em] mt-1">
          {match.boLabel}
        </div>
      </div>
    );
  }
  if (status === 'live') {
    return (
      <div className="flex flex-col items-center gap-1">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse shadow-[0_0_8px_#EF4444]" />
          <span className="text-[18px] font-display font-black tracking-widest text-red-400">LIVE</span>
        </div>
        <div className="text-[32px] font-display font-black leading-none tabular-nums">
          <span className="text-[#2B82FF]">{scoreA}</span>
          <span className="text-white/40 mx-2">-</span>
          <span className="text-[#FF343F]">{scoreB}</span>
        </div>
      </div>
    );
  }
  // VS
  return (
    <div className="flex flex-col items-center" style={{ animation: 'vsPulse 3s ease-in-out infinite' }}>
      <div className="text-[42px] font-display font-black italic tracking-wider text-white/95 leading-none drop-shadow-[0_0_18px_rgba(255,184,0,0.45)]">
        VS
      </div>
      <div className="text-[11px] text-white/55 font-display font-bold tracking-[0.2em]">
        {match.boLabel}
      </div>
    </div>
  );
}

// ==================== Match Row ====================
function MatchRow({
  match,
  idx,
  total,
  motionEnabled,
}: {
  match: ScheduleMatch;
  idx: number;
  total: number;
  motionEnabled: boolean;
}) {
  const isNext = match.status === 'next';
  const isLive = match.status === 'live';
  const isDone = match.status === 'done';
  const highlight = isNext || isLive;

  return (
    <motion.div
      className="relative flex items-center w-full overflow-hidden fc-chamfer-sm"
      animate={
        motionEnabled
          ? {
              y: [0, -7, 0, 4, 0],
              scale: [1, 1.012, 1, 0.996, 1],
            }
          : { y: 0, scale: 1 }
      }
      transition={
        motionEnabled
          ? {
              duration: 3.1,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: idx * 0.35,
            }
          : { duration: 0.2 }
      }
      style={{
        height: total <= 3 ? 112 : total <= 4 ? 94 : 80,
        background: isDone
          ? 'rgba(12,16,28,0.68)'
          : isLive
          ? 'linear-gradient(90deg, rgba(220,38,38,0.28) 0%, rgba(12,14,24,0.92) 50%, rgba(220,38,38,0.28) 100%)'
          : isNext
          ? 'linear-gradient(90deg, rgba(37,99,235,0.32) 0%, rgba(10,15,30,0.92) 50%, rgba(255,184,0,0.20) 100%)'
          : 'linear-gradient(90deg, rgba(37,99,235,0.22) 0%, rgba(10,15,30,0.88) 50%, rgba(185,28,28,0.22) 100%)',
        boxShadow: highlight
          ? isLive
            ? 'inset 0 0 0 1.5px rgba(239,68,68,0.65), 0 8px 28px rgba(220,38,38,0.25)'
            : 'inset 0 0 0 1.5px rgba(255,184,0,0.55), 0 8px 28px rgba(37,99,235,0.25)'
          : 'inset 0 0 0 1px rgba(255,255,255,0.14), 0 8px 24px rgba(0,0,0,0.35)',
        backdropFilter: 'blur(8px)',
      }}
    >
      {/* Dải ánh sáng quét nhẹ ngang thẻ trận */}
      {motionEnabled && !isDone && (
        <motion.div
          className="pointer-events-none absolute inset-y-0 w-1/3"
          animate={{ x: ['-160%', '420%'], opacity: [0, 0.35, 0] }}
          transition={{
            duration: 3.8,
            repeat: Infinity,
            repeatDelay: 1.4,
            ease: 'easeInOut',
            delay: idx * 0.55,
          }}
          style={{
            background:
              'linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.32) 50%, transparent 100%)',
          }}
        />
      )}
      {/* Thanh neon cạnh trái (xanh) */}
      <div
        className="absolute left-0 inset-y-0 w-[3px]"
        style={{
          background: isDone ? 'rgba(255,255,255,0.15)' : 'linear-gradient(180deg, #38BDF8, #2563EB)',
          boxShadow: isDone ? 'none' : '0 0 10px #2563EB',
        }}
      />
      {/* Thanh neon cạnh phải (đỏ) */}
      <div
        className="absolute right-0 inset-y-0 w-[3px]"
        style={{
          background: isDone ? 'rgba(255,255,255,0.15)' : 'linear-gradient(180deg, #FF6B74, #DC2626)',
          boxShadow: isDone ? 'none' : '0 0 10px #DC2626',
        }}
      />

      {/* Đội A */}
      <div
        className="flex items-center gap-4 flex-1 pl-6 pr-3"
        style={{ opacity: isDone && match.scoreA < match.scoreB ? 0.55 : 1 }}
      >
        <div className="w-14 h-14 rounded-full overflow-hidden bg-black/60 border-2 border-[#2B82FF]/70 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(43,130,255,0.3)]">
          {match.teamALogo ? (
            <img src={match.teamALogo} alt="" className="w-full h-full object-contain p-1" />
          ) : (
            <span className="font-display font-black text-xl text-[#60A5FA]">
              {match.teamAName.slice(0, 3).toUpperCase()}
            </span>
          )}
        </div>
        <span
          className="font-display font-black text-[26px] tracking-wider uppercase text-white truncate"
          style={{ textShadow: '0 0 20px rgba(43,130,255,0.5)' }}
        >
          {match.teamAName}
        </span>
        {isDone && match.scoreA > match.scoreB && (
          <span className="ml-auto text-[#FFB800] text-xs font-display font-black tracking-wider">WIN</span>
        )}
      </div>

      {/* Center score/status */}
      <div className="w-[200px] shrink-0 flex items-center justify-center">
        <StatusBadge match={match} />
      </div>

      {/* Đội B */}
      <div
        className="flex items-center gap-4 flex-1 justify-start pr-6 pl-3 flex-row-reverse"
        style={{ opacity: isDone && match.scoreB < match.scoreA ? 0.55 : 1 }}
      >
        <div className="w-14 h-14 rounded-full overflow-hidden bg-black/60 border-2 border-[#FF343F]/70 flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(255,52,63,0.3)]">
          {match.teamBLogo ? (
            <img src={match.teamBLogo} alt="" className="w-full h-full object-contain p-1" />
          ) : (
            <span className="font-display font-black text-xl text-[#FF6B74]">
              {match.teamBName.slice(0, 3).toUpperCase()}
            </span>
          )}
        </div>
        <span
          className="font-display font-black text-[26px] tracking-wider uppercase text-white truncate text-right"
          style={{ textShadow: '0 0 20px rgba(255,52,63,0.5)' }}
        >
          {match.teamBName}
        </span>
        {isDone && match.scoreB > match.scoreA && (
          <span className="mr-auto text-[#FFB800] text-xs font-display font-black tracking-wider">WIN</span>
        )}
      </div>
    </motion.div>
  );
}

// ==================== Timer Display ====================
function TimerDisplay({ state }: { state: ScheduleState }) {
  const [secs, setSecs] = useState(state.timerPausedRemaining);

  useEffect(() => {
    if (!state.timerRunning || !state.timerDeadline) {
      setSecs(state.timerPausedRemaining);
      return;
    }
    const update = () => {
      setSecs(Math.max(0, Math.ceil((state.timerDeadline! - getServerNow()) / 1000)));
    };
    update();
    const id = setInterval(update, 200);
    return () => clearInterval(id);
  }, [state.timerRunning, state.timerDeadline, state.timerPausedRemaining]);

  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  const isLow = secs <= 30 && state.timerRunning;

  return (
    <div className="text-right">
      <div className="text-[13px] font-display font-bold tracking-[0.25em] text-white/60 uppercase">
        {secs === 0 ? 'BẮT ĐẦU' : 'BẮT ĐẦU TRONG'}
      </div>
      <div
        className={`font-display font-black text-[80px] leading-none tabular-nums tracking-tight drop-shadow-[0_0_30px_rgba(255,184,0,0.6)] ${
          isLow ? 'text-red-400' : 'text-white'
        }`}
        style={
          !isLow
            ? { textShadow: '0 0 40px rgba(255,184,0,0.5), 0 2px 8px rgba(0,0,0,0.9)' }
            : { textShadow: '0 0 40px rgba(239,68,68,0.7), 0 2px 8px rgba(0,0,0,0.9)' }
        }
      >
        {m}:{s}
      </div>
    </div>
  );
}

// ==================== Hero Animation ====================
function HeroImage({ src, side }: { src: string; side: 'left' | 'right' }) {
  const isLeft = side === 'left';

  return (
    <div
      className={`absolute bottom-0 ${isLeft ? '-left-4' : '-right-4'} h-[74%] select-none pointer-events-none`}
      style={{
        width: 'clamp(220px, 24%, 420px)',
        animation: 'heroFloat 4.4s ease-in-out infinite',
        animationDelay: isLeft ? '0s' : '0.8s',
      }}
    >
      <img
        src={src}
        alt=""
        className={`w-full h-full object-cover object-top ${
          isLeft ? '' : 'scale-x-[-1]'
        }`}
        style={{
          maskImage:
            'radial-gradient(ellipse 72% 76% at 50% 60%, rgba(0,0,0,1) 28%, rgba(0,0,0,0.35) 58%, rgba(0,0,0,0) 88%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 72% 76% at 50% 60%, rgba(0,0,0,1) 28%, rgba(0,0,0,0.35) 58%, rgba(0,0,0,0) 88%)',
          filter: 'drop-shadow(0 0 36px rgba(255,184,0,0.28)) saturate(1.08)',
        }}
      />
      {/* Hào quang dưới chân */}
      <div
        className={`absolute bottom-0 ${isLeft ? 'left-0' : 'right-0'} w-full h-28`}
        style={{
          background: `radial-gradient(ellipse at ${isLeft ? '30%' : '70%'} 100%, rgba(255,140,0,0.28) 0%, transparent 72%)`,
        }}
      />
    </div>
  );
}

// ==================== Main Overlay ====================
export default function ScheduleOverlay() {
  const [searchParams] = useSearchParams();
  const { subscribe, send } = useBroadcast('schedule-channel', { remoteListen: true });
  const defaultState = useScheduleStore.getState();
  const [state, setState] = useState<ScheduleState>(defaultState);

  const bgParam = searchParams.get('bg') as 'transparent' | 'chroma' | 'dark' | null;
  const resolvedBg = bgParam || 'dark';

  useEffect(() => {
    let receivedLive = false;
    syncServerTime();

    // Đọc cấu hình đã lưu từ backend trước, sau đó nghe cập nhật live
    useScheduleStore
      .getState()
      .hydrate()
      .then(() => {
        if (!receivedLive) {
          setState(buildSchedulePayload(useScheduleStore.getState()));
        }
      });

    const unsub = subscribe((msg) => {
      if (msg.type === 'schedule-sync' && msg.payload) {
        receivedLive = true;
        setState(msg.payload as ScheduleState);
      }
    });
    send('request-sync', {});
    return unsub;
  }, [subscribe, send]);

  const bgCss =
    resolvedBg === 'transparent'
      ? 'transparent'
      : resolvedBg === 'chroma'
      ? '#00ff00'
      : state.bgStyle === 'custom' && state.customBg
      ? undefined
      : BG_THEMES[state.bgStyle] || BG_THEMES['gradient-blue'];

  const wmUrl = state.watermarkImage ?? '/fitcup-s3-banner.jpg';
  const wmOpacity = Math.min(1, Math.max(0, (state.watermarkOpacity ?? 24) / 100));
  const wmBlur = Math.max(0, state.watermarkBlur ?? 8);
  const motionEnabled = (state.matchMotion ?? 'gentle') !== 'static';

  return (
    <OverlayWrapper bgOverride={resolvedBg}>
      {/* Lớp nền */}
      <div
        className="absolute inset-0 w-full h-full overflow-hidden"
        style={{ background: resolvedBg !== 'transparent' ? bgCss : undefined }}
      >
        {/* Ảnh nền tùy chỉnh (có thể làm mờ) */}
        {state.bgStyle === 'custom' && state.customBg && resolvedBg !== 'transparent' && resolvedBg !== 'chroma' && (
          <>
            <img
              src={state.customBg}
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
              style={{
                filter: wmBlur > 0 ? `blur(${wmBlur}px)` : undefined,
                transform: wmBlur > 0 ? 'scale(1.06)' : undefined,
              }}
            />
            <div className="absolute inset-0 bg-black/50" />
          </>
        )}

        {/* Ảnh mờ (Watermark) phủ nhẹ sau gradient */}
        {state.bgStyle !== 'custom' &&
          resolvedBg !== 'transparent' &&
          resolvedBg !== 'chroma' &&
          wmUrl &&
          wmOpacity > 0 && (
            <img
              src={wmUrl}
              alt=""
              className="absolute inset-0 w-full h-full object-cover mix-blend-luminosity"
              style={{
                opacity: wmOpacity,
                filter: wmBlur > 0 ? `blur(${wmBlur}px)` : undefined,
                transform: 'scale(1.06)',
              }}
            />
          )}

        {/* Noise/grain + Tactical pattern + Vignette */}
        {resolvedBg !== 'transparent' && resolvedBg !== 'chroma' && (
          <>
            <div className="absolute inset-0 fc-tactical-hatch opacity-45" />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 45%, transparent 38%, rgba(4,6,12,0.68) 100%)',
              }}
            />
            <div
              className="absolute inset-0 opacity-[0.06] mix-blend-overlay"
              style={{
                backgroundImage:
                  'url("data:image/svg+xml,%3Csvg viewBox=\'0 0 200 200\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.9\' numOctaves=\'4\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23n)\'/%3E%3C/svg%3E")',
              }}
            />
            {/* Khung viền động sắc nét */}
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute top-0 inset-x-0 h-[4px] bg-gradient-to-r from-[#2563EB] via-[#FFB800] to-[#DC2626]" style={{ boxShadow: '0 0 20px rgba(255,184,0,0.6)' }} />
              <div className="absolute bottom-0 inset-x-0 h-[3px] bg-gradient-to-r from-[#2563EB]/60 via-[#FF4D1A]/80 to-[#DC2626]/60" />
              <div className="absolute inset-y-0 left-0 w-[3px] bg-gradient-to-b from-[#2563EB] via-[#2563EB]/30 to-transparent" />
              <div className="absolute inset-y-0 right-0 w-[3px] bg-gradient-to-b from-[#DC2626] via-[#DC2626]/30 to-transparent" />
            </div>
            {/* Ánh sáng góc */}
            <div className="absolute top-0 left-0 w-[620px] h-[620px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(37,99,235,0.22) 0%, transparent 65%)', transform: 'translate(-25%, -25%)' }} />
            <div className="absolute top-0 right-0 w-[620px] h-[620px] rounded-full" style={{ background: 'radial-gradient(circle, rgba(220,38,38,0.22) 0%, transparent 65%)', transform: 'translate(25%, -25%)' }} />
          </>
        )}
      </div>

      {/* Ảnh hero hai bên (animation float lên xuống) */}
      {state.showHeroes && resolvedBg !== 'transparent' && (
        <>
          {state.heroLeft && <HeroImage src={state.heroLeft} side="left" />}
          {state.heroRight && <HeroImage src={state.heroRight} side="right" />}
        </>
      )}

      {/* Nội dung chính */}
      <div className="relative z-10 w-full h-full flex flex-col px-14 py-10 gap-5">

        {/* Header: Tên giải (trái) + Đồng hồ (phải) */}
        <div className="flex items-start justify-between gap-8">
          {/* Tên giải đấu */}
          <div className="flex flex-col max-w-[560px]">
            <div
              className="font-display font-black leading-tight uppercase"
              style={{
                fontSize: 'clamp(28px, 4.2vw, 56px)',
                color: '#fff',
                textShadow: '0 0 40px rgba(37,99,235,0.6), 0 2px 8px rgba(0,0,0,0.9)',
                lineHeight: 1.1,
              }}
            >
              {state.tournamentName}
            </div>
            {state.tournamentSub && (
              <div
                className="font-display font-bold tracking-widest mt-1.5"
                style={{
                  fontSize: 'clamp(14px, 1.6vw, 22px)',
                  color: 'rgba(255,255,255,0.75)',
                }}
              >
                {state.tournamentSub}
              </div>
            )}
            {/* Dải neon dưới title */}
            <div className="mt-3 h-[3px] w-48 bg-gradient-to-r from-[#FFB800] via-[#FF4D1A] to-transparent" />
          </div>

          {/* Đồng hồ đếm ngược */}
          <TimerDisplay state={state} />
        </div>

        {/* Khối giữa: 2 cột đối xứng 180px hai bên giúp danh sách trận luôn cân giữa tuyệt đối */}
        <div className="flex-1 flex items-center justify-center gap-6">
          {/* Cột trái: Logo giải / Bộ môn (cố định 180px để cân với cột phải) */}
          <div className="flex flex-col items-center justify-center w-[180px] shrink-0">
            {(state.gameIcon || state.gameLabel) && (
              <>
                {state.gameIcon && (
                  <img
                    src={state.gameIcon}
                    alt={state.gameLabel || ''}
                    className="w-24 h-24 object-contain drop-shadow-2xl"
                    style={{ filter: 'drop-shadow(0 0 24px rgba(255,184,0,0.5))' }}
                  />
                )}
                {state.gameLabel && (
                  <div className="mt-3 text-center text-[11px] font-display font-bold tracking-[0.2em] text-white/60 uppercase">
                    {state.gameLabel}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Danh sách trận đấu (căn giữa) */}
          <div className="flex-1 max-w-[1260px] flex flex-col justify-center gap-3.5">
            {state.matches.map((match, idx) => (
              <MatchRow
                key={match.id}
                match={match}
                idx={idx}
                total={state.matches.length}
                motionEnabled={motionEnabled}
              />
            ))}
          </div>

          {/* Cột phải: Vòng đấu (chỉ hiện vạch kẻ khi có chữ, giữ 180px đối xứng) */}
          <div className="flex flex-col items-end justify-center w-[180px] shrink-0">
            {state.roundName?.trim() && (
              <>
                <div
                  className="font-display font-black text-right uppercase"
                  style={{
                    fontSize: 'clamp(30px, 4.2vw, 58px)',
                    lineHeight: 1.1,
                    color: '#fff',
                    textShadow: '0 0 40px rgba(255,184,0,0.5), 0 2px 8px rgba(0,0,0,0.9)',
                    wordBreak: 'break-word',
                  }}
                >
                  {state.roundName}
                </div>
                <div className="mt-2 w-full h-[2px] bg-gradient-to-l from-[#FFB800] via-[#FF4D1A] to-transparent" />
              </>
            )}
          </div>
        </div>

        {/* Footer: logo bộ môn / giải đấu */}
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-display tracking-widest text-white/30 uppercase">
            FIT CUP S3 · ESPORTS SYSTEM
          </div>
          {state.footerLogo && (
            <img src={state.footerLogo} alt="" className="h-9 object-contain opacity-80" />
          )}
        </div>
      </div>

      {/* CSS animation keyframes */}
      <style>{`
        @keyframes heroFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-16px); }
        }
        @keyframes matchGentleFloat {
          0%, 100% { transform: translateY(0px) scale(1); }
          25% { transform: translateY(-3px) scale(1.004); }
          50% { transform: translateY(-5px) scale(1.007); }
          75% { transform: translateY(-2px) scale(1.003); }
        }
        @keyframes matchSweep {
          0%, 60% { transform: translateX(-160%); opacity: 0; }
          70% { opacity: 0.25; }
          100% { transform: translateX(420%); opacity: 0; }
        }
        @keyframes vsPulse {
          0%, 100% { transform: scale(1); filter: drop-shadow(0 0 12px rgba(255,184,0,0.35)); }
          50% { transform: scale(1.06); filter: drop-shadow(0 0 22px rgba(255,184,0,0.7)); }
        }
      `}</style>
    </OverlayWrapper>
  );
}
