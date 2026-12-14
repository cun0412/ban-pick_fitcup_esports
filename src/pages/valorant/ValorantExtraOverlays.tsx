import { useEffect, useMemo, useState } from 'react';
import BroadcastShell from '../../components/common/BroadcastShell';
import { SponsorStrip, TeamCrest } from '../../components/broadcast/CommonScenesPart1';
import { useBroadcast } from '../../hooks/useBroadcast';
import { useBroadcastOverlayState } from '../../hooks/useBroadcastOverlayState';
import valorantMapsRaw from '../../data/valorant-maps.json';
import { useSettingsStore } from '../../stores/settingsStore';
import type {
  BoType,
  SpinConfig,
  SpinResult,
  TeamConfig,
  ValorantMap,
  VetoEntry,
} from '../../types';

interface ValSyncPayload {
  mode: 'veto' | 'spin';
  boType: BoType;
  maps: ValorantMap[];
  vetoHistory: VetoEntry[];
  vetoComplete: boolean;
  spinConfig: SpinConfig;
  spinResults: SpinResult[];
  teamA: TeamConfig;
  teamB: TeamConfig;
  tournamentName: string;
  roundName: string;
}

function useValorantSyncState() {
  const { subscribe, send } = useBroadcast('val-channel', { remoteListen: true });
  const settings = useSettingsStore();
  const [state, setState] = useState<ValSyncPayload>({
    mode: 'veto',
    boType: 'bo3',
    maps: valorantMapsRaw as ValorantMap[],
    vetoHistory: [],
    vetoComplete: false,
    spinConfig: {
      style: 'wheel',
      duration: 5,
      excludePicked: true,
      boType: 'bo3',
      spinPool: 'all',
      customPool: [],
      banBeforeSpin: false,
      bansPerTeam: 1,
      autoSpinAll: false,
      autoSpinDelay: 2,
      allowRespin: false,
    },
    spinResults: [],
    teamA: settings.teamA,
    teamB: settings.teamB,
    tournamentName: settings.tournamentName,
    roundName: settings.roundName,
  });

  useEffect(() => {
    settings.hydrate();
    const unsub = subscribe((msg) => {
      if (msg.type === 'val-sync' && msg.payload) {
        setState(msg.payload as ValSyncPayload);
      }
    });
    send('request-sync', {});
    return unsub;
  }, [subscribe, send]);

  return state;
}

