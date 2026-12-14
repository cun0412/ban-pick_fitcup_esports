import BroadcastShell from '../../components/common/BroadcastShell';
import { SponsorStrip, TeamCrest } from '../../components/broadcast/CommonScenesPart1';
import { useLQOverlayState } from '../../hooks/useLQOverlayState';

/**
 * Overlay Đội hình tướng sau Ban/Pick (/lq/overlay/lineup-heroes):
 * Hiển thị 5 tướng mỗi đội dạng thẻ lớn (ảnh, tên tướng, tên người chơi) từ lqStore.
 */
export default function LQHeroLineupOverlay() {
  const { state, heroes } = useLQOverlayState('dark');
  const heroMap = new Map(heroes.map((h) => [h.id, h]));

  const isBlueA = (state.blueSideTeam || 'A') === 'A';
  const leftColor = isBlueA ? '#2B82FF' : '#FF343F';
  const rightColor = isBlueA ? '#FF343F' : '#2B82FF';

  return (
    <BroadcastShell overlayId="lq-lineup-heroes">
      {({ theme }) => (
        <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
          <header className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {theme.tournamentLogo && (
                <img src={theme.tournamentLogo} alt="" className="h-12 w-12 object-contain" />
              )}
              <div>
                <div className="font-display font-bold text-2xl tracking-[0.14em] uppercase text-white">
                  {state.tournamentName || theme.tournamentName}
                </div>
                <div className="text-xs tracking-[0.2em] uppercase text-gray-300">
                  {state.roundName || theme.roundName} · ĐỘI HÌNH TƯỚNG THI ĐẤU
                </div>
              </div>
            </div>
            <div
              className="px-4 py-1.5 fc-chamfer-sm bg-[#120E14]/90 border text-sm font-display font-bold tracking-widest uppercase"
              style={{ borderColor: theme.secondaryColor, color: theme.secondaryColor }}
            >
              {state.boLabel || 'BO1'} · {state.scoreA ?? 0} - {state.scoreB ?? 0}
            </div>
          </header>

          <div className="flex-1 grid grid-cols-2 gap-8 items-center my-4">
            {[
              { team: state.teamA, picks: state.picksA, color: leftColor, sideLabel: isBlueA ? 'PHE XANH' : 'PHE ĐỎ' },
              { team: state.teamB, picks: state.picksB, color: rightColor, sideLabel: isBlueA ? 'PHE ĐỎ' : 'PHE XANH' },
            ].map((block, bIdx) => (
              <div key={bIdx} className="space-y-4">
                <div className={`flex items-center gap-3 ${bIdx === 1 ? 'flex-row-reverse text-right' : ''}`}>
                  <TeamCrest logo={block.team.logo} name={block.team.name} color={block.color} sizeClass="w-12 h-12" />
                  <div>
                    <div className="text-[11px] font-display font-bold tracking-[0.22em] uppercase" style={{ color: block.color }}>
                      {block.sideLabel}
                    </div>
                    <div className="font-display font-bold text-3xl uppercase text-white">
                      {block.team.name}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2.5">
                  {block.picks.slice(0, 5).map((slot, idx) => {
                    const hero = slot.heroId ? heroMap.get(slot.heroId) : null;
                    return (
                      <div
                        key={idx}
                        className="relative fc-chamfer-sm hud-panel overflow-hidden flex flex-col"
                        style={{ borderTop: `3px solid ${block.color}` }}
                      >
                        <div className="pointer-events-none absolute inset-0 fc-tactical-hatch opacity-40" />
                        <div className="h-64 bg-black/50 relative overflow-hidden flex items-center justify-center">
                          {hero?.image ? (
                            <img src={hero.image} alt={hero.name} className="w-full h-full object-cover object-top" />
                          ) : (
                            <span className="font-display font-bold text-3xl text-white/15">
                              {idx + 1}
                            </span>
                          )}
                          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#120E14] to-transparent" />
                        </div>
                        <div className="p-3 space-y-0.5">
                          <div className="font-display font-bold text-lg text-white uppercase truncate">
                            {hero ? hero.name : 'Chưa chọn'}
                          </div>
                          <div className="text-xs font-medium truncate" style={{ color: theme.secondaryColor }}>
                            {slot.playerName || `Vị trí ${idx + 1}`}
                          </div>
                          {hero?.role && (
                            <div className="text-[10px] uppercase tracking-wider text-gray-400">
                              {hero.role}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-center">
            <SponsorStrip theme={theme} />
          </div>
        </div>
      )}
    </BroadcastShell>
  );
}
