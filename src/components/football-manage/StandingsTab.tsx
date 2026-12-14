import { CheckCircle2, Info, Trophy } from 'lucide-react';
import { Badge, Button, Card } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import { calculateStandings, rankBestAcrossGroups } from '../../lib/football';

export default function StandingsTab({ onSwitchTab }: { onSwitchTab: (tab: string) => void }) {
  const { tournament, confirmQualifiersAndBuildKnockout } = useFootballLeagueStore();

  if (!tournament) return null;

  const groupStage = tournament.stages.find((s) => s.type === 'group' || s.type === 'league');
  const koStage = tournament.stages.find((s) => s.type === 'knockout');

  if (!groupStage) {
    return (
      <Card className="p-8 text-center text-xs text-fc-muted-fg">
        Giải đấu hiện không có vòng bảng / vòng tròn.
      </Card>
    );
  }

  const tables =
    groupStage.type === 'group'
      ? groupStage.groups.map((g) => ({
          id: g.id,
          title: g.name,
          rows: calculateStandings({
            teamIds: g.teamIds,
            teams: tournament.teams,
            matches: tournament.matches,
            rules: tournament.rules,
            stageId: groupStage.id,
            groupId: g.id,
          }),
        }))
      : [
          {
            id: 'league',
            title: groupStage.name,
            rows: calculateStandings({
              teamIds: tournament.teams.filter((t) => t.status === 'approved').map((t) => t.id),
              teams: tournament.teams,
              matches: tournament.matches,
              rules: tournament.rules,
              stageId: groupStage.id,
            }),
          },
        ];

  const advCount = groupStage.groupConfig?.advancePerGroup ?? 2;
  const bestExtra = groupStage.groupConfig?.bestExtra ?? null;
  const extraRows =
    bestExtra && groupStage.type === 'group'
      ? rankBestAcrossGroups(
          tables.map((t) => ({ groupId: t.id, rows: t.rows })),
          bestExtra.rank
        )
      : [];

  return (
    <div className="space-y-5">
      {koStage && groupStage.type === 'group' && (
        <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="font-heading text-sm uppercase text-white flex items-center gap-2">
              <Trophy className="w-4 h-4 text-fc-primary" />
              Xác nhận đội đi tiếp vào {koStage.name}
            </div>
            <p className="text-xs text-fc-muted-fg mt-0.5">
              Top {advCount} mỗi bảng
              {bestExtra ? ` + ${bestExtra.count} đội hạng ${bestExtra.rank} xuất sắc nhất` : ''}.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {groupStage.qualifiersConfirmed && (
              <Badge variant="success">
                <CheckCircle2 className="w-3 h-3 mr-1" /> Đã xác nhận
              </Badge>
            )}
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                confirmQualifiersAndBuildKnockout(groupStage.id, koStage.id);
                onSwitchTab('bracket');
              }}
            >
              Xác nhận đội đi tiếp &amp; Tạo nhánh đấu
            </Button>
          </div>
        </Card>
      )}

      <div className={`grid grid-cols-1 ${tables.length === 3 ? 'xl:grid-cols-3' : 'xl:grid-cols-2'} gap-5`}>
        {tables.map((tbl) => (
          <Card key={tbl.id} chamfer accentTop="primary" className="p-4 space-y-3 overflow-x-auto">
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-base uppercase text-fc-primary-light">{tbl.title}</h3>
              <span className="text-[11px] text-fc-muted-fg">Tô xanh: Đi tiếp</span>
            </div>
            <table className="w-full text-xs">
              <thead>
                <tr className="text-fc-muted-fg border-b border-white/10 text-left">
                  <th className="py-2 pr-2">#</th>
                  <th className="py-2 pr-2">Đội</th>
                  <th className="py-2 px-1.5 text-center">Tr</th>
                  <th className="py-2 px-1.5 text-center">T</th>
                  <th className="py-2 px-1.5 text-center">H</th>
                  <th className="py-2 px-1.5 text-center">B</th>
                  <th className="py-2 px-1.5 text-center">BT</th>
                  <th className="py-2 px-1.5 text-center">BB</th>
                  <th className="py-2 px-1.5 text-center">HS</th>
                  <th className="py-2 px-1.5 text-center text-white">Điểm</th>
                  <th className="py-2 pl-2 text-right">Phong độ</th>
                </tr>
              </thead>
              <tbody>
                {tbl.rows.map((r) => {
                  const qualifies = r.rank <= advCount;
                  return (
                    <tr
                      key={r.teamId}
                      className={`border-b border-white/5 ${
                        qualifies ? 'bg-emerald-500/[0.06]' : ''
                      }`}
                    >
                      <td className="py-2 pr-2 font-heading font-bold tabular-nums">
                        <span className={qualifies ? 'text-emerald-400' : 'text-fc-muted-fg'}>
                          {r.rank}
                        </span>
                      </td>
                      <td className="py-2 pr-2">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2 h-4 rounded-sm shrink-0"
                            style={{ backgroundColor: r.team.color }}
                          />
                          <span className="font-medium text-white">{r.team.name}</span>
                          {r.tiebreakReason && (
                            <span title={r.tiebreakReason} className="text-fc-primary-light cursor-help">
                              <Info className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2 px-1.5 text-center tabular-nums">{r.played}</td>
                      <td className="py-2 px-1.5 text-center tabular-nums">{r.won}</td>
                      <td className="py-2 px-1.5 text-center tabular-nums">{r.drawn}</td>
                      <td className="py-2 px-1.5 text-center tabular-nums">{r.lost}</td>
                      <td className="py-2 px-1.5 text-center tabular-nums">{r.goalsFor}</td>
                      <td className="py-2 px-1.5 text-center tabular-nums">{r.goalsAgainst}</td>
                      <td className="py-2 px-1.5 text-center tabular-nums">
                        {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                      </td>
                      <td className="py-2 px-1.5 text-center font-heading font-bold text-white tabular-nums">
                        {r.points}
                      </td>
                      <td className="py-2 pl-2">
                        <div className="flex items-center justify-end gap-1">
                          {r.form.map((f, idx) => (
                            <span
                              key={idx}
                              className={`w-4 h-4 rounded-sm text-[9px] font-bold flex items-center justify-center ${
                                f === 'W'
                                  ? 'bg-emerald-500/25 text-emerald-300'
                                  : f === 'D'
                                  ? 'bg-amber-500/25 text-amber-300'
                                  : 'bg-red-500/25 text-red-300'
                              }`}
                            >
                              {f === 'W' ? 'T' : f === 'D' ? 'H' : 'B'}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </Card>
        ))}
      </div>

      {extraRows.length > 0 && bestExtra && (
        <Card className="p-4 space-y-2">
          <h3 className="font-heading text-sm uppercase text-fc-primary-light">
            Xếp hạng các đội hạng {bestExtra.rank} giữa các bảng (lấy {bestExtra.count} đội)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            {extraRows.map((r, i) => (
              <div
                key={r.teamId}
                className={`p-2.5 rounded border flex items-center justify-between ${
                  i < bestExtra.count
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                    : 'bg-fc-muted/40 border-white/10 text-fc-muted-fg'
                }`}
              >
                <span>
                  #{i + 1} · {r.team.name} (Bảng {r.groupId})
                </span>
                <span className="font-heading font-bold tabular-nums">
                  {r.points}đ · HS {r.goalDiff >= 0 ? `+${r.goalDiff}` : r.goalDiff}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
