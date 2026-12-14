import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useGoBack } from '../../components/ui';
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Database,
  Dices,
  ExternalLink,
  FileSpreadsheet,
  GitBranch,
  LayoutDashboard,
  Loader2,
  Plus,
  Settings2,
  Trophy,
  Users,
  AlertCircle,
} from 'lucide-react';
import { Badge, Button, Card } from '../../components/ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import OverviewTab from '../../components/football-manage/OverviewTab';
import SetupTab from '../../components/football-manage/SetupTab';
import TeamsTab from '../../components/football-manage/TeamsTab';
import DrawTab from '../../components/football-manage/DrawTab';
import ScheduleTab from '../../components/football-manage/ScheduleTab';
import ResultsTab from '../../components/football-manage/ResultsTab';
import StandingsTab from '../../components/football-manage/StandingsTab';
import BracketTab from '../../components/football-manage/BracketTab';
import StatsTab from '../../components/football-manage/StatsTab';
import ImportExportTab from '../../components/football-manage/ImportExportTab';

type ManageTabId =
  | 'overview'
  | 'setup'
  | 'teams'
  | 'draw'
  | 'schedule'
  | 'results'
  | 'standings'
  | 'bracket'
  | 'stats'
  | 'io';

const TABS: Array<{ id: ManageTabId; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Tổng quan', icon: LayoutDashboard },
  { id: 'setup', label: 'Thiết lập giải', icon: Settings2 },
  { id: 'teams', label: 'Đội & cầu thủ', icon: Users },
  { id: 'draw', label: 'Chia bảng / Bốc thăm', icon: Dices },
  { id: 'schedule', label: 'Lịch đấu', icon: Calendar },
  { id: 'results', label: 'Nhập kết quả', icon: ClipboardCheck },
  { id: 'standings', label: 'Bảng xếp hạng', icon: Trophy },
  { id: 'bracket', label: 'Nhánh đấu', icon: GitBranch },
  { id: 'stats', label: 'Thống kê & thẻ phạt', icon: BarChart3 },
  { id: 'io', label: 'Xuất / Nhập dữ liệu', icon: FileSpreadsheet },
];

export default function FootballManagePage() {
  const goBack = useGoBack('/quan-tri');
  const {
    tournaments,
    tournament,
    loading,
    saving,
    saveError,
    lastSavedAt,
    hydrate,
    switchTournament,
    createNewTournament,
    loadSampleTournament,
  } = useFootballLeagueStore();

  const [tab, setTab] = useState<ManageTabId>('overview');

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  return (
    <div className="hub-modern min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
      {/* Header cố định */}
      <header className="border-b border-[#343434] bg-[#0F1923] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={goBack}
            className="px-2.5 py-1.5 rounded bg-white/5 hover:bg-white/10 text-xs font-semibold text-fc-muted-fg hover:text-fc-fg inline-flex items-center gap-1.5 transition cursor-pointer"
            title="Quay về trang trước"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Quay lại
          </button>
          <Link
            to="/quan-tri"
            className="px-2.5 py-1.5 rounded bg-white/5 hover:bg-white/10 text-xs font-semibold text-fc-muted-fg hover:text-fc-fg inline-flex items-center gap-1.5 transition"
          >
            Trang chủ
          </Link>
          <div>
            <div className="text-[10px] uppercase tracking-widest text-fc-primary font-heading">
              Quản lý giải bóng đá
            </div>
            <h1 className="font-heading text-lg text-white uppercase leading-tight">
              {tournament ? `${tournament.name} · Mùa ${tournament.season}` : 'Chưa có giải đấu'}
            </h1>
          </div>

          {tournaments.length > 0 && (
            <select
              value={tournament?.id || ''}
              onChange={(e) => switchTournament(e.target.value, true)}
              className="h-8 px-2.5 bg-fc-muted border border-white/15 rounded text-xs text-white"
            >
              {tournaments.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.season})
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {saving ? (
            <Badge variant="warning">
              <Loader2 className="w-3 h-3 animate-spin mr-1" /> Đang lưu...
            </Badge>
          ) : saveError ? (
            <Badge variant="red">
              <AlertCircle className="w-3 h-3 mr-1" /> {saveError}
            </Badge>
          ) : (
            <Badge variant="success">
              <CheckCircle2 className="w-3 h-3 mr-1" />
              {lastSavedAt ? 'Đã lưu' : 'Sẵn sàng'}
            </Badge>
          )}

          <Button
            size="sm"
            variant="secondary"
            onClick={() => createNewTournament('FIT CUP Mùa mới', '2027')}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            Giải mới
          </Button>
          <Link to="/football">
            <Button size="sm" variant="secondary">
              Biên bản trận
            </Button>
          </Link>
          <Link to="/football/league" target="_blank">
            <Button size="sm" variant="primary" icon={<ExternalLink className="w-3.5 h-3.5" />}>
              Xem trang công khai
            </Button>
          </Link>
        </div>
      </header>

      {/* Thanh tab */}
      <nav className="border-b border-white/10 bg-fc-surface/60 px-4">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-1 py-2">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-2 rounded text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? 'bg-fc-primary text-black'
                    : 'text-fc-muted-fg hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Nội dung chính */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3 text-fc-muted-fg">
            <Loader2 className="w-8 h-8 animate-spin text-fc-primary" />
            <span className="text-xs uppercase tracking-widest font-heading">
              Đang tải dữ liệu giải đấu...
            </span>
          </div>
        ) : !tournament ? (
          <Card chamfer hatch className="p-8 max-w-2xl mx-auto text-center space-y-5 mt-8">
            <Database className="w-10 h-10 text-fc-primary mx-auto" />
            <div className="space-y-1.5">
              <h2 className="font-heading text-xl text-white uppercase">
                Chưa có giải bóng đá nào
              </h2>
              <p className="text-xs text-fc-muted-fg">
                Nạp nhanh dữ liệu mẫu FIT CUP S3 (8, 12 hoặc 16 đội) để trải nghiệm đầy đủ hoặc tạo giải trống.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <Button size="sm" variant="secondary" onClick={() => loadSampleTournament(8)}>
                Nạp mẫu 8 đội
              </Button>
              <Button size="sm" variant="primary" onClick={() => loadSampleTournament(12)}>
                Nạp mẫu 12 đội (FIT CUP S3)
              </Button>
              <Button size="sm" variant="secondary" onClick={() => loadSampleTournament(16)}>
                Nạp mẫu 16 đội
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => createNewTournament('FIT CUP S3', '2026')}
              >
                Tạo giải trống
              </Button>
            </div>
          </Card>
        ) : (
          <>
            {tab === 'overview' && <OverviewTab onSwitchTab={(id) => setTab(id as ManageTabId)} />}
            {tab === 'setup' && <SetupTab onSwitchTab={(id) => setTab(id as ManageTabId)} />}
            {tab === 'teams' && <TeamsTab />}
            {tab === 'draw' && <DrawTab onSwitchTab={(id) => setTab(id as ManageTabId)} />}
            {tab === 'schedule' && <ScheduleTab />}
            {tab === 'results' && <ResultsTab />}
            {tab === 'standings' && <StandingsTab onSwitchTab={(id) => setTab(id as ManageTabId)} />}
            {tab === 'bracket' && <BracketTab onSwitchTab={(id) => setTab(id as ManageTabId)} />}
            {tab === 'stats' && <StatsTab />}
            {tab === 'io' && <ImportExportTab />}
          </>
        )}
      </main>
    </div>
  );
}
