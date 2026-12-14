import { AnimatePresence, motion } from 'framer-motion';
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

const TRANSPARENT_SCENES = new Set([
  '/overlay/scorebug',
  '/overlay/lowerthird',
  '/overlay/ticker',
  '/overlay/cast',
]);

/**
 * Màn hình điều phối cảnh tổng hợp (/overlay/master).
 * Dùng MỘT Browser Source duy nhất trong OBS, chuyển cảnh theo lệnh từ /broadcast/control.
 */
export default function MasterOverlay() {
  const ctx = useBroadcastOverlayState();
  const scene = ctx.state.masterActiveScene || '/overlay/starting';
  const isTransparent =
    TRANSPARENT_SCENES.has(scene) ||
    (scene === '/overlay/pause' && ctx.state.pauseMode === 'banner');

  const renderScene = (theme: any) => {
    const props = { ...ctx, theme };
    switch (scene) {
      case '/overlay/starting':
        return <StartingScene {...props} />;
      case '/overlay/intermission':
        return <IntermissionScene {...props} />;
      case '/overlay/ending':
        return <EndingScene {...props} />;
      case '/overlay/pause':
        return <PauseScene {...props} />;
      case '/overlay/preview':
        return <PreviewScene {...props} />;
      case '/overlay/lineup':
        return <LineupScene {...props} />;
      case '/overlay/scorebug':
        return <ScorebugScene {...props} />;
      case '/overlay/result':
        return <ResultScene {...props} />;
      case '/overlay/standings':
        return <StandingsScene {...props} />;
      case '/overlay/bracket':
        return <BracketScene {...props} />;
      case '/overlay/lowerthird':
        return <LowerThirdScene {...props} />;
      case '/overlay/ticker':
        return <TickerScene {...props} />;
      case '/overlay/cast':
        return <CastScene {...props} />;
      case '/overlay/sponsors':
        return <SponsorsScene {...props} />;
      case '/overlay/champion':
        return <ChampionScene {...props} />;
      default:
        return <StartingScene {...props} />;
    }
  };

  return (
    <BroadcastShell overlayId="common-master" transparentByDefault={isTransparent}>
      {({ theme }) => (
        <AnimatePresence mode="wait">
          <motion.div
            key={scene}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            className="w-full h-full"
          >
            {renderScene(theme)}
          </motion.div>
        </AnimatePresence>
      )}
    </BroadcastShell>
  );
}
