import { useMemo } from 'react';
import { AlertTriangle, Award, Shield, Star, Swords } from 'lucide-react';
import { Badge, Card } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import { calculatePlayerSuspensions, calculateTournamentStats } from '../../lib/football';

export default function StatsTab() {
  const { tournament } = useFootballLeagueStore();

  const stageTypesById = useMemo(() => {
    const map = new Map<string, string>();
    tournament?.stages.forEach((s) => map.set(s.id, s.type));
    return map;
  }, [tournament]);

  const stats = useMemo(() => {
    if (!tournament) return null;
    return calculateTournamentStats({
      teams: tournament.teams,
      players: tournament.players,
      matches: tournament.matches,
      rules: tournament.rules,
    });
  }, [tournament]);

  const suspensions = useMemo(() => {
    if (!tournament) return [];
    const map = calculatePlayerSuspensions({
      players: tournament.players,
      matches: tournament.matches,
      stageTypesById,
      rules: tournament.rules,
    });
    const playerById = new Map(tournament.players.map((p) => [p.id, p]));
    const teamById = new Map(tournament.teams.map((t) => [t.id, t]));
    return Array.from(map.values())
      .filter((s) => s.yellowTotal > 0 || s.redTotal > 0 || s.isSuspended)
      .map((s) => ({
        ...s,
        player: playerById.get(s.playerId),
        team: teamById.get(s.teamId),
      }))
      .sort((a, b) => Number(b.isSuspended) - Number(a.isSuspended) || b.redTotal - a.redTotal || b.yellowTotal - a.yellowTotal);
  }, [tournament, stageTypesById]);

  if (!tournament || !stats) return null;

  return (
    <div className="space-y-5">
      {/* Thẻ phạt & Treo giò */}
      <Card chamfer accentTop="red" className="p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-heading text-base uppercase text-fc-red flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" /> Thẻ phạt &amp; Danh sách treo giò
          </h2>
          <span className="text-xs text-fc-muted-fg">
            Luật: {tournament.rules.suspension.yellowThreshold} thẻ vàng → treo{' '}
            {tournament.rules.suspension.yellowBanMatches} trận · Thẻ đỏ → treo{' '}
            {tournament.rules.suspension.redBanMatches} trận
          </span>
        </div>

        {suspensions.length === 0 ? (
          <div className="text-xs text-fc-muted-fg">Chưa có cầu thủ nào nhận thẻ phạt.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-fc-muted-fg border-b border-white/10">
                  <th className="py-2 pr-2">Cầu thủ</th>
                  <th className="py-2 pr-2">Đội</th>
                  <th className="py-2 px-2 text-center">Vàng</th>
                  <th className="py-2 px-2 text-center">Đỏ</th>
                  <th className="py-2 pl-2 text-right">Trạng thái</th>
                </tr>
              </thead>
              <tbody>
                {suspensions.map((s) => (
                  <tr key={s.playerId} className="border-b border-white/5">
                    <td className="py-2 pr-2 font-medium text-white">
                      #{s.player?.shirtNumber} {s.player?.fullName}
                    </td>
                    <td className="py-2 pr-2 text-fc-muted-fg">{s.team?.name}</td>
                    <td className="py-2 px-2 text-center text-amber-300 font-bold tabular-nums">
                      {s.yellowTotal}
                    </td>
                    <td className="py-2 px-2 text-center text-red-400 font-bold tabular-nums">
                      {s.redTotal}
                    </td>
                    <td className="py-2 pl-2 text-right">
                      {s.isSuspended ? (
                        <Badge variant="red">
                          Treo giò {s.suspendedMatchesLeft} trận ({s.reason})
                        </Badge>
                      ) : (
                        <Badge variant="neutral">Được thi đấu</Badge>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card chamfer accentTop="primary" className="p-4 space-y-3">
          <h3 className="font-heading text-sm uppercase text-fc-primary-light flex items-center gap-2">
            <Award className="w-4 h-4" /> Vua phá lưới
          </h3>
          {stats.topScorers.length === 0 ? (
            <div className="text-xs text-fc-muted-fg">Chưa có bàn thắng nào.</div>
          ) : (
            stats.topScorers.slice(0, 10).map((s, idx) => (
              <div key={s.playerId} className="flex items-center justify-between text-xs py-1.5 border-b border-white/5">
                <span>
                  <strong className="text-fc-muted-fg mr-2">{idx + 1}.</strong>
                  #{s.player.shirtNumber} {s.player.fullName} ({s.team?.shortName})
                </span>
                <span className="font-heading font-bold text-white tabular-nums">
                  {s.goals} bàn {s.penaltyGoals > 0 ? `(${s.penaltyGoals}P)` : ''}
                </span>
              </div>
            ))
          )}
        </Card>

        <Card chamfer accentTop="blue" className="p-4 space-y-3">
          <h3 className="font-heading text-sm uppercase text-fc-blue flex items-center gap-2">
            <Star className="w-4 h-4" /> Cầu thủ xuất sắc nhất (MVP)
          </h3>
          {stats.mvpCounts.length === 0 ? (
            <div className="text-xs text-fc-muted-fg">Chưa có trận nào chọn MVP.</div>
          ) : (
            stats.mvpCounts.slice(0, 10).map((m, idx) => (
              <div key={m.playerId} className="flex items-center justify-between text-xs py-1.5 border-b border-white/5">
                <span>
                  <strong className="text-fc-muted-fg mr-2">{idx + 1}.</strong>
                  #{m.player.shirtNumber} {m.player.fullName} ({m.team?.shortName})
                </span>
                <span className="font-heading font-bold text-white tabular-nums">{m.count} lần</span>
              </div>
            ))
          )}
        </Card>

        <Card className="p-4 space-y-2.5">
          <h3 className="font-heading text-sm uppercase text-white flex items-center gap-2">
            <Swords className="w-4 h-4 text-fc-primary" /> Hàng công mạnh nhất
          </h3>
          {stats.bestAttack.slice(0, 5).map((r, i) => (
            <div key={r.teamId} className="flex items-center justify-between text-xs py-1 border-b border-white/5">
              <span>{i + 1}. {r.team.name}</span>
              <span className="font-heading font-bold text-white tabular-nums">{r.goalsFor} bàn</span>
            </div>
          ))}
        </Card>

        <Card className="p-4 space-y-2.5">
          <h3 className="font-heading text-sm uppercase text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-400" /> Hàng thủ &amp; Fair Play
          </h3>
          {stats.bestDefense.slice(0, 5).map((r, i) => (
            <div key={r.teamId} className="flex items-center justify-between text-xs py-1 border-b border-white/5">
              <span>{i + 1}. {r.team.name}</span>
              <span className="text-fc-muted-fg tabular-nums">
                Thủng {r.goalsAgainst} bàn · {r.yellowCards}V/{r.redCards}Đ
              </span>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}
