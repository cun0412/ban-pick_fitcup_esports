import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Dices, Lock, Maximize2, RefreshCw, Sparkles, Unlock, X } from 'lucide-react';
import { Badge, Button, Card, Input } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import { newSeed, suggestGroupCount } from '../../lib/football';
import type { DrawMode } from '../../lib/football/types';

export default function DrawTab({ onSwitchTab }: { onSwitchTab: (tab: string) => void }) {
  const { tournament, runDrawForStage, toggleLockDraw } = useFootballLeagueStore();

  const groupStage = tournament?.stages.find((s) => s.type === 'group') ?? tournament?.stages[0];
  const approvedTeams = useMemo(
    () => tournament?.teams.filter((t) => t.status === 'approved') ?? [],
    [tournament]
  );

  const suggestion = useMemo(
    () => suggestGroupCount(approvedTeams.length),
    [approvedTeams.length]
  );

  const [groupCount, setGroupCount] = useState<number>(
    groupStage?.groupConfig?.groupCount ?? suggestion.groupCount
  );
  const [drawMode, setDrawMode] = useState<DrawMode>('pots');
  const [seedInput, setSeedInput] = useState<string>(() => String(newSeed()));
  const [ceremonyOpen, setCeremonyOpen] = useState(false);
  const [revealedCount, setRevealedCount] = useState(0);

  if (!tournament || !groupStage) return null;

  const teamById = new Map(tournament.teams.map((t) => [t.id, t]));
  const latestDraw = tournament.draws.find((d) => d.stageId === groupStage.id) ?? null;

  const handleDraw = () => {
    const parsedSeed = Number(seedInput) || newSeed();
    setSeedInput(String(parsedSeed));
    runDrawForStage(groupStage.id, groupCount, drawMode, parsedSeed);
    setRevealedCount(0);
  };

  const openCeremony = () => {
    setRevealedCount(0);
    setCeremonyOpen(true);
  };

  const totalSteps = latestDraw?.steps.length ?? 0;

  return (
    <div className="space-y-5">
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-base uppercase tracking-wider text-white">
              Bốc thăm chia bảng ({approvedTeams.length} đội hợp lệ)
            </h2>
            <p className="text-xs text-fc-muted-fg mt-0.5">
              Gợi ý tự động: <strong>{suggestion.groupCount} bảng</strong> ({suggestion.sizes.join(' - ')} đội)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant={groupStage.drawLocked ? 'success' : 'warning'}>
              {groupStage.drawLocked ? 'Đã khóa kết quả' : 'Đang mở chỉnh sửa'}
            </Badge>
            <Button
              size="sm"
              variant={groupStage.drawLocked ? 'secondary' : 'primary'}
              onClick={() => toggleLockDraw(groupStage.id, !groupStage.drawLocked)}
              icon={groupStage.drawLocked ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
            >
              {groupStage.drawLocked ? 'Mở khóa bốc thăm' : 'Khóa kết quả bốc thăm'}
            </Button>
          </div>
        </div>

        {suggestion.warning && (
          <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300">
            {suggestion.warning}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-2">
            <Input
              label="Số bảng"
              type="number"
              min={1}
              max={8}
              disabled={groupStage.drawLocked}
              value={groupCount}
              onChange={(e) => setGroupCount(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
          <div className="lg:col-span-4 flex flex-col gap-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-fc-muted-fg">
              Chế độ bốc thăm
            </label>
            <select
              disabled={groupStage.drawLocked}
              value={drawMode}
              onChange={(e) => setDrawMode(e.target.value as DrawMode)}
              className="w-full h-10 px-3 bg-fc-muted border border-white/15 rounded text-sm text-white"
            >
              <option value="pots">Theo Pot + Tránh cùng đơn vị</option>
              <option value="random">Ngẫu nhiên + Tránh cùng đơn vị</option>
            </select>
          </div>
          <div className="lg:col-span-3 flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <Input
                label="Seed kiểm chứng"
                disabled={groupStage.drawLocked}
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
              />
            </div>
            <Button
              size="md"
              variant="secondary"
              disabled={groupStage.drawLocked}
              onClick={() => setSeedInput(String(newSeed()))}
              title="Sinh seed mới"
              className="px-3"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
          <div className="lg:col-span-3 flex flex-wrap gap-2">
            <Button
              size="md"
              variant="primary"
              className="flex-1"
              disabled={groupStage.drawLocked || approvedTeams.length < 2}
              onClick={handleDraw}
              icon={<Dices className="w-4 h-4" />}
            >
              Bốc thăm
            </Button>
            {latestDraw && (
              <Button
                size="md"
                variant="blue"
                onClick={openCeremony}
                icon={<Maximize2 className="w-4 h-4" />}
                title="Màn hình Lễ bốc thăm"
              >
                Lễ bốc thăm
              </Button>
            )}
          </div>
        </div>

        {latestDraw && latestDraw.warnings.length > 0 && (
          <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 space-y-1">
            {latestDraw.warnings.map((w, i) => (
              <div key={i}>• {w}</div>
            ))}
          </div>
        )}
      </Card>

      {/* Kết quả chia bảng */}
      {groupStage.groups.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {groupStage.groups.map((grp) => (
            <Card key={grp.id} chamfer accentTop="primary" className="p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <h3 className="font-heading text-lg text-fc-primary-light uppercase">{grp.name}</h3>
                <span className="text-xs text-fc-muted-fg">{grp.teamIds.length} đội</span>
              </div>
              <div className="space-y-2">
                {grp.teamIds.map((tid, idx) => {
                  const tm = teamById.get(tid);
                  if (!tm) return null;
                  return (
                    <div
                      key={tid}
                      className="flex items-center justify-between px-3 py-2 rounded bg-fc-muted/60 border border-white/10"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-xs font-heading text-fc-muted-fg w-4">{idx + 1}</span>
                        <span
                          className="w-2.5 h-5 rounded-sm shrink-0"
                          style={{ backgroundColor: tm.color }}
                        />
                        <span className="text-sm font-medium text-white truncate">{tm.name}</span>
                      </div>
                      <span className="text-[11px] text-fc-muted-fg shrink-0">
                        {tm.pot ? `Pot ${tm.pot}` : tm.shortName}
                      </span>
                    </div>
                  );
                })}
              </div>
            </Card>
          ))}
        </div>
      )}

      {groupStage.groups.length > 0 && (
        <div className="flex justify-end">
          <Button onClick={() => onSwitchTab('schedule')}>
            Tiếp tục sang tab Lịch đấu →
          </Button>
        </div>
      )}

      {/* Lịch sử các lần bốc */}
      {tournament.draws.length > 0 && (
        <Card className="p-4 space-y-2">
          <h3 className="font-heading text-xs uppercase tracking-wider text-fc-muted-fg">
            Lịch sử bốc thăm ({tournament.draws.length})
          </h3>
          <div className="space-y-1.5 text-xs">
            {tournament.draws.slice(0, 6).map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded bg-fc-muted/40 border border-white/5"
              >
                <span className="text-white font-mono">Seed: {d.seed}</span>
                <span className="text-fc-muted-fg">
                  Chế độ: {d.mode === 'pots' ? 'Theo Pot' : 'Ngẫu nhiên'} ·{' '}
                  {new Date(d.createdAt).toLocaleString('vi-VN')}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Màn hình Lễ bốc thăm toàn màn hình */}
      {ceremonyOpen && latestDraw && (
        <div className="fixed inset-0 z-50 bg-fc-bg flex flex-col p-6 md:p-10 overflow-y-auto">
          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="text-xs uppercase tracking-widest text-fc-primary font-heading">
                {tournament.name} · Mùa {tournament.season}
              </div>
              <h2 className="font-heading text-2xl md:text-3xl text-white uppercase">
                Lễ bốc thăm chia bảng (Seed #{latestDraw.seed})
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                disabled={revealedCount >= totalSteps}
                onClick={() => setRevealedCount((c) => Math.min(totalSteps, c + 1))}
                icon={<Sparkles className="w-4 h-4" />}
              >
                {revealedCount >= totalSteps
                  ? 'Đã bốc xong'
                  : `Bốc đội kế tiếp (${revealedCount}/${totalSteps})`}
              </Button>
              <Button
                variant="secondary"
                onClick={() => setRevealedCount(totalSteps)}
                disabled={revealedCount >= totalSteps}
              >
                Hiện tất cả
              </Button>
              <Button variant="ghost" onClick={() => setCeremonyOpen(false)}>
                <X className="w-5 h-5" />
              </Button>
            </div>
          </div>

          <div className="flex-1 grid grid-cols-1 md:grid-cols-3 gap-6 my-6 items-start">
            {groupStage.groups.map((grp) => {
              const revealedForGroup = latestDraw.steps
                .slice(0, revealedCount)
                .filter((st) => st.groupId === grp.id);
              return (
                <Card key={grp.id} chamfer hatch accentTop="primary" className="p-5 space-y-3">
                  <div className="font-heading text-xl text-fc-primary-light uppercase border-b border-white/10 pb-2">
                    {grp.name}
                  </div>
                  <div className="space-y-2.5">
                    {grp.teamIds.map((_, slotIdx) => {
                      const st = revealedForGroup[slotIdx];
                      const tm = st ? teamById.get(st.teamId) : null;
                      return (
                        <div
                          key={slotIdx}
                          className="h-12 px-3 rounded bg-black/40 border border-white/10 flex items-center gap-3"
                        >
                          <span className="font-heading text-xs text-fc-muted-fg w-4">
                            {slotIdx + 1}
                          </span>
                          {tm ? (
                            <motion.div
                              initial={{ opacity: 0, x: -12 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ duration: 0.3 }}
                              className="flex items-center gap-2.5 min-w-0"
                            >
                              <span
                                className="w-2.5 h-6 rounded-sm shrink-0"
                                style={{ backgroundColor: tm.color }}
                              />
                              <span className="font-heading text-base text-white uppercase truncate">
                                {tm.name}
                              </span>
                            </motion.div>
                          ) : (
                            <span className="text-xs text-white/25 uppercase tracking-widest">
                              Chờ bốc thăm
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