/* 20. /valorant/overlay/veto-bar */
export function ValorantVetoBarOverlay() {
  const val = useValorantSyncState();
  const mapById = useMemo(
    () => new Map(val.maps.map((m) => [m.id, m])),
    [val.maps]
  );

  return (
    <BroadcastShell overlayId="valorant-veto-bar" transparentByDefault>
      {({ theme }) => (
        <div className="w-full h-full flex items-end justify-center pb-6 px-16">
          <div
            className="relative w-full max-w-6xl fc-chamfer-sm hud-panel px-5 py-3 flex items-center gap-3 overflow-x-auto"
            style={{ borderTop: `2px solid ${theme.primaryColor}` }}
          >
            <div className="pointer-events-none absolute inset-0 fc-tactical-hatch opacity-40" />
            <div className="pr-3 border-r border-white/15 shrink-0">
              <div
                className="text-[10px] font-display font-bold tracking-[0.2em] uppercase"
                style={{ color: theme.secondaryColor }}
              >
                VETO MAP
              </div>
              <div className="font-display font-bold text-sm uppercase text-white">
                {val.boType.toUpperCase()}
              </div>
            </div>

            <div className="flex-1 flex items-center gap-2.5 overflow-hidden">
              {val.vetoHistory.length === 0 ? (
                <div className="text-xs text-gray-400">Đang chờ lượt cấm/chọn bản đồ...</div>
              ) : (
                val.vetoHistory.map((entry, i) => {
                  const m = mapById.get(entry.mapId);
                  if (!m) return null;
                  const isBan = entry.action === 'ban';
                  const isDecider = entry.action === 'decider';
                  const teamName = entry.team === 'A' ? val.teamA.name : val.teamB.name;
                  return (
                    <div
                      key={`${entry.mapId}-${i}`}
                      className="relative h-14 w-36 shrink-0 rounded overflow-hidden border bg-black/70 flex items-end p-1.5"
                      style={{
                        borderColor: isBan
                          ? 'rgba(239,68,68,0.5)'
                          : isDecider
                          ? theme.secondaryColor
                          : theme.teamAColor,
                      }}
                    >
                      <img
                        src={m.localSplash || m.splash}
                        alt={m.name}
                        className={`absolute inset-0 w-full h-full object-cover ${
                          isBan ? 'grayscale opacity-35' : 'opacity-65'
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/40 to-transparent" />
                      <div className="relative z-10 w-full flex items-center justify-between gap-1">
                        <div className="min-w-0">
                          <div className="text-[9px] font-display font-bold uppercase text-gray-300 truncate">
                            {isBan ? `BAN · ${teamName}` : isDecider ? 'DECIDER' : `PICK · ${teamName}`}
                          </div>
                          <div className="font-display font-bold text-xs text-white uppercase truncate">
                            {m.name}
                          </div>
                        </div>
                        {entry.side && (
                          <span
                            className={`px-1 py-0.5 rounded text-[9px] font-bold uppercase ${
                              entry.side === 'attack'
                                ? 'bg-red-600 text-white'
                                : 'bg-cyan-400 text-black'
                            }`}
                          >
                            {entry.side === 'attack' ? 'ATK' : 'DEF'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </BroadcastShell>
  );
}

/* 21. /valorant/overlay/series */
export function ValorantSeriesOverlay() {
  const val = useValorantSyncState();
  const { state: bc } = useBroadcastOverlayState();
  const mapById = useMemo(
    () => new Map(val.maps.map((m) => [m.id, m])),
    [val.maps]
  );

  const seriesItems =
    val.mode === 'veto'
      ? val.vetoHistory
          .filter((v) => v.action === 'pick' || v.action === 'decider')
          .map((v, i) => ({
            mapNumber: v.mapNumber || i + 1,
            map: mapById.get(v.mapId),
            team: v.action === 'decider' ? 'DECIDER' : v.team === 'A' ? val.teamA.name : val.teamB.name,
            side: v.side,
          }))
      : val.spinResults.map((r) => ({
          mapNumber: r.mapNumber,
          map: mapById.get(r.mapId),
          team: 'QUAY NGẪU NHIÊN',
          side: r.side?.side,
        }));

  return (
    <BroadcastShell overlayId="valorant-series" transparentByDefault>
      {({ theme }) => (
        <div className="w-full h-full flex items-start justify-center pt-5 px-16">
          <div
            className="relative fc-chamfer-sm hud-panel px-5 py-2.5 flex items-center gap-4 overflow-hidden"
            style={{ borderTop: `2px solid ${theme.primaryColor}` }}
          >
            <div className="pointer-events-none absolute inset-0 fc-tactical-hatch opacity-40" />
            <div className="pr-3 border-r border-white/15">
              <div
                className="text-[10px] font-display font-bold tracking-[0.2em] uppercase"
                style={{ color: theme.secondaryColor }}
              >
                CHUỖI TRẬN {val.boType.toUpperCase()}
              </div>
              <div className="font-display font-bold text-sm text-white">
                {val.teamA.name} {bc.scorebugScoreA} - {bc.scorebugScoreB} {val.teamB.name}
              </div>
            </div>

            {seriesItems.map((it) => {
              const isCurrent = bc.scorebugGameNumber === it.mapNumber;
              return (
                <div
                  key={it.mapNumber}
                  className="relative w-44 h-14 rounded overflow-hidden border bg-black/70 px-2.5 flex items-center justify-between"
                  style={{
                    borderColor: isCurrent ? theme.secondaryColor : 'rgba(255,255,255,0.14)',
                  }}
                >
                  {it.map && (
                    <img
                      src={it.map.localSplash || it.map.splash}
                      alt={it.map.name}
                      className="absolute inset-0 w-full h-full object-cover opacity-40"
                    />
                  )}
                  <div className="relative z-10 min-w-0">
                    <div className="text-[9px] font-display font-bold uppercase text-gray-300">
                      MAP {it.mapNumber} · {it.team}
                    </div>
                    <div className="font-display font-bold text-sm text-white uppercase truncate">
                      {it.map?.name || 'Chờ chọn'}
                    </div>
                  </div>
                  {it.side && (
                    <span
                      className={`relative z-10 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${
                        it.side === 'attack' ? 'bg-red-600 text-white' : 'bg-cyan-400 text-black'
                      }`}
                    >
                      {it.side === 'attack' ? 'ATK' : 'DEF'}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </BroadcastShell>
  );
}

/* 22. /valorant/overlay/lineup */
interface ValAgent {
  uuid: string;
  displayName: string;
  displayIcon: string;
  fullPortrait?: string;
}

export function ValorantLineupOverlay() {
  const { state, teamA, teamB } = useBroadcastOverlayState();
  const [agents, setAgents] = useState<ValAgent[]>([]);

  useEffect(() => {
    let active = true;
    fetch('https://valorant-api.com/v1/agents?isPlayableCharacter=true')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && Array.isArray(json?.data)) {
          setAgents(json.data);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const findAgent = (name?: string) => {
    if (!name) return null;
    const q = name.trim().toLowerCase();
    return agents.find((a) => a.displayName.toLowerCase() === q) || null;
  };

  return (
    <BroadcastShell overlayId="valorant-lineup">
      {({ theme }) => (
        <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
          <header className="flex items-center justify-between">
            <div className="font-display font-bold text-2xl tracking-[0.14em] uppercase text-white">
              {theme.tournamentName} · ĐỘI HÌNH VALORANT
            </div>
            <div
              className="px-4 py-1.5 fc-chamfer-sm hud-panel text-xs font-heading font-bold tracking-widest uppercase"
              style={{ borderColor: theme.secondaryColor, color: theme.secondaryColor }}
            >
              {theme.roundName}
            </div>
          </header>

          <div className="flex-1 grid grid-cols-2 gap-8 items-center my-4">
            {[
              { team: teamA, players: state.playersA, color: theme.teamAColor },
              { team: teamB, players: state.playersB, color: theme.teamBColor },
            ].map((block, bIdx) => (
              <div key={bIdx} className="space-y-4">
                <div className={`flex items-center gap-3 ${bIdx === 1 ? 'flex-row-reverse text-right' : ''}`}>
                  <TeamCrest logo={block.team.logo} name={block.team.name} color={block.color} sizeClass="w-12 h-12" />
                  <div className="font-display font-bold text-3xl uppercase text-white">
                    {block.team.name}
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-2.5">
                  {block.players.slice(0, 5).map((p) => {
                    const ag = findAgent(p.agent);
                    const img = ag?.fullPortrait || ag?.displayIcon || p.photoUrl;
                    return (
                      <div
                        key={p.id}
                        className="relative fc-chamfer-sm hud-panel overflow-hidden flex flex-col"
                        style={{ borderTop: `3px solid ${block.color}` }}
                      >
                        <div className="pointer-events-none absolute inset-0 fc-tactical-hatch opacity-35" />
                        <div className="h-64 bg-black/55 relative overflow-hidden flex items-center justify-center">
                          {img ? (
                            <img src={img} alt={p.ign} className="w-full h-full object-cover object-top" />
                          ) : (
                            <span className="font-display font-bold text-2xl text-white/20 uppercase">
                              {(p.agent || p.ign).slice(0, 2)}
                            </span>
                          )}
                          <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#120E14] to-transparent" />
                        </div>
                        <div className="p-3 space-y-0.5">
                          <div className="font-display font-bold text-lg text-white uppercase truncate">
                            {p.ign}
                          </div>
                          <div className="text-xs font-semibold uppercase truncate" style={{ color: block.color }}>
                            {p.agent || p.role || 'Agent'}
                          </div>
                          {p.unit && (
                            <div className="text-[10px] text-gray-400 truncate">{p.unit}</div>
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

/* 23. /valorant/overlay/map-pool */
export function ValorantMapPoolOverlay() {
  const val = useValorantSyncState();
  const enabledMaps = val.maps.filter((m) => m.enabled);
  const vetoByMap = new Map(val.vetoHistory.map((v) => [v.mapId, v]));
  const spinByMap = new Map(val.spinResults.map((r) => [r.mapId, r]));

  return (
    <BroadcastShell overlayId="valorant-map-pool">
      {({ theme }) => (
        <div className="w-full h-full px-24 py-14 flex flex-col justify-between">
          <header className="flex items-center justify-between">
            <div className="font-display font-bold text-2xl tracking-[0.14em] uppercase text-white">
              {theme.tournamentName} · BẢN ĐỒ THI ĐẤU ({enabledMaps.length})
            </div>
            <div
              className="px-4 py-1.5 fc-chamfer-sm hud-panel text-xs font-heading font-bold tracking-widest uppercase"
              style={{ borderColor: theme.secondaryColor, color: theme.secondaryColor }}
            >
              {val.boType.toUpperCase()} · {val.roundName}
            </div>
          </header>

          <div className="flex-1 flex items-center justify-center">
            <div className="grid grid-cols-4 gap-5 w-full">
              {enabledMaps.map((m) => {
                const veto = vetoByMap.get(m.id);
                const spin = spinByMap.get(m.id);
                const isBanned = veto?.action === 'ban';
                const isPicked = veto?.action === 'pick' || veto?.action === 'decider' || Boolean(spin);
                const statusText = isBanned
                  ? 'ĐÃ BAN'
                  : veto?.action === 'decider'
                  ? 'DECIDER'
                  : isPicked
                  ? 'ĐÃ CHỌN'
                  : 'CÒN TRONG POOL';

                return (
                  <div
                    key={m.id}
                    className="relative h-52 fc-chamfer-sm overflow-hidden border bg-[#120E14]"
                    style={{
                      borderColor: isBanned
                        ? 'rgba(239,68,68,0.55)'
                        : isPicked
                        ? theme.secondaryColor
                        : 'rgba(255,255,255,0.16)',
                    }}
                  >
                    <img
                      src={m.localSplash || m.splash}
                      alt={m.name}
                      className={`w-full h-full object-cover ${
                        isBanned ? 'grayscale opacity-30' : 'opacity-80'
                      }`}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent" />
                    <div
                      className="absolute top-3 left-3 px-2.5 py-0.5 rounded text-[10px] font-display font-bold tracking-wider uppercase"
                      style={{
                        backgroundColor: isBanned
                          ? '#dc2626'
                          : isPicked
                          ? theme.secondaryColor
                          : 'rgba(15,23,42,0.85)',
                        color: isPicked && !isBanned ? '#000' : '#fff',
                      }}
                    >
                      {statusText}
                    </div>
                    <div className="absolute bottom-3 left-4 font-display font-bold text-2xl uppercase text-white tracking-wider">
                      {m.name}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex justify-center">
            <SponsorStrip theme={theme} />
          </div>
        </div>
      )}
    </BroadcastShell>
  );
}
