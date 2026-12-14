import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  SceneHeader,
  SponsorStrip,
  TeamCrest,
  type SceneProps,
} from './CommonScenesPart1';

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

function TrophySvg({ color }: { color: string }) {
  return (
    <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
      <path d="M4 22h16" />
      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
    </svg>
  );
}

/* 9. LOWER THIRD */
export function LowerThirdScene({ state, theme }: SceneProps) {
  return (
    <div className="w-full h-full flex items-end justify-start px-24 pb-14">
      <AnimatePresence>
        {state.lowerThirdVisible && (
          <motion.div
            key={`${state.lowerThirdMode}-${state.lowerThirdTitle}`}
            initial={{ opacity: 0, x: -36 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -36 }}
            transition={{ duration: 0.35, ease: EASE_OUT }}
            className="relative fc-chamfer-md hud-panel flex items-stretch overflow-hidden shadow-2xl max-w-3xl"
            style={{ borderLeft: `6px solid ${theme.primaryColor}` }}
          >
            <div className="pointer-events-none absolute inset-0 fc-tactical-hatch opacity-40" />
            {state.lowerThirdMode !== 'announcement' && (
              <div
                className="px-5 py-4 flex items-center justify-center bg-black/50 border-r border-white/10"
              >
                <span
                  className="text-xs font-display font-bold tracking-[0.2em] uppercase"
                  style={{ color: theme.secondaryColor }}
                >
                  {state.lowerThirdBadge ||
                    (state.lowerThirdMode === 'caster' ? 'BLV' : 'TUYỂN THỦ')}
                </span>
              </div>
            )}
            <div className="px-6 py-3.5">
              <div className="font-display font-bold text-3xl tracking-wide text-white uppercase leading-tight">
                {state.lowerThirdTitle}
              </div>
              {state.lowerThirdMode !== 'announcement' && state.lowerThirdSubtitle && (
                <div className="text-sm text-gray-300 mt-0.5">
                  {state.lowerThirdSubtitle}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/* 10. TICKER */
export function TickerScene({ state, theme }: SceneProps) {
  if (!state.tickerVisible || state.tickerItems.length === 0) return null;
  const text = state.tickerItems.filter(Boolean).join('   •   ');
  const duration = Math.max(8, state.tickerSpeedSec || 24);

  return (
    <div className="w-full h-full flex items-end">
      <div
        className="w-full h-11 bg-[#08060A]/95 border-t flex items-center overflow-hidden"
        style={{ borderTopColor: theme.primaryColor }}
      >
        <div
          className="px-5 h-full flex items-center font-heading font-bold text-xs tracking-[0.2em] uppercase text-black shrink-0"
          style={{ backgroundColor: theme.secondaryColor }}
        >
          TIN GIẢI ĐẤU
        </div>
        <div className="flex-1 overflow-hidden whitespace-nowrap">
          <div
            className="inline-block pl-[100%] font-body text-sm font-medium text-white tracking-wide"
            style={{
              animation: `fcTickerScroll ${duration}s linear infinite`,
            }}
          >
            {text}
          </div>
        </div>
      </div>
      <style>{`
        @keyframes fcTickerScroll {
          0% { transform: translateX(0); }
          100% { transform: translateX(-100%); }
        }
      `}</style>
    </div>
  );
}

/* 11. SPONSORS */
export function SponsorsScene({ state, theme }: SceneProps) {
  const [idx, setIdx] = useState(0);
  const sponsors = theme.sponsors;

  useEffect(() => {
    if (sponsors.length <= 1) return;
    const ms = Math.max(2, state.sponsorsRotateSec || 5) * 1000;
    const id = window.setInterval(() => {
      setIdx((p) => (p + 1) % sponsors.length);
    }, ms);
    return () => clearInterval(id);
  }, [sponsors.length, state.sponsorsRotateSec]);

  const current = sponsors[idx] || null;

  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 flex flex-col items-center justify-center gap-8">
        {state.sponsorsShowOrganizer && (
          <div className="fc-chamfer-sm bg-[#120E14]/90 border border-white/12 px-8 py-4 text-center">
            <div className="text-xs font-display font-bold tracking-[0.22em] text-gray-400 uppercase">
              ĐƠN VỊ TỔ CHỨC
            </div>
            <div className="font-display font-bold text-2xl text-white mt-1">
              {theme.organizerLabel}
            </div>
          </div>
        )}

        <div
          className="w-full max-w-3xl h-72 fc-chamfer-md bg-[#120E14]/92 border border-white/15 flex flex-col items-center justify-center p-8 gap-4"
          style={{ borderTop: `3px solid ${theme.secondaryColor}` }}
        >
          <div
            className="text-xs font-display font-bold tracking-[0.25em] uppercase"
            style={{ color: theme.secondaryColor }}
          >
            NHÀ TÀI TRỢ CHÍNH THỨC
          </div>
          {current ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.35, ease: EASE_OUT }}
                className="flex flex-col items-center gap-3"
              >
                {current.logoUrl && (
                  <img src={current.logoUrl} alt={current.name} className="h-32 w-auto object-contain" />
                )}
                <div className="font-display font-bold text-3xl text-white uppercase tracking-wider">
                  {current.name}
                </div>
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="text-sm text-gray-400">Chưa cấu hình logo nhà tài trợ trong /theme</div>
          )}
        </div>
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 12. CAST CAM FRAME (VÙNG CAM PHẢI TRONG SUỐT) */
export function CastScene({ state, theme }: SceneProps) {
  const isTwo = state.castCamCount === 2;
  const casters = isTwo
    ? [
        { name: state.caster1Name, title: state.caster1Title, color: theme.teamAColor },
        { name: state.caster2Name, title: state.caster2Title, color: theme.teamBColor },
      ]
    : [{ name: state.caster1Name, title: state.caster1Title, color: theme.secondaryColor }];

  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <div className="flex items-center justify-between">
        <div
          className="px-4 py-1.5 fc-chamfer-sm bg-[#0C090F]/90 border text-xs font-display font-bold tracking-[0.2em] uppercase"
          style={{ borderColor: `${theme.primaryColor}80`, color: theme.secondaryColor }}
        >
          {theme.tournamentName} · BÀN BÌNH LUẬN
        </div>
      </div>

      <div className={`grid gap-8 flex-1 my-8 ${isTwo ? 'grid-cols-2' : 'grid-cols-1 max-w-4xl mx-auto w-full'}`}>
        {casters.map((c, idx) => (
          <div key={idx} className="flex flex-col justify-between">
            {/* Vùng cam trong suốt hoàn toàn để OBS đặt nguồn Camera phía dưới */}
            <div
              className="flex-1 fc-chamfer-md border-2 bg-transparent relative"
              style={{ borderColor: c.color }}
            >
              <div
                className="absolute top-0 left-0 w-10 h-1"
                style={{ backgroundColor: theme.secondaryColor }}
              />
            </div>

            <div
              className="mt-3 fc-chamfer-sm bg-[#0C090F]/94 border border-white/15 px-5 py-3 flex items-center justify-between"
              style={{ borderLeft: `4px solid ${c.color}` }}
            >
              <div className="font-display font-bold text-2xl text-white uppercase tracking-wide">
                {c.name}
              </div>
              <div className="text-xs font-display font-semibold uppercase tracking-widest text-gray-300">
                {c.title}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 13. STANDINGS */
export function StandingsScene({ state, theme }: SceneProps) {
  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 flex flex-col justify-center gap-5 my-4">
        <div
          className="text-center font-display font-bold text-2xl tracking-[0.22em] uppercase"
          style={{ color: theme.secondaryColor }}
        >
          BẢNG XẾP HẠNG GIẢI ĐẤU
        </div>

        <div className={`grid gap-6 ${state.standingsGroups.length > 1 ? 'grid-cols-2' : 'grid-cols-1 max-w-4xl mx-auto w-full'}`}>
          {state.standingsGroups.map((grp) => {
            const sorted = [...grp.rows].sort(
              (a, b) => b.points - a.points || b.diff - a.diff || b.won - a.won
            );
            return (
              <div
                key={grp.id}
                className="fc-chamfer-md bg-[#120E14]/92 border border-white/12 overflow-hidden"
              >
                <div
                  className="px-5 py-3 border-b border-white/10 font-display font-bold text-lg tracking-wider uppercase"
                  style={{ color: theme.secondaryColor }}
                >
                  {grp.name}
                </div>
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="text-[11px] font-display font-bold tracking-widest text-gray-400 uppercase border-b border-white/10">
                      <th className="py-2.5 px-4 w-12">#</th>
                      <th className="py-2.5 px-3">Đội tuyển</th>
                      <th className="py-2.5 px-3 text-center">Trận</th>
                      <th className="py-2.5 px-3 text-center">Thắng</th>
                      <th className="py-2.5 px-3 text-center">Thua</th>
                      <th className="py-2.5 px-3 text-center">Hiệu số</th>
                      <th className="py-2.5 px-4 text-right">Điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8 text-sm">
                    {sorted.map((row, idx) => (
                      <tr key={row.id} className={idx === 0 ? 'bg-white/[0.04]' : ''}>
                        <td className="py-3 px-4 font-display font-bold tabular-nums text-gray-300">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5">
                            <TeamCrest
                              logo={row.logo}
                              name={row.teamName}
                              color={idx === 0 ? theme.secondaryColor : theme.teamAColor}
                              sizeClass="w-8 h-8"
                            />
                            <span className="font-display font-bold text-base uppercase text-white">
                              {row.teamName}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-center tabular-nums text-gray-300">{row.played}</td>
                        <td className="py-3 px-3 text-center tabular-nums text-emerald-400 font-semibold">{row.won}</td>
                        <td className="py-3 px-3 text-center tabular-nums text-red-400 font-semibold">{row.lost}</td>
                        <td className="py-3 px-3 text-center tabular-nums text-gray-200">
                          {row.diff > 0 ? `+${row.diff}` : row.diff}
                        </td>
                        <td
                          className="py-3 px-4 text-right font-display font-bold text-lg tabular-nums"
                          style={{ color: theme.secondaryColor }}
                        >
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 14. BRACKET */
export function BracketScene({ state, theme }: SceneProps) {
  const isDouble = state.bracketFormat === 'double';
  const grouped = isDouble
    ? [
        { title: 'NHÁNH THẮNG (UPPER)', list: state.bracketMatches.filter((m) => m.bracket === 'upper') },
        { title: 'NHÁNH THUA (LOWER)', list: state.bracketMatches.filter((m) => m.bracket === 'lower') },
        { title: 'CHUNG KẾT TỔNG', list: state.bracketMatches.filter((m) => m.bracket === 'grand') },
      ]
    : [{ title: 'NHÁNH ĐẤU LOẠI TRỰC TIẾP', list: state.bracketMatches }];

  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 flex flex-col justify-center gap-6 my-4">
        {grouped.map(
          (sec) =>
            sec.list.length > 0 && (
              <div key={sec.title} className="space-y-3">
                <div
                  className="text-xs font-display font-bold tracking-[0.22em] uppercase"
                  style={{ color: theme.secondaryColor }}
                >
                  {sec.title}
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {sec.list.map((m) => (
                    <div
                      key={m.id}
                      className="fc-chamfer-sm bg-[#120E14]/92 border p-3.5 space-y-2"
                      style={{
                        borderColor: m.live ? theme.secondaryColor : 'rgba(255,255,255,0.12)',
                      }}
                    >
                      <div className="flex items-center justify-between text-[11px] font-display font-bold uppercase tracking-wider">
                        <span className="text-gray-400">{m.roundLabel}</span>
                        {m.live && (
                          <span style={{ color: theme.primaryColor }}>ĐANG DIỄN RA</span>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between bg-black/45 px-2.5 py-1.5 rounded">
                          <span className="font-display font-semibold text-sm text-white truncate">
                            {m.teamA}
                          </span>
                          <span className="font-display font-bold text-base tabular-nums text-white ml-2">
                            {m.scoreA}
                          </span>
                        </div>
                        <div className="flex items-center justify-between bg-black/45 px-2.5 py-1.5 rounded">
                          <span className="font-display font-semibold text-sm text-white truncate">
                            {m.teamB}
                          </span>
                          <span className="font-display font-bold text-base tabular-nums text-white ml-2">
                            {m.scoreB}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )
        )}
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 15. CHAMPION */
export function ChampionScene({ state, theme }: SceneProps) {
  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 flex flex-col items-center justify-center text-center gap-5">
        <TrophySvg color={theme.secondaryColor} />
        <div
          className="px-6 py-1.5 fc-chamfer-sm text-sm font-display font-bold tracking-[0.28em] text-black uppercase"
          style={{ backgroundColor: theme.secondaryColor }}
        >
          {state.championSubtitle}
        </div>
        <div className="flex items-center gap-6 mt-2">
          <TeamCrest
            logo={state.championTeamLogo}
            name={state.championTeamName}
            color={theme.secondaryColor}
            sizeClass="w-28 h-28"
          />
          <div className="font-display font-bold text-7xl tracking-wider uppercase text-white">
            {state.championTeamName}
          </div>
        </div>
        {state.championRosterText && (
          <div className="px-6 py-3 fc-chamfer-sm bg-[#120E14]/90 border border-white/12 text-lg font-display tracking-wider text-gray-200 max-w-3xl">
            {state.championRosterText}
          </div>
        )}
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}
