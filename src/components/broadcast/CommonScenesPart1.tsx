import { AnimatePresence, motion } from 'framer-motion';
import type { BroadcastState, PlayerProfile } from '../../stores/broadcastStore';
import type { ThemeConfig } from '../../stores/themeStore';
import type { TeamConfig } from '../../types';

export interface SceneProps {
  state: BroadcastState;
  theme: ThemeConfig;
  teamA: TeamConfig;
  teamB: TeamConfig;
  countdownSeconds: number;
}

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60).toString().padStart(2, '0');
  const r = (s % 60).toString().padStart(2, '0');
  return `${m}:${r}`;
}

export function TeamCrest({
  logo,
  name,
  color,
  sizeClass = 'w-14 h-14',
}: {
  logo?: string;
  name: string;
  color: string;
  sizeClass?: string;
}) {
  return (
    <div
      className={`${sizeClass} fc-chamfer-sm bg-[#0C090F]/90 border flex items-center justify-center overflow-hidden shrink-0`}
      style={{ borderColor: `${color}88` }}
    >
      {logo ? (
        <img src={logo} alt={name} className="w-full h-full object-contain p-1.5" />
      ) : (
        <span className="font-display font-bold text-xl uppercase" style={{ color }}>
          {name.slice(0, 3)}
        </span>
      )}
    </div>
  );
}

