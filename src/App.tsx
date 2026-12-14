import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import Home from './pages/Home';
import PinGate from './components/common/PinGate';

const OverlaysPage = lazy(() => import('./pages/OverlaysPage'));
const ThemePage = lazy(() => import('./pages/ThemePage'));
const BroadcastControl = lazy(() => import('./pages/BroadcastControl'));
const DrawControl = lazy(() => import('./pages/DrawControl'));
const DrawOverlay = lazy(() => import('./pages/common/DrawOverlay'));

const LQControl = lazy(() => import('./pages/lq/LQControl'));
const LQOverlay = lazy(() => import('./pages/lq/LQOverlay'));
const LQLivestreamOverlay = lazy(() => import('./pages/lq/LQLivestreamOverlay'));
const LQHeroLineupOverlay = lazy(() => import('./pages/lq/LQHeroLineupOverlay'));
const LQAdmin = lazy(() => import('./pages/lq/LQAdmin'));
const ScheduleControl = lazy(() => import('./pages/lq/ScheduleControl'));
const ScheduleOverlay = lazy(() => import('./pages/lq/ScheduleOverlay'));

const ValorantControl = lazy(() => import('./pages/valorant/ValorantControl'));
const ValorantOverlay = lazy(() => import('./pages/valorant/ValorantOverlay'));
const ValorantVetoBarOverlay = lazy(() =>
  import('./pages/valorant/ValorantExtraOverlays').then((m) => ({ default: m.ValorantVetoBarOverlay }))
);
const ValorantSeriesOverlay = lazy(() =>
  import('./pages/valorant/ValorantExtraOverlays').then((m) => ({ default: m.ValorantSeriesOverlay }))
);
const ValorantLineupOverlay = lazy(() =>
  import('./pages/valorant/ValorantExtraOverlays').then((m) => ({ default: m.ValorantLineupOverlay }))
);
const ValorantMapPoolOverlay = lazy(() =>
  import('./pages/valorant/ValorantExtraOverlays').then((m) => ({ default: m.ValorantMapPoolOverlay }))
);

const MasterOverlay = lazy(() => import('./pages/common/MasterOverlay'));
const StartingOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.StartingOverlay }))
);
const IntermissionOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.IntermissionOverlay }))
);
const EndingOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.EndingOverlay }))
);
const PauseOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.PauseOverlay }))
);
const PreviewOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.PreviewOverlay }))
);
const LineupOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.LineupOverlay }))
);
const ScorebugOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.ScorebugOverlay }))
);
const ResultOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.ResultOverlay }))
);
const StandingsOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.StandingsOverlay }))
);
const BracketOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.BracketOverlay }))
);
const LowerThirdOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.LowerThirdOverlay }))
);
const TickerOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.TickerOverlay }))
);
const CastOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.CastOverlay }))
);
const SponsorsOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.SponsorsOverlay }))
);
const ChampionOverlay = lazy(() =>
  import('./pages/common/CommonOverlayPages').then((m) => ({ default: m.ChampionOverlay }))
);

const Matches = lazy(() => import('./pages/Matches'));
const FootballReportPage = lazy(() => import('./pages/football/FootballReportPage'));
const FootballManagePage = lazy(() => import('./pages/football/FootballManagePage'));
const LeagueStatsPage = lazy(() =>
  import('./pages/football/PublicLeaguePages').then((m) => ({ default: m.LeagueStatsPage }))
);

