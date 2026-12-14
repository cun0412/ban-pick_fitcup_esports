import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import lqHeroesRaw from '../../data/lq-heroes.json';
import valorantMapsRaw from '../../data/valorant-maps.json';
import type { DisciplineKey } from '../../lib/publicHub';

interface ValorantAgentItem {
  uuid: string;
  displayName: string;
  role: string;
  portrait: string;
}

interface LqHeroItem {
  id: string;
  name: string;
  role: string;
  image: string;
}

interface HeroShowcaseCardProps {
  discipline: DisciplineKey;
  artTop: string;
  artTitle: string;
  artBottom: string;
  footballTeamsCount?: number;
  footballMatchesCount?: number;
  venueName?: string;
}

const FEATURED_LQ_SLUGS = [
  'nakroth',
  'liliana',
  'florentino',
  'murad',
  'lauriel',
  'raz',
  'violet',
  'hayate',
  'tulen',
  'zuka',
];

const FEATURED_VAL_AGENTS = new Set([
  'Jett',
  'Reyna',
  'Omen',
  'Clove',
  'Sage',
  'Sova',
  'Iso',
  'Phoenix',
  'Cypher',
  'Killjoy',
]);

export function HeroShowcaseCard({
  discipline,
  artTop,
  artTitle,
  artBottom,
  footballTeamsCount = 0,
  footballMatchesCount = 0,
  venueName,
}: HeroShowcaseCardProps) {
  const [agents, setAgents] = useState<ValorantAgentItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [cupReady, setCupReady] = useState(false);

  const lqHeroes = useMemo<LqHeroItem[]>(() => {
    const all = (lqHeroesRaw as Array<LqHeroItem & { visible?: boolean }>).filter(
      (h) => h.visible !== false && h.image
    );
    const featured = FEATURED_LQ_SLUGS.map((slug) => all.find((h) => h.id === slug)).filter(
      Boolean
    ) as LqHeroItem[];
    return featured.length > 0 ? featured : all.slice(0, 8);
  }, []);

  const valMaps = useMemo(
    () =>
      (valorantMapsRaw as Array<{ id: string; name: string; localSplash?: string }>).filter(
        (m) => m.localSplash
      ),
    []
  );

  // Fetch Valorant playable agents once (non-blocking, falls back gracefully to map splashes)
  useEffect(() => {
    let cancelled = false;
    fetch('https://valorant-api.com/v1/agents?isPlayableCharacter=true')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json?.data) return;
        const list: ValorantAgentItem[] = (json.data as any[])
          .filter((a) => a.fullPortrait || a.fullPortraitV2)
          .map((a) => ({
            uuid: a.uuid,
            displayName: a.displayName,
            role: a.role?.displayName || 'Agent',
            portrait: a.fullPortraitV2 || a.fullPortrait,
          }));
        const featured = list.filter((a) => FEATURED_VAL_AGENTS.has(a.displayName));
        setAgents(featured.length >= 4 ? featured : list.slice(0, 10));
      })
      .catch(() => {
        // Offline / blocked fallback handled by map splash
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Reset slide index when switching discipline
  useEffect(() => {
    setIdx(0);
  }, [discipline]);

  const slideCount =
    discipline === 'valorant'
      ? Math.max(agents.length, valMaps.length, 1)
      : discipline === 'lq'
      ? Math.max(lqHeroes.length, 1)
      : discipline === 'football'
      ? 2
      : 1;

  const goToSlide = (next: number) => {
    setIdx(next);
  };

  useEffect(() => {
    if (slideCount <= 1) return;
    const timer = window.setInterval(() => {
      setIdx((cur) => (cur + 1) % slideCount);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [slideCount, discipline]);

  const activeAgent = agents.length > 0 ? agents[idx % agents.length] : null;
  const activeMap = valMaps.length > 0 ? valMaps[idx % valMaps.length] : null;
  const activeHero = lqHeroes.length > 0 ? lqHeroes[idx % lqHeroes.length] : null;

  const showCupVideo = discipline === 'all';
  const showValorantVisual = discipline === 'valorant';
  const showLqVisual = discipline === 'lq';
  const showFootballVisual = discipline === 'football';

  const accentColor = showValorantVisual
    ? '#FF4655'
    : showLqVisual
    ? '#F59E0B'
    : showFootballVisual
    ? '#3FB68B'
    : '#FF4655';

  const spotlightTag = showCupVideo
    ? 'FIT CUP SEASON 3'
    : showValorantVisual
    ? activeAgent
      ? `${activeAgent.displayName} · ${activeAgent.role}`
      : activeMap
      ? `MAP · ${activeMap.name}`
      : 'VALORANT · 5V5'
    : showLqVisual
    ? activeHero
      ? `${activeHero.name} · ${activeHero.role}`
      : 'LIÊN QUÂN · 5V5'
    : idx % 2 === 0
    ? `${footballTeamsCount} ĐỘI · ${footballMatchesCount} TRẬN`
    : venueName || 'SÂN CỎ FIT CUP S3';

  return (
    <div className="relative h-[300px] sm:h-[340px] bg-[#212E3B] border border-[#343434] p-7 flex flex-col justify-between overflow-hidden group">

      {/* Background visual layer */}
      {showCupVideo && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#0F1923]">
          <video
            src="/cup.mp4"
            preload="auto"
            autoPlay
            loop
            muted
            playsInline
            onLoadedData={() => setCupReady(true)}
            onCanPlay={() => setCupReady(true)}
            className={`relative w-full h-full object-cover scale-[1.16] origin-[68%_32%] transition-opacity duration-500 ${
              cupReady ? 'opacity-100' : 'opacity-0'
            }`}
            style={{ objectPosition: '76% 46%' }}
          />
          {/* Bottom mask to completely hide bottom-right watermark & keep bottom label crisp */}
          <div className="absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#0F1923] via-[#0F1923]/75 to-transparent" />
        </div>
      )}

      {showValorantVisual && activeMap?.localSplash && (
        <img
          key={`map-${activeMap.id}`}
          src={activeMap.localSplash}
          alt={activeMap.name}
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-40"
          style={{ animation: 'heroKenBurns 7.5s ease-out forwards' }}
        />
      )}

      {showLqVisual && activeHero && (
        <img
          key={`lq-bg-${activeHero.id}`}
          src={activeHero.image}
          alt=""
          aria-hidden
          className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25 blur-sm"
          style={{ animation: 'heroKenBurns 7.5s ease-out forwards' }}
        />
      )}

      {showFootballVisual && (
        <>
          <img
            src="/fitcup-s3-banner.jpg"
            alt="FIT CUP S3"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-25"
          />
          <svg
            viewBox="0 0 420 340"
            className="pointer-events-none absolute inset-0 w-full h-full"
            style={{ animation: 'pitchPulse 4s ease-in-out infinite' }}
            aria-hidden
          >
            <rect x="24" y="24" width="372" height="292" fill="none" stroke="#3FB68B" strokeWidth="1.2" />
            <line x1="210" y1="24" x2="210" y2="316" stroke="#3FB68B" strokeWidth="1.2" />
            <circle cx="210" cy="170" r="46" fill="none" stroke="#3FB68B" strokeWidth="1.2" />
            <rect x="24" y="102" width="54" height="136" fill="none" stroke="#3FB68B" strokeWidth="1.2" />
            <rect x="342" y="102" width="54" height="136" fill="none" stroke="#3FB68B" strokeWidth="1.2" />
          </svg>
        </>
      )}

      {/* Subtle readability scrim (no static frozen streak) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: showCupVideo
            ? 'linear-gradient(95deg, rgba(15,25,35,0.88) 0%, rgba(15,25,35,0.45) 45%, rgba(15,25,35,0.06) 100%)'
            : 'linear-gradient(110deg, rgba(15,25,35,0.92) 0%, rgba(15,25,35,0.72) 52%, rgba(15,25,35,0.38) 100%)',
        }}
      />

      {/* Esports Aura + Floating Energy Sparks (Valorant & Liên Quân) */}
      {(showValorantVisual || showLqVisual) && (
        <>
          <div
            className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 w-56 h-56 rounded-full blur-3xl"
            style={{
              backgroundColor: accentColor,
              animation: 'heroAuraPulse 4.5s ease-in-out infinite',
            }}
          />
          {[
            { right: '14%', bottom: '18%', delay: '0s', dur: '3.6s' },
            { right: '26%', bottom: '28%', delay: '1.1s', dur: '4.2s' },
            { right: '8%', bottom: '36%', delay: '2.0s', dur: '3.9s' },
            { right: '34%', bottom: '14%', delay: '0.7s', dur: '4.6s' },
            { right: '20%', bottom: '42%', delay: '2.8s', dur: '3.8s' },
          ].map((sp, i) => (
            <span
              key={i}
              className="pointer-events-none absolute w-1.5 h-1.5 rounded-full"
              style={{
                right: sp.right,
                bottom: sp.bottom,
                backgroundColor: accentColor,
                boxShadow: `0 0 8px ${accentColor}`,
                animation: `heroSparkRise ${sp.dur} ease-out ${sp.delay} infinite`,
              }}
            />
          ))}
        </>
      )}

      {/* Right-side dynamic character / hero portrait */}
      <AnimatePresence mode="sync">
        {showValorantVisual && activeAgent && (
          <motion.div
            key={`agent-${activeAgent.uuid}`}
            initial={{ opacity: 0, x: 24, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -18, scale: 0.96 }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-y-0 right-0 left-0 flex items-end justify-end z-[5] overflow-hidden pr-1 pt-4"
          >
            <div
              className="relative h-full flex items-end justify-end"
              style={{ animation: 'heroFloatSlow 6s ease-in-out infinite' }}
            >
              <img
                src={activeAgent.portrait}
                alt={activeAgent.displayName}
                className="h-full w-auto max-w-none object-contain drop-shadow-[0_12px_28px_rgba(0,0,0,0.85)]"
              />
            </div>
            <motion.div
              key={`val-sweep-${activeAgent.uuid}`}
              className="pointer-events-none absolute inset-y-0 left-0 w-1/2 z-10"
              initial={{ x: '-140%', opacity: 0 }}
              animate={{ x: ['-140%', '320%'], opacity: [0, 0.55, 0] }}
              transition={{
                duration: 2.6,
                repeat: Infinity,
                repeatDelay: 2.4,
                ease: 'easeInOut',
                delay: 0.25,
              }}
              style={{
                background:
                  'linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.48) 50%, transparent 100%)',
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <div className="pointer-events-none absolute inset-y-0 right-6 flex items-center z-[5]">
        <AnimatePresence mode="wait">
          {showLqVisual && activeHero && (
            <motion.div
              key={`hero-${activeHero.id}`}
              initial={{ opacity: 0, x: 20, scale: 0.96 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -16, scale: 0.96 }}
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <div
                className="w-[152px] sm:w-[168px] h-[178px] sm:h-[192px] border border-amber-400/55 bg-[#0F1923]/85 overflow-hidden shadow-2xl relative"
                style={{
                  clipPath:
                    'polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px)',
                }}
              >
                <img
                  src={activeHero.image}
                  alt={activeHero.name}
                  className="w-full h-full object-cover object-center"
                  style={{ animation: 'heroFloatSlow 6s ease-in-out infinite' }}
                />
                <motion.div
                  key={`lq-sweep-${activeHero.id}`}
                  className="pointer-events-none absolute inset-y-0 left-0 w-1/2"
                  initial={{ x: '-140%', opacity: 0 }}
                  animate={{ x: ['-140%', '320%'], opacity: [0, 0.55, 0] }}
                  transition={{
                    duration: 2.6,
                    repeat: Infinity,
                    repeatDelay: 2.4,
                    ease: 'easeInOut',
                    delay: 0.25,
                  }}
                  style={{
                    background:
                      'linear-gradient(105deg, transparent 0%, rgba(255,255,255,0.55) 50%, transparent 100%)',
                  }}
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F1923] via-[#0F1923]/85 to-transparent px-3 py-2">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {activeHero.role}
                  </div>
                  <div className="font-anton text-[18px] leading-tight uppercase text-[#F9F9F9]">
                    {activeHero.name}
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {showFootballVisual && (
        <div
          key={`fb-${idx % 2}`}
          className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 z-[5] hidden sm:flex flex-col items-end gap-2"
        >
          <div
            className="w-[146px] h-[146px] rounded-full border-2 border-[#3FB68B]/55 bg-[#0F1923]/85 flex items-center justify-center p-4 shadow-2xl"
            style={{ animation: 'heroFloatSlow 5s ease-in-out infinite' }}
          >
            <img
              src="/logo-it-neu.png"
              alt="FIT CUP"
              className="w-full h-full object-contain"
            />
          </div>
        </div>
      )}

      {/* Top label */}
      <div className="relative z-10 flex items-center justify-between gap-2">
        <span className="text-[11px] sm:text-[12px] font-bold uppercase tracking-[0.14em] text-[#A3ABB3] truncate">
          {artTop}
        </span>
        <span
          className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-[#0F1923]/90 border border-white/15 text-[#F9F9F9] whitespace-nowrap shrink-0"
          style={{ borderColor: `${accentColor}66` }}
        >
          {spotlightTag}
        </span>
      </div>

      {/* Main Poster Headline */}
      <div className="relative z-10 font-anton text-[60px] sm:text-[68px] leading-[0.95] text-[#F9F9F9] uppercase whitespace-pre-line drop-shadow-[0_4px_18px_rgba(0,0,0,0.65)]">
        {artTitle}
      </div>

      {/* Bottom bar + slide indicators */}
      <div className="relative z-10 flex items-end justify-between gap-3">
        <div className="text-[11px] sm:text-[12px] font-bold uppercase tracking-[0.12em] text-[#ECE8E1]/90 truncate">
          {artBottom}
        </div>
        {slideCount > 1 && (
          <div className="flex items-center gap-1.5 shrink-0">
            {Array.from({ length: Math.min(slideCount, 6) }).map((_, dotIdx) => {
              const isActive = idx % Math.min(slideCount, 6) === dotIdx;
              return (
                <button
                  key={dotIdx}
                  type="button"
                  aria-label={`Slide ${dotIdx + 1}`}
                  onClick={() => goToSlide(dotIdx)}
                  className={`h-1.5 transition-all cursor-pointer ${
                    isActive ? 'w-5' : 'w-1.5 bg-white/30 hover:bg-white/60'
                  }`}
                  style={isActive ? { backgroundColor: accentColor } : undefined}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
