import { GitBranch } from 'lucide-react';
import { Badge, Button, Card } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import { formatTeamSource } from '../../lib/football';

export default function BracketTab({ onSwitchTab }: { onSwitchTab: (tab: string) => void }) {
  const { tournament, confirmQualifiersAndBuildKnockout } = useFootballLeagueStore();

  if (!tournament) return null;

  const groupStage = tournament.stages.find((s) => s.type === 'group');
  const koStage = tournament.stages.find((s) => s.type === 'knockout');

  if (!koStage) {
    return (
      <Card className="p-8 text-center text-xs text-fc-muted-fg">
        Giải đấu hiện chưa có giai đoạn loại trực tiếp.
      </Card>
    );
  }

  const koMatches = tournament.matches.filter((m) => m.stageId === koStage.id);
  const teamById = new Map(tournament.teams.map((t) => [t.id, t]));
  const rounds = Array.from(new Set(koMatches.map((m) => m.round))).sort((a, b) => a - b);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-fc-primary" />
          <h2 className="font-heading text-base uppercase text-white">
            {koStage.name} ({koMatches.length} trận)
          </h2>
        </div>
        {groupStage && (
          <Button
            size="sm"
            variant="primary"
            onClick={() => confirmQualifiersAndBuildKnockout(groupStage.id, koStage.id)}
          >
            Tạo / Cập nhật nhánh từ vòng bảng
          </Button>
        )}
      </div>

      {koMatches.length === 0 ? (
        <Card className="p-8 text-center space-y-3">
          <div className="text-xs text-fc-muted-fg">
            Chưa có nhánh đấu loại trực tiếp. Hãy xác nhận đội đi tiếp từ tab Bảng xếp hạng hoặc bấm nút bên trên.
          </div>
          <Button size="sm" variant="secondary" onClick={() => onSwitchTab('standings')}>
            Về tab Bảng xếp hạng →
          </Button>
        </Card>
      ) : (
        <div className="overflow-x-auto pb-2">
          <div className="flex gap-6 min-w-max">
            {rounds.map((r) => {
              const list = koMatches
                .filter((m) => m.round === r)
                .sort((a, b) => (a.isThirdPlace ? 1 : 0) - (b.isThirdPlace ? 1 : 0));
              const roundLabel =
                list.every((m) => m.code === 'CK' || m.code === 'HB')
                  ? 'Chung kết & Hạng 3'
                  : list.length === 2 && !list[0].isThirdPlace
                  ? 'Bán kết'
                  : list.length === 4
                  ? 'Tứ kết'
                  : `Vòng ${r}`;

              return (
                <div key={r} className="w-72 space-y-3">
                  <div className="font-heading text-xs uppercase tracking-widest text-fc-primary-light border-b border-white/10 pb-1.5">
                    {roundLabel}
                  </div>
                  <div className="space-y-3">
                    {list.map((m) => {
                      const home = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
                      const away = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
                      return (
                        <Card key={m.id} chamfer className="p-3 space-y-2">
                          <div className="flex items-center justify-between text-[11px]">
                            <Badge variant={m.isThirdPlace ? 'warning' : 'neutral'}>{m.code}</Badge>
                            <button
                              type="button"
                              onClick={() => onSwitchTab('results')}
                              className="text-fc-blue hover:underline cursor-pointer"
                            >
                              Nhập tỉ số
                            </button>
                          </div>
                          <div className="space-y-1.5 text-xs">
                            <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-fc-muted/60">
                              <span className="truncate font-medium text-white">
                                {home?.name ?? formatTeamSource(m.homeSource, tournament.matches)}
                              </span>
                              <span className="font-heading font-bold text-white tabular-nums ml-2">
                                {m.score.home ?? '-'}
                                {m.penalties?.home !== null && m.penalties?.home !== undefined
                                  ? ` (${m.penalties.home})`
                                  : ''}
                              </span>
                            </div>
                            <div className="flex items-center justify-between px-2.5 py-1.5 rounded bg-fc-muted/60">
                              <span className="truncate font-medium text-white">
                                {away?.name ?? formatTeamSource(m.awaySource, tournament.matches)}
                              </span>
                              <span className="font-heading font-bold text-white tabular-nums ml-2">
                                {m.score.away ?? '-'}
                                {m.penalties?.away !== null && m.penalties?.away !== undefined
                                  ? ` (${m.penalties.away})`
                                  : ''}
                              </span>
                            </div>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