export function SponsorStrip({ theme }: { theme: ThemeConfig }) {
  if (!theme.sponsors.length) return null;
  return (
    <div className="relative flex items-center gap-6 px-6 py-3 fc-chamfer-sm hud-panel overflow-hidden">
      <div className="pointer-events-none absolute inset-0 fc-tactical-hatch opacity-50" />
      <span className="relative z-10 text-[11px] font-heading font-bold uppercase tracking-[0.2em] text-fc-muted-fg shrink-0">
        ĐỒNG HÀNH CÙNG GIẢI ĐẤU
      </span>
      <div className="relative z-10 h-4 w-[1px] bg-white/15" />
      <div className="relative z-10 flex items-center gap-6 overflow-hidden">
        {theme.sponsors.map((sp) => (
          <div key={sp.id} className="flex items-center gap-2 shrink-0">
            {sp.logoUrl && (
              <img src={sp.logoUrl} alt={sp.name} className="h-8 w-auto object-contain" />
            )}
            <span className="text-xs font-heading font-semibold tracking-wider text-fc-fg uppercase">
              {sp.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SceneHeader({ theme }: { theme: ThemeConfig }) {
  return (
    <header className="flex items-center justify-between gap-6">
      <div className="flex items-center gap-4">
        {theme.tournamentLogo && (
          <div className="h-14 w-14 fc-chamfer-sm bg-fc-surface/90 border border-white/10 p-1.5 flex items-center justify-center shrink-0">
            <img
              src={theme.tournamentLogo}
              alt={theme.tournamentName}
              className="h-full w-full object-contain"
            />
          </div>
        )}
        <div>
          <div className="font-heading font-bold text-2xl tracking-[0.14em] text-white uppercase">
            {theme.tournamentName}
          </div>
          <div className="text-xs font-medium tracking-[0.18em] text-fc-muted-fg uppercase mt-0.5">
            {theme.organizerLabel}
          </div>
        </div>
      </div>
      <div
        className="relative px-5 py-2 fc-chamfer-sm hud-panel text-right overflow-hidden"
        style={{ borderColor: `${theme.secondaryColor}80`, borderTop: `2px solid ${theme.primaryColor}` }}
      >
        <div
          className="font-heading font-bold text-lg tracking-[0.16em] uppercase"
          style={{ color: theme.secondaryColor }}
        >
          {theme.roundName}
        </div>
        <div className="text-[11px] tracking-[0.2em] text-fc-muted-fg uppercase">
          MÙA {theme.season}
        </div>
      </div>
    </header>
  );
}

/* 1. SCOREBUG */
export function ScorebugScene({ state, theme, teamA, teamB }: SceneProps) {
  if (!state.scorebugVisible) return null;

  const isCorner = state.scorebugStyle === 'corner';
  const shortA = state.scorebugShortA || teamA.name.slice(0, 4).toUpperCase();
  const shortB = state.scorebugShortB || teamB.name.slice(0, 4).toUpperCase();

  return (
    <div
      className={`w-full h-full flex ${
        isCorner ? 'items-start justify-start p-8' : 'items-start justify-center pt-5'
      }`}
    >
      <motion.div
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: EASE_OUT }}
        className="relative flex items-stretch fc-chamfer-sm hud-panel shadow-2xl overflow-hidden"
        style={{ borderTop: `2px solid ${theme.primaryColor}` }}
      >
        <div className="pointer-events-none absolute inset-0 fc-tactical-hatch opacity-40" />
        {/* Team A */}
        <div
          className="flex items-center gap-3 pl-4 pr-3 py-2 border-l-4"
          style={{ borderLeftColor: theme.teamAColor }}
        >
          <TeamCrest logo={teamA.logo} name={shortA} color={theme.teamAColor} sizeClass="w-9 h-9" />
          <span className="font-display font-bold text-xl tracking-wider uppercase text-white">
            {shortA}
          </span>
          <span className="font-display font-bold text-2xl tabular-nums px-2 text-white">
            {state.scorebugScoreA}
          </span>
        </div>

        {/* Center Info */}
        <div
          className="px-4 py-1.5 flex flex-col items-center justify-center border-x border-white/10 bg-black/50 min-w-[130px]"
        >
          <span
            className="text-[10px] font-display font-bold tracking-[0.2em] uppercase"
            style={{ color: theme.secondaryColor }}
          >
            {theme.tournamentName}
          </span>
          <span className="text-xs font-display font-bold tracking-[0.14em] text-gray-200 tabular-nums mt-0.5">
            VÁN {state.scorebugGameNumber} · {state.scorebugBoLabel}
          </span>
        </div>

        {/* Team B */}
        <div
          className="flex items-center gap-3 pr-4 pl-3 py-2 border-r-4"
          style={{ borderRightColor: theme.teamBColor }}
        >
          <span className="font-display font-bold text-2xl tabular-nums px-2 text-white">
            {state.scorebugScoreB}
          </span>
          <span className="font-display font-bold text-xl tracking-wider uppercase text-white">
            {shortB}
          </span>
          <TeamCrest logo={teamB.logo} name={shortB} color={theme.teamBColor} sizeClass="w-9 h-9" />
        </div>
      </motion.div>
    </div>
  );
}

/* 2. LINEUP */
function PlayerCard({ player, color }: { player: PlayerProfile; color: string }) {
  return (
    <div
      className="flex-1 min-w-0 fc-chamfer-sm bg-[#120E14]/92 border border-white/12 overflow-hidden flex flex-col"
      style={{ borderTop: `3px solid ${color}` }}
    >
      <div className="relative h-64 bg-black/50 overflow-hidden flex items-center justify-center">
        {player.photoUrl ? (
          <img src={player.photoUrl} alt={player.ign} className="w-full h-full object-cover object-top" />
        ) : (
          <div className="font-display font-bold text-4xl text-white/15 uppercase">
            {player.ign.slice(0, 2)}
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#120E14] to-transparent" />
      </div>
      <div className="p-3.5 space-y-1">
        <div
          className="text-[11px] font-display font-bold uppercase tracking-[0.16em]"
          style={{ color }}
        >
          {player.role || 'Tuyển thủ'}
        </div>
        <div className="font-display font-bold text-xl tracking-wide text-white truncate">
          {player.ign}
        </div>
        {player.fullName && (
          <div className="text-xs text-gray-300 truncate">{player.fullName}</div>
        )}
        {player.unit && (
          <div className="text-[11px] text-gray-400 truncate">{player.unit}</div>
        )}
      </div>
    </div>
  );
}

export function LineupScene({ state, theme, teamA, teamB }: SceneProps) {
  const showLeft = state.lineupSide === 'both' || state.lineupSide === 'left';
  const showRight = state.lineupSide === 'both' || state.lineupSide === 'right';

  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 flex flex-col justify-center gap-6 my-4">
        <div className="text-center">
          <span
            className="text-xs font-display font-bold tracking-[0.28em] uppercase"
            style={{ color: theme.secondaryColor }}
          >
            ĐỘI HÌNH RA SÂN CHÍNH THỨC
          </span>
        </div>

        <div className={`grid gap-8 ${showLeft && showRight ? 'grid-cols-2' : 'grid-cols-1 max-w-5xl mx-auto w-full'}`}>
          {showLeft && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <TeamCrest logo={teamA.logo} name={teamA.name} color={theme.teamAColor} sizeClass="w-11 h-11" />
                <div className="font-display font-bold text-2xl uppercase tracking-wider text-white">
                  {teamA.name}
                </div>
              </div>
              <div className="grid grid-cols-5 gap-2.5">
                {state.playersA.slice(0, 5).map((p) => (
                  <PlayerCard key={p.id} player={p} color={theme.teamAColor} />
                ))}
              </div>
            </div>
          )}

          {showRight && (
            <div className="space-y-3">
              <div className="flex items-center justify-end gap-3">
                <div className="font-display font-bold text-2xl uppercase tracking-wider text-white text-right">
                  {teamB.name}
                </div>
                <TeamCrest logo={teamB.logo} name={teamB.name} color={theme.teamBColor} sizeClass="w-11 h-11" />
              </div>
              <div className="grid grid-cols-5 gap-2.5">
                {state.playersB.slice(0, 5).map((p) => (
                  <PlayerCard key={p.id} player={p} color={theme.teamBColor} />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 3. MATCH PREVIEW */
export function PreviewScene({ state, theme, teamA, teamB }: SceneProps) {
  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 flex flex-col items-center justify-center gap-8">
        <div
          className="px-5 py-1.5 fc-chamfer-sm bg-[#120E14]/90 border text-xs font-display font-bold tracking-[0.24em] uppercase"
          style={{ borderColor: `${theme.primaryColor}88`, color: theme.secondaryColor }}
        >
          GIỚI THIỆU TRẬN ĐẤU · {state.previewBoLabel} · {state.previewMatchTime}
        </div>

        <div className="w-full max-w-5xl grid grid-cols-11 items-center gap-4">
          {/* Team A */}
          <div
            className="col-span-4 fc-chamfer-md bg-[#120E14]/92 border border-white/12 p-8 flex flex-col items-center text-center gap-4"
            style={{ borderTop: `4px solid ${theme.teamAColor}` }}
          >
            <TeamCrest logo={teamA.logo} name={teamA.name} color={theme.teamAColor} sizeClass="w-32 h-32" />
            <div className="font-display font-bold text-3xl tracking-wider uppercase text-white">
              {teamA.name}
            </div>
            <div className="px-3 py-1 rounded bg-white/5 border border-white/10 text-sm font-display font-semibold tabular-nums text-gray-200">
              Thành tích: {state.previewRecordA}
            </div>
          </div>

          {/* Center VS */}
          <div className="col-span-3 flex flex-col items-center justify-center gap-2">
            <div
              className="w-28 h-28 fc-chamfer-md bg-[#120E14]/95 border flex items-center justify-center"
              style={{ borderColor: theme.secondaryColor }}
            >
              <span
                className="font-display font-bold text-5xl tracking-wider"
                style={{ color: theme.secondaryColor }}
              >
                VS
              </span>
            </div>
            <div className="text-sm font-display font-bold tracking-[0.2em] text-gray-300 uppercase tabular-nums">
              {state.previewBoLabel}
            </div>
          </div>

          {/* Team B */}
          <div
            className="col-span-4 fc-chamfer-md bg-[#120E14]/92 border border-white/12 p-8 flex flex-col items-center text-center gap-4"
            style={{ borderTop: `4px solid ${theme.teamBColor}` }}
          >
            <TeamCrest logo={teamB.logo} name={teamB.name} color={theme.teamBColor} sizeClass="w-32 h-32" />
            <div className="font-display font-bold text-3xl tracking-wider uppercase text-white">
              {teamB.name}
            </div>
            <div className="px-3 py-1 rounded bg-white/5 border border-white/10 text-sm font-display font-semibold tabular-nums text-gray-200">
              Thành tích: {state.previewRecordB}
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 4. STARTING SOON */
export function StartingScene({ state, theme, countdownSeconds }: SceneProps) {
  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 flex flex-col items-center justify-center text-center gap-6">
        <div
          className="px-5 py-1.5 fc-chamfer-sm bg-[#120E14]/90 border text-sm font-display font-bold tracking-[0.26em] uppercase"
          style={{ borderColor: `${theme.primaryColor}88`, color: theme.secondaryColor }}
        >
          CHƯƠNG TRÌNH SẮP BẮT ĐẦU
        </div>

        <div className="font-display font-bold text-[128px] leading-none tabular-nums tracking-tight text-white">
          {formatClock(countdownSeconds)}
        </div>

        <div className="max-w-3xl space-y-2">
          <div className="font-display font-bold text-4xl tracking-wide uppercase text-white">
            {state.startingOpeningMatch}
          </div>
          <div className="text-base text-gray-300 tracking-wider uppercase">
            {theme.tournamentName} · {theme.roundName}
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 5. INTERMISSION / BRB */
export function IntermissionScene({ state, theme, teamA, teamB, countdownSeconds }: SceneProps) {
  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 grid grid-cols-12 gap-8 items-center">
        <div className="col-span-7 space-y-4">
          <div
            className="inline-block px-4 py-1 fc-chamfer-sm bg-[#120E14]/90 border text-xs font-display font-bold tracking-[0.24em] uppercase"
            style={{ borderColor: `${theme.secondaryColor}80`, color: theme.secondaryColor }}
          >
            GIẢI LAO · QUAY LẠI TRONG ÍT PHÚT
          </div>
          <div className="font-display font-bold text-[108px] leading-none tabular-nums text-white">
            {formatClock(countdownSeconds)}
          </div>
          <div className="fc-chamfer-sm bg-[#120E14]/90 border border-white/12 p-5">
            <div className="text-xs font-display font-bold tracking-[0.2em] text-gray-400 uppercase">
              TRẬN TIẾP THEO
            </div>
            <div className="font-display font-bold text-3xl text-white mt-1">
              {state.intermissionNextMatch}
            </div>
          </div>
        </div>

        <div className="col-span-5 fc-chamfer-md bg-[#120E14]/92 border border-white/12 p-6 space-y-4">
          <div className="text-xs font-display font-bold tracking-[0.2em] text-gray-400 uppercase">
            KẾT QUẢ TRẬN VỪA XONG
          </div>
          <div className="text-sm text-gray-300">{state.intermissionLastMatch}</div>
          <div className="flex items-center justify-between gap-4 py-3 border-y border-white/10">
            <div className="flex items-center gap-3 min-w-0">
              <TeamCrest logo={teamA.logo} name={teamA.name} color={theme.teamAColor} sizeClass="w-12 h-12" />
              <span className="font-display font-bold text-xl truncate">{teamA.name}</span>
            </div>
            <div className="font-display font-bold text-4xl tabular-nums shrink-0">
              <span style={{ color: theme.teamAColor }}>{state.intermissionLastScoreA}</span>
              <span className="text-gray-500 mx-2">-</span>
              <span style={{ color: theme.teamBColor }}>{state.intermissionLastScoreB}</span>
            </div>
            <div className="flex items-center gap-3 min-w-0 flex-row-reverse">
              <TeamCrest logo={teamB.logo} name={teamB.name} color={theme.teamBColor} sizeClass="w-12 h-12" />
              <span className="font-display font-bold text-xl truncate text-right">{teamB.name}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 6. ENDING */
export function EndingScene({ state, theme }: SceneProps) {
  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 flex flex-col items-center justify-center text-center gap-6">
        <div
          className="font-display font-bold text-6xl tracking-wide uppercase"
          style={{ color: theme.secondaryColor }}
        >
          {state.endingTitle}
        </div>
        <p className="text-xl text-gray-200 max-w-2xl">{state.endingSubtitle}</p>

        {theme.socials.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            {theme.socials.map((soc) => (
              <div
                key={soc.id}
                className="px-5 py-2.5 fc-chamfer-sm bg-[#120E14]/90 border border-white/15 flex items-center gap-3"
              >
                <span
                  className="text-xs font-display font-bold uppercase tracking-wider"
                  style={{ color: theme.primaryColor }}
                >
                  {soc.platform}
                </span>
                <span className="text-sm font-medium text-white">{soc.label}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 7. TECHNICAL PAUSE */
export function PauseScene({ state, theme }: SceneProps) {
  if (!state.pauseVisible) return null;

  if (state.pauseMode === 'banner') {
    return (
      <div className="w-full h-full flex items-end justify-center pb-16 px-24">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
          className="fc-chamfer-sm bg-[#0C090F]/95 border px-8 py-4 flex items-center gap-5 shadow-2xl"
          style={{ borderColor: theme.secondaryColor }}
        >
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: theme.secondaryColor }}
          />
          <div>
            <div
              className="text-xs font-display font-bold tracking-[0.2em] uppercase"
              style={{ color: theme.secondaryColor }}
            >
              TẠM DỪNG KỸ THUẬT
            </div>
            <div className="font-display font-bold text-2xl text-white">
              {state.pauseMessage}
            </div>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between bg-[#08060A]/90">
      <SceneHeader theme={theme} />
      <div className="flex-1 flex flex-col items-center justify-center text-center gap-5">
        <div
          className="px-5 py-1.5 fc-chamfer-sm bg-[#120E14] border text-sm font-display font-bold tracking-[0.25em] uppercase"
          style={{ borderColor: theme.secondaryColor, color: theme.secondaryColor }}
        >
          TẠM DỪNG KỸ THUẬT
        </div>
        <div className="font-display font-bold text-5xl text-white max-w-4xl leading-tight">
          {state.pauseMessage}
        </div>
      </div>
      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}

/* 8. MATCH RESULT & MVP */
export function ResultScene({ state, theme, teamA, teamB }: SceneProps) {
  const mvpColor = state.resultMvpTeam === 'A' ? theme.teamAColor : theme.teamBColor;
  const mvpTeamName = state.resultMvpTeam === 'A' ? teamA.name : teamB.name;

  return (
    <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
      <SceneHeader theme={theme} />

      <div className="flex-1 grid grid-cols-12 gap-8 items-center my-4">
        {/* Kết quả chung cuộc & từng ván */}
        <div className="col-span-8 space-y-5">
          <div className="fc-chamfer-md bg-[#120E14]/92 border border-white/12 p-6 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <TeamCrest logo={teamA.logo} name={teamA.name} color={theme.teamAColor} sizeClass="w-20 h-20" />
              <div className="font-display font-bold text-3xl uppercase truncate">{teamA.name}</div>
            </div>
            <div className="font-display font-bold text-6xl tabular-nums px-6 shrink-0">
              <span style={{ color: theme.teamAColor }}>{state.resultScoreA}</span>
              <span className="text-gray-500 mx-3">-</span>
              <span style={{ color: theme.teamBColor }}>{state.resultScoreB}</span>
            </div>
            <div className="flex items-center justify-end gap-4 min-w-0 flex-1 flex-row-reverse">
              <TeamCrest logo={teamB.logo} name={teamB.name} color={theme.teamBColor} sizeClass="w-20 h-20" />
              <div className="font-display font-bold text-3xl uppercase truncate text-right">{teamB.name}</div>
            </div>
          </div>

          <div className="fc-chamfer-sm bg-[#120E14]/90 border border-white/12 p-5 space-y-2.5">
            <div className="text-xs font-display font-bold tracking-[0.2em] text-gray-400 uppercase">
              CHI TIẾT TỪNG VÁN ĐẤU
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {state.resultGames.map((g) => {
                const winTeam = g.winner === 'A' ? teamA.name : teamB.name;
                const winColor = g.winner === 'A' ? theme.teamAColor : theme.teamBColor;
                return (
                  <div
                    key={g.gameNumber}
                    className="p-3.5 rounded bg-black/45 border border-white/10 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-[11px] font-display font-bold text-gray-400">
                        VÁN {g.gameNumber}
                      </div>
                      <div className="font-display font-bold text-lg uppercase" style={{ color: winColor }}>
                        {winTeam} THẮNG
                      </div>
                    </div>
                    <div className="text-sm font-display font-bold tabular-nums text-gray-300">
                      {g.duration}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* MVP */}
        <div
          className="col-span-4 fc-chamfer-md bg-[#120E14]/94 border p-6 flex flex-col items-center text-center gap-3"
          style={{ borderColor: theme.secondaryColor }}
        >
          <div
            className="px-4 py-1 fc-chamfer-sm text-xs font-display font-bold tracking-[0.22em] text-black uppercase"
            style={{ backgroundColor: theme.secondaryColor }}
          >
            MVP TRẬN ĐẤU
          </div>
          <div className="w-44 h-52 fc-chamfer-sm bg-black/60 border border-white/15 overflow-hidden flex items-center justify-center">
            {state.resultMvpPhoto ? (
              <img src={state.resultMvpPhoto} alt={state.resultMvpIgn} className="w-full h-full object-cover object-top" />
            ) : (
              <span className="font-display font-bold text-5xl text-white/20">
                {state.resultMvpIgn.slice(0, 2)}
              </span>
            )}
          </div>
          <div className="font-display font-bold text-3xl uppercase text-white">
            {state.resultMvpIgn}
          </div>
          <div className="text-sm font-display font-semibold uppercase tracking-wider" style={{ color: mvpColor }}>
            {mvpTeamName} · {state.resultMvpRole}
          </div>
        </div>
      </div>

      <div className="flex justify-center">
        <SponsorStrip theme={theme} />
      </div>
    </div>
  );
}