const PublicHomePage = lazy(() =>
  import('./pages/public/PublicHubPages').then((m) => ({ default: m.PublicHomePage }))
);
const PublicSchedulePage = lazy(() =>
  import('./pages/public/PublicHubPages').then((m) => ({ default: m.PublicSchedulePage }))
);
const PublicStandingsPage = lazy(() =>
  import('./pages/public/PublicHubPages').then((m) => ({ default: m.PublicStandingsPage }))
);
const PublicBracketPage = lazy(() =>
  import('./pages/public/PublicHubPages').then((m) => ({ default: m.PublicBracketPage }))
);
const PublicTeamsPage = lazy(() =>
  import('./pages/public/PublicDetailPages').then((m) => ({ default: m.PublicTeamsPage }))
);
const PublicTeamDetailPage = lazy(() =>
  import('./pages/public/PublicDetailPages').then((m) => ({ default: m.PublicTeamDetailPage }))
);
const PublicPlayerDetailPage = lazy(() =>
  import('./pages/public/PublicDetailPages').then((m) => ({ default: m.PublicPlayerDetailPage }))
);
const PublicMatchDetailPage = lazy(() =>
  import('./pages/public/PublicDetailPages').then((m) => ({ default: m.PublicMatchDetailPage }))
);
const PublicInfoPage = lazy(() =>
  import('./pages/public/PublicDetailPages').then((m) => ({ default: m.PublicInfoPage }))
);
const PublicBroadcastPage = lazy(() =>
  import('./pages/public/PublicDetailPages').then((m) => ({ default: m.PublicBroadcastPage }))
);
const PublicRegisterPage = lazy(() =>
  import('./pages/public/PublicDetailPages').then((m) => ({ default: m.PublicRegisterPage }))
);
const PublicRegisterPendingPage = lazy(() =>
  import('./pages/public/PublicDetailPages').then((m) => ({ default: m.PublicRegisterPendingPage }))
);

const MatchRoomPage = lazy(() =>
  import('./pages/room/MatchRoomPages').then((m) => ({ default: m.MatchRoomPage }))
);
const MatchBanPickPage = lazy(() =>
  import('./pages/room/MatchRoomPages').then((m) => ({ default: m.MatchBanPickPage }))
);
const RefereeMatchesPage = lazy(() =>
  import('./pages/referee/RefereePages').then((m) => ({ default: m.RefereeMatchesPage }))
);
const RefereeControlPage = lazy(() =>
  import('./pages/referee/RefereePages').then((m) => ({ default: m.RefereeControlPage }))
);
const AdminOverviewPage = lazy(() =>
  import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminOverviewPage }))
);
const AdminTeamsPage = lazy(() =>
  import('./pages/admin/AdminPages').then((m) => ({ default: m.AdminTeamsPage }))
);
const AdminDrawPage = lazy(() =>
  import('./pages/admin/AdminWorkflowPages').then((m) => ({ default: m.AdminDrawPage }))
);
const AdminSchedulePage = lazy(() =>
  import('./pages/admin/AdminWorkflowPages').then((m) => ({ default: m.AdminSchedulePage }))
);
const AdminResultsPage = lazy(() =>
  import('./pages/admin/AdminWorkflowPages').then((m) => ({ default: m.AdminResultsPage }))
);
const AdminStandingsPage = lazy(() =>
  import('./pages/admin/AdminWorkflowPages').then((m) => ({ default: m.AdminStandingsPage }))
);
const AdminBroadcastPage = lazy(() =>
  import('./pages/admin/AdminWorkflowPages').then((m) => ({ default: m.AdminBroadcastPage }))
);
const AdminThemePage = lazy(() =>
  import('./pages/admin/AdminWorkflowPages').then((m) => ({ default: m.AdminThemePage }))
);
const AdminSettingsPage = lazy(() =>
  import('./pages/admin/AdminWorkflowPages').then((m) => ({ default: m.AdminSettingsPage }))
);
const SharedLoginPage = lazy(() =>
  import('./pages/shared/SharedStatePages').then((m) => ({ default: m.SharedLoginPage }))
);
const SharedNotFoundPage = lazy(() =>
  import('./pages/shared/SharedStatePages').then((m) => ({ default: m.SharedNotFoundPage }))
);
const SharedOfflinePage = lazy(() =>
  import('./pages/shared/SharedStatePages').then((m) => ({ default: m.SharedOfflinePage }))
);
const SharedEmptyPage = lazy(() =>
  import('./pages/shared/SharedStatePages').then((m) => ({ default: m.SharedEmptyPage }))
);
const SharedLoadingPage = lazy(() =>
  import('./pages/shared/SharedStatePages').then((m) => ({ default: m.SharedLoadingPage }))
);

