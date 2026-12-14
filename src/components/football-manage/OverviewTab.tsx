import { useState } from 'react';
import { Copy, Database, Lock, Play, Trophy, Users, Calendar } from 'lucide-react';
import { Badge, Button, Card, Input } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import { isMatchCompleted } from '../../lib/football';

export default function OverviewTab({ onSwitchTab }: { onSwitchTab: (tab: string) => void }) {
  const { tournament, loadSampleTournament, cloneActiveTournament, saving } =
    useFootballLeagueStore();
  const [cloneName, setCloneName] = useState('');
  const [cloneSeason, setCloneSeason] = useState('2027');

  if (!tournament) return null;

  const approvedTeams = tournament.teams.filter((t) => t.status === 'approved').length;
  const completedMatches = tournament.matches.filter(isMatchCompleted).length;
  const groupStage = tournament.stages.find((s) => s.type === 'group');

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card chamfer hatch accentTop="primary" className="p-4">
          <div className="flex items-center justify-between text-fc-muted-fg text-xs uppercase tracking-wider">
            <span>Đội tham dự</span>
            <Users className="w-4 h-4 text-fc-primary" />
          </div>
          <div className="mt-2 font-heading text-3xl text-white tabular-nums">
            {approvedTeams}
            <span className="text-sm text-fc-muted-fg font-body ml-1.5">
              / {tournament.teams.length} đội
            </span>
          </div>
          <div className="mt-2 text-xs text-fc-muted-fg">
            {tournament.players.length} cầu thủ đã đăng ký
          </div>
        </Card>

        <Card chamfer hatch accentTop="blue" className="p-4">
          <div className="flex items-center justify-between text-fc-muted-fg text-xs uppercase tracking-wider">
            <span>Trận đấu</span>
            <Calendar className="w-4 h-4 text-fc-blue" />
          </div>
          <div className="mt-2 font-heading text-3xl text-white tabular-nums">
            {completedMatches}
            <span className="text-sm text-fc-muted-fg font-body ml-1.5">
              / {tournament.matches.length} trận
            </span>
          </div>
          <div className="mt-2 text-xs text-fc-muted-fg">
            {tournament.venues.length} sân thi đấu khả dụng
          </div>
        </Card>

        <Card chamfer hatch accentTop="red" className="p-4">
          <div className="flex items-center justify-between text-fc-muted-fg text-xs uppercase tracking-wider">
            <span>Bốc thăm</span>
            <Lock className="w-4 h-4 text-fc-red" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <Badge variant={groupStage?.drawLocked ? 'success' : 'warning'}>
              {groupStage?.drawLocked ? 'Đã khóa bảng' : 'Chưa khóa'}
            </Badge>
          </div>
          <div className="mt-2 text-xs text-fc-muted-fg">
            {groupStage?.groups.length ?? 0} bảng · {tournament.draws.length} lần bốc
          </div>
        </Card>

        <Card chamfer hatch className="p-4">
          <div className="flex items-center justify-between text-fc-muted-fg text-xs uppercase tracking-wider">
            <span>Thời gian giải</span>
            <Trophy className="w-4 h-4 text-fc-primary-light" />
          </div>
          <div className="mt-2 font-heading text-lg text-white tabular-nums">
            {tournament.startDate} → {tournament.endDate}
          </div>
          <div className="mt-2 text-xs text-fc-muted-fg">
            Mùa {tournament.season} · {tournament.stages.length} giai đoạn
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-fc-primary" />
            <h2 className="font-heading text-base uppercase tracking-wider text-white">
              Nạp dữ liệu mẫu nhanh (FIT CUP S3)
            </h2>
          </div>
          <p className="text-xs text-fc-muted-fg leading-relaxed">
            Tạo nhanh giải đấu mẫu kèm đội, cầu thủ (8 cầu thủ/đội), sân thi đấu và khung thời gian
            22/11/2026 – 07/01/2027 để kiểm thử toàn bộ quy trình bốc thăm, xếp lịch và tính bảng.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={saving}
              onClick={() => loadSampleTournament(8)}
              icon={<Play className="w-3.5 h-3.5" />}
            >
              Mẫu 8 đội (2 bảng)
            </Button>
            <Button
              size="sm"
              variant="primary"
              disabled={saving}
              onClick={() => loadSampleTournament(12)}
              icon={<Play className="w-3.5 h-3.5" />}
            >
              Mẫu 12 đội (3 bảng)
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={saving}
              onClick={() => loadSampleTournament(16)}
              icon={<Play className="w-3.5 h-3.5" />}
            >
              Mẫu 16 đội (4 bảng)
            </Button>
          </div>
          <div className="pt-2 border-t border-white/10 flex flex-wrap gap-2">
            <Button size="sm" variant="ghost" onClick={() => onSwitchTab('teams')}>
              Quản lý đội & cầu thủ →
            </Button>
            <Button size="sm" variant="ghost" onClick={() => onSwitchTab('draw')}>
              Chia bảng / Bốc thăm →
            </Button>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Copy className="w-4 h-4 text-fc-blue" />
            <h2 className="font-heading text-base uppercase tracking-wider text-white">
              Nhân bản giải cho mùa mới
            </h2>
          </div>
          <p className="text-xs text-fc-muted-fg">
            Giữ nguyên danh sách đội, cầu thủ, sân và luật thi đấu; làm mới toàn bộ bảng, lịch và kết quả.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Tên giải mới"
              placeholder={`${tournament.name} (Mùa mới)`}
              value={cloneName}
              onChange={(e) => setCloneName(e.target.value)}
            />
            <Input
              label="Mùa giải"
              placeholder="2027"
              value={cloneSeason}
              onChange={(e) => setCloneSeason(e.target.value)}
            />
          </div>
          <Button
            size="sm"
            variant="blue"
            disabled={saving}
            onClick={() =>
              cloneActiveTournament(
                cloneName.trim() || `${tournament.name} (${cloneSeason})`,
                cloneSeason.trim() || '2027'
              )
            }
            icon={<Copy className="w-3.5 h-3.5" />}
          >
            Nhân bản sang giải mới
          </Button>
        </Card>
      </div>
    </div>
  );
}
