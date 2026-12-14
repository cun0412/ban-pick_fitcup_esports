import BroadcastShell from '../../components/common/BroadcastShell';
import { useBroadcastOverlayState } from '../../hooks/useBroadcastOverlayState';
import {
  EndingScene,
  IntermissionScene,
  LineupScene,
  PauseScene,
  PreviewScene,
  ResultScene,
  ScorebugScene,
  StartingScene,
} from '../../components/broadcast/CommonScenesPart1';
import {
  BracketScene,
  CastScene,
  ChampionScene,
  LowerThirdScene,
  SponsorsScene,
  StandingsScene,
  TickerScene,
} from '../../components/broadcast/CommonScenesPart2';

export function StartingOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-starting">
      {({ theme }) => <StartingScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function IntermissionOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-intermission">
      {({ theme }) => <IntermissionScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function EndingOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-ending">
      {({ theme }) => <EndingScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function PauseOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell
      overlayId="common-pause"
      transparentByDefault={ctx.state.pauseMode === 'banner'}
    >
      {({ theme }) => <PauseScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function PreviewOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-preview">
      {({ theme }) => <PreviewScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function LineupOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-lineup">
      {({ theme }) => <LineupScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function ScorebugOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-scorebug" transparentByDefault>
      {({ theme }) => <ScorebugScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function ResultOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-result">
      {({ theme }) => <ResultScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function StandingsOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-standings">
      {({ theme }) => <StandingsScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function BracketOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-bracket">
      {({ theme }) => <BracketScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function LowerThirdOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-lowerthird" transparentByDefault>
      {({ theme }) => <LowerThirdScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function TickerOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-ticker" transparentByDefault>
      {({ theme }) => <TickerScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function CastOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-cast" transparentByDefault>
      {({ theme }) => <CastScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function SponsorsOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-sponsors">
      {({ theme }) => <SponsorsScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}

export function ChampionOverlay() {
  const ctx = useBroadcastOverlayState();
  return (
    <BroadcastShell overlayId="common-champion">
      {({ theme }) => <ChampionScene {...ctx} theme={theme} />}
    </BroadcastShell>
  );
}