const Loading = () => (
  <div className="min-h-screen bg-[#1A242E] flex items-center justify-center px-4">
    <div className="bg-[#212E3B] border border-[#343434] p-8 max-w-md w-full space-y-4">
      <div className="font-anton text-[26px] uppercase text-[#F9F9F9]">ĐANG TẢI DỮ LIỆU</div>
      <div className="space-y-2.5 animate-pulse">
        <div className="h-3.5 w-3/4 bg-[#2A3948]" />
        <div className="h-3 w-1/2 bg-[#0F1923]" />
      </div>
    </div>
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          {/* Trang công khai (Figma Public Hub) */}
          <Route path="/" element={<PublicHomePage />} />
          <Route path="/lich-dau" element={<PublicSchedulePage />} />
          <Route path="/bang-xep-hang" element={<PublicStandingsPage />} />
          <Route path="/nhanh-dau" element={<PublicBracketPage />} />
          <Route path="/doi-tuyen" element={<PublicTeamsPage />} />
          <Route path="/doi-tuyen/:id" element={<PublicTeamDetailPage />} />
          <Route path="/tuyen-thu/:id" element={<PublicPlayerDetailPage />} />
          <Route path="/tran/:id" element={<PublicMatchDetailPage />} />
          <Route path="/thong-tin-giai" element={<PublicInfoPage />} />
          <Route path="/phat-song" element={<PublicBroadcastPage />} />
          <Route path="/dang-ky" element={<PublicRegisterPage />} />
          <Route path="/dang-ky/cho-duyet" element={<PublicRegisterPendingPage />} />

          {/* Phòng chờ trận đấu & Ban/Pick */}
          <Route path="/phong-cho/:id" element={<MatchRoomPage />} />
          <Route path="/phong-cho/:id/ban-pick" element={<MatchBanPickPage />} />

          {/* Điều khiển trọng tài */}
          <Route path="/trong-tai" element={<PinGate><RefereeMatchesPage /></PinGate>} />
          <Route path="/trong-tai/:id" element={<PinGate><RefereeControlPage /></PinGate>} />

          {/* Trung tâm điều khiển BTC */}
          <Route path="/quan-tri" element={<PinGate><AdminOverviewPage /></PinGate>} />
          <Route path="/quan-tri/doi-tuyen" element={<PinGate><AdminTeamsPage /></PinGate>} />
          <Route path="/quan-tri/boc-tham" element={<PinGate><AdminDrawPage /></PinGate>} />
          <Route path="/quan-tri/xep-lich" element={<PinGate><AdminSchedulePage /></PinGate>} />
          <Route path="/quan-tri/ket-qua" element={<PinGate><AdminResultsPage /></PinGate>} />
          <Route path="/quan-tri/xep-hang" element={<PinGate><AdminStandingsPage /></PinGate>} />
          <Route path="/quan-tri/phat-song" element={<PinGate><AdminBroadcastPage /></PinGate>} />
          <Route path="/quan-tri/giao-dien" element={<PinGate><AdminThemePage /></PinGate>} />
          <Route path="/quan-tri/cai-dat" element={<PinGate><AdminSettingsPage /></PinGate>} />

          {/* Admin Login & Shared States */}
          <Route path="/admin" element={<SharedLoginPage />} />
          <Route path="/404" element={<SharedNotFoundPage />} />
          <Route path="/mat-ket-noi" element={<SharedOfflinePage />} />
          <Route path="/trang-thai-rong" element={<SharedEmptyPage />} />
          <Route path="/dang-tai" element={<SharedLoadingPage />} />
          <Route path="/quan-tri/esports" element={<PinGate><Home /></PinGate>} />
          <Route path="/overlays" element={<PinGate><OverlaysPage /></PinGate>} />
          <Route path="/theme" element={<PinGate><ThemePage /></PinGate>} />
          <Route path="/broadcast/control" element={<PinGate><BroadcastControl /></PinGate>} />
          <Route path="/draw/control" element={<PinGate><DrawControl /></PinGate>} />

          {/* Overlays Chung */}
          <Route path="/overlay/draw" element={<DrawOverlay />} />
          <Route path="/overlay/master" element={<MasterOverlay />} />
          <Route path="/overlay/starting" element={<StartingOverlay />} />
          <Route path="/overlay/intermission" element={<IntermissionOverlay />} />
          <Route path="/overlay/ending" element={<EndingOverlay />} />
          <Route path="/overlay/pause" element={<PauseOverlay />} />
          <Route path="/overlay/preview" element={<PreviewOverlay />} />
          <Route path="/overlay/lineup" element={<LineupOverlay />} />
          <Route path="/overlay/scorebug" element={<ScorebugOverlay />} />
          <Route path="/overlay/result" element={<ResultOverlay />} />
          <Route path="/overlay/standings" element={<StandingsOverlay />} />
          <Route path="/overlay/bracket" element={<BracketOverlay />} />
          <Route path="/overlay/lowerthird" element={<LowerThirdOverlay />} />
          <Route path="/overlay/ticker" element={<TickerOverlay />} />
          <Route path="/overlay/cast" element={<CastOverlay />} />
          <Route path="/overlay/sponsors" element={<SponsorsOverlay />} />
          <Route path="/overlay/champion" element={<ChampionOverlay />} />

          {/* Liên Quân Mobile */}
          <Route path="/lq/control" element={<PinGate><LQControl /></PinGate>} />
          <Route path="/lq/overlay" element={<LQOverlay />} />
          <Route path="/lq/overlay/stream" element={<LQLivestreamOverlay />} />
          <Route path="/lq/overlay/lineup-heroes" element={<LQHeroLineupOverlay />} />
          <Route path="/lq/overlay/schedule" element={<ScheduleOverlay />} />
          <Route path="/lq/schedule" element={<PinGate><ScheduleControl /></PinGate>} />
          <Route path="/lq/admin" element={<PinGate><LQAdmin /></PinGate>} />

          {/* Valorant */}
          <Route path="/valorant/control" element={<PinGate><ValorantControl /></PinGate>} />
          <Route path="/valorant/overlay" element={<ValorantOverlay />} />
          <Route path="/valorant/overlay/veto-bar" element={<ValorantVetoBarOverlay />} />
          <Route path="/valorant/overlay/series" element={<ValorantSeriesOverlay />} />
          <Route path="/valorant/overlay/lineup" element={<ValorantLineupOverlay />} />
          <Route path="/valorant/overlay/map-pool" element={<ValorantMapPoolOverlay />} />

          {/* Bóng đá */}
          <Route path="/matches" element={<PinGate><Matches /></PinGate>} />
          <Route path="/football" element={<PinGate><FootballReportPage /></PinGate>} />
          <Route path="/football/manage" element={<PinGate><FootballManagePage /></PinGate>} />
          <Route path="/football/:reportId" element={<PinGate><FootballReportPage /></PinGate>} />
          <Route path="/football/league" element={<PublicHomePage />} />
          <Route path="/football/league/schedule" element={<PublicSchedulePage />} />
          <Route path="/football/league/standings" element={<PublicStandingsPage />} />
          <Route path="/football/league/bracket" element={<PublicBracketPage />} />
          <Route path="/football/league/teams" element={<PublicTeamsPage />} />
          <Route path="/football/league/team/:id" element={<PublicTeamDetailPage />} />
          <Route path="/football/league/match/:id" element={<PublicMatchDetailPage />} />
          <Route path="/football/league/stats" element={<LeagueStatsPage />} />
          <Route path="*" element={<SharedNotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
