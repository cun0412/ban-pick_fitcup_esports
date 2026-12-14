import { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Settings2, Trash2, Upload } from 'lucide-react';
import { Badge, Button, Card, Input } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import { uploadAssetFile } from '../../lib/api';
import { makeId, parseGroupsText } from '../../lib/football';
import { buildShortName } from '../../lib/teamUtils';
import type { StageType, Team, TiebreakCriterion, TournamentStatus, Venue } from '../../lib/football/types';

const CRITERION_NAME: Record<TiebreakCriterion, string> = {
  h2h: 'Đối đầu trực tiếp (H2H)',
  goalDiff: 'Hiệu số bàn thắng (HS)',
  goalsFor: 'Số bàn thắng (BT)',
  fairPlay: 'Fair Play (ít thẻ phạt hơn)',
  drawLot: 'Hạt giống / Bốc thăm',
};

export default function SetupTab({ onSwitchTab }: { onSwitchTab: (tab: string) => void }) {
  const {
    tournament,
    updateTournamentMeta,
    updateRules,
    updateStage,
    upsertTeam,
    applyManualGroups,
    rebuildStageMatches,
  } = useFootballLeagueStore();

  const [entryMode, setEntryMode] = useState<'auto' | 'manual' | 'single'>('auto');
  const [manualText, setManualText] = useState(
    'Bảng A: FIT K65 United, Cyber K66 FC, AI Warriors, SE Eagles\nBảng B: Data Phoenix, Cloud Strikers, Net Titans, DevOps Rangers'
  );
  const [manualNotice, setManualNotice] = useState<string | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  if (!tournament) return null;

  const firstStage = tournament.stages[0];
  const koStage = tournament.stages.find((s) => s.type === 'knockout');

  const handleUploadLogo = async (file: File | undefined) => {
    if (!file) return;
    setUploadingLogo(true);
    const res = await uploadAssetFile(file);
    setUploadingLogo(false);
    if (res.ok && res.url) {
      updateTournamentMeta({ logo: res.url });
    }
  };

  const handleApplyManualGroups = () => {
    if (!firstStage) return;
    const parsed = parseGroupsText(manualText);
    if (parsed.length === 0) {
      setManualNotice('Không đọc được bảng nào. Dùng định dạng "Bảng A: Đội 1, Đội 2..."');
      return;
    }

    const existingByName = new Map(
      tournament.teams.map((t) => [t.name.trim().toLowerCase(), t])
    );

    const groupsToApply: Array<{ groupId: string; teamIds: string[] }> = [];
    let createdCount = 0;

    for (const g of parsed) {
      const teamIds: string[] = [];
      for (const rawName of g.teamNames) {
        const key = rawName.trim().toLowerCase();
        let found = existingByName.get(key);
        if (!found) {
          const newTeam: Team = {
            id: makeId('tm_'),
            name: rawName.trim(),
            shortName: buildShortName(rawName),
            logo: '',
            color: '#2B82FF',
            status: 'approved',
            groupId: g.groupId,
          };
          upsertTeam(newTeam);
          existingByName.set(key, newTeam);
          found = newTeam;
          createdCount += 1;
        }
        teamIds.push(found.id);
      }
      groupsToApply.push({ groupId: g.groupId, teamIds });
    }

    updateStage(firstStage.id, {
      type: 'group',
      groupConfig: {
        ...(firstStage.groupConfig ?? {
          groupCount: groupsToApply.length,
          legs: 1,
          advancePerGroup: 2,
          bestExtra: null,
        }),
        groupCount: groupsToApply.length,
      },
    });
    applyManualGroups(firstStage.id, groupsToApply);
    setManualNotice(
      `Đã áp dụng ${groupsToApply.length} bảng${createdCount > 0 ? ` (tạo mới ${createdCount} đội)` : ''}.`
    );
  };

  const moveTiebreaker = (idx: number, dir: -1 | 1) => {
    const arr = [...tournament.rules.tiebreakers];
    const target = idx + dir;
    if (target < 0 || target >= arr.length) return;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    updateRules({ tiebreakers: arr });
  };

  const addVenue = () => {
    const next: Venue = {
      id: makeId('ven_'),
      name: `Sân ${tournament.venues.length + 1}`,
      note: 'Sân 7 người',
      availability: [{ from: tournament.startDate, to: tournament.endDate }],
      dailyWindows: [{ start: '14:00', end: '21:00' }],
    };
    updateTournamentMeta({ venues: [...tournament.venues, next] });
  };

  const updateVenue = (id: string, patch: Partial<Venue>) => {
    updateTournamentMeta({
      venues: tournament.venues.map((v) => (v.id === id ? { ...v, ...patch } : v)),
    });
  };

  const removeVenue = (id: string) => {
    updateTournamentMeta({ venues: tournament.venues.filter((v) => v.id !== id) });
  };

  const switchSingleStageFormat = (type: StageType, legs: 1 | 2 = 1) => {
    if (!firstStage) return;
    if (type === 'league') {
      updateStage(firstStage.id, {
        type: 'league',
        name: legs === 2 ? 'Vòng tròn 2 lượt' : 'Vòng tròn 1 lượt',
        leagueConfig: { legs },
      });
      rebuildStageMatches(firstStage.id);
    } else if (type === 'knockout') {
      updateStage(firstStage.id, {
        type: 'knockout',
        name: 'Loại trực tiếp',
        knockoutConfig: { thirdPlace: true, avoidSameGroup: false },
      });
    } else {
      updateStage(firstStage.id, {
        type: 'group',
        name: 'Vòng bảng',
        groupConfig: firstStage.groupConfig ?? {
          groupCount: 3,
          legs: 1,
          advancePerGroup: 2,
          bestExtra: { rank: 3, count: 2 },
        },
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Thông tin cơ bản */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="font-heading text-base uppercase tracking-wider text-fc-primary flex items-center gap-2">
            <Settings2 className="w-4 h-4" /> Thông tin giải đấu
          </h2>
          <Badge variant="neutral">ID: {tournament.id}</Badge>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Input
            label="Tên giải đấu"
            value={tournament.name}
            onChange={(e) => updateTournamentMeta({ name: e.target.value })}
          />
          <Input
            label="Mùa giải"
            value={tournament.season}
            onChange={(e) => updateTournamentMeta({ season: e.target.value })}
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-medium uppercase tracking-wider text-fc-muted-fg">
              Trạng thái giải
            </label>
            <select
              value={tournament.status}
              onChange={(e) => updateTournamentMeta({ status: e.target.value as TournamentStatus })}
              className="w-full h-10 px-3 bg-fc-muted border border-white/15 rounded text-sm text-fc-fg focus:outline-none focus:border-fc-primary"
            >
              <option value="draft">Nháp</option>
              <option value="ongoing">Đang diễn ra</option>
              <option value="finished">Kết thúc</option>
            </select>
          </div>
          <Input
            label="Ngày bắt đầu toàn giải"
            type="date"
            value={tournament.startDate}
            onChange={(e) => updateTournamentMeta({ startDate: e.target.value })}
          />
          <Input
            label="Ngày kết thúc toàn giải"
            type="date"
            value={tournament.endDate}
            onChange={(e) => updateTournamentMeta({ endDate: e.target.value })}
          />
          <Input
            label="Link Livestream (tuỳ chọn)"
            placeholder="https://youtube.com/..."
            value={tournament.livestreamUrl || ''}
            onChange={(e) => updateTournamentMeta({ livestreamUrl: e.target.value })}
          />
        </div>

        <div className="flex items-center gap-4 pt-1">
          {tournament.logo && (
            <img
              src={tournament.logo}
              alt={tournament.name}
              className="w-12 h-12 rounded object-contain bg-black/40 border border-white/10 p-1"
            />
          )}
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded bg-fc-muted hover:bg-fc-elevated border border-white/15 text-xs font-medium cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-fc-primary" />
            {uploadingLogo ? 'Đang tải logo...' : 'Tải logo giải đấu'}
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleUploadLogo(e.target.files?.[0])}
            />
          </label>
        </div>
      </Card>

      {/* 2. Ba lối vào thể thức */}
      <Card className="p-5 space-y-4">
        <h2 className="font-heading text-base uppercase tracking-wider text-white">
          Chọn thể thức & Lối vào giải đấu
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              id: 'auto' as const,
              title: 'A) Nhập đội, hệ thống tự chia bảng',
              desc: 'Nhập danh sách đội rồi bốc thăm tự động (ngẫu nhiên hoặc theo pot).',
            },
            {
              id: 'manual' as const,
              title: 'B) Đã có bảng sẵn, chỉ chia lịch',
              desc: 'Dán văn bản "Bảng A: Đội 1, Đội 2..." hoặc từ Excel.',
            },
            {
              id: 'single' as const,
              title: 'C) Loại trực tiếp / Vòng tròn ngay',
              desc: 'Không chia bảng, đá vòng tròn toàn giải hoặc loại trực tiếp ngay.',
            },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setEntryMode(opt.id)}
              className={`text-left p-3.5 rounded border transition cursor-pointer ${
                entryMode === opt.id
                  ? 'bg-fc-primary/15 border-fc-primary text-white'
                  : 'bg-fc-muted/60 border-white/10 text-fc-muted-fg hover:text-white'
              }`}
            >
              <div className="font-heading text-sm font-bold">{opt.title}</div>
              <div className="text-xs mt-1 opacity-85">{opt.desc}</div>
            </button>
          ))}
        </div>

        {entryMode === 'auto' && firstStage && (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2 border-t border-white/10">
            <Input
              label="Số bảng"
              type="number"
              min={1}
              max={8}
              value={firstStage.groupConfig?.groupCount ?? 3}
              onChange={(e) =>
                updateStage(firstStage.id, {
                  type: 'group',
                  groupConfig: {
                    ...(firstStage.groupConfig ?? {
                      groupCount: 3,
                      legs: 1,
                      advancePerGroup: 2,
                      bestExtra: null,
                    }),
                    groupCount: Math.max(1, Number(e.target.value) || 1),
                  },
                })
              }
            />
            <div className="space-y-1.5">
              <label className="block text-xs font-medium uppercase tracking-wider text-fc-muted-fg">
                Số lượt vòng bảng
              </label>
              <select
                value={firstStage.groupConfig?.legs ?? 1}
                onChange={(e) =>
                  updateStage(firstStage.id, {
                    groupConfig: {
                      ...(firstStage.groupConfig ?? {
                        groupCount: 3,
                        legs: 1,
                        advancePerGroup: 2,
                        bestExtra: null,
                      }),
                      legs: Number(e.target.value) === 2 ? 2 : 1,
                    },
                  })
                }
                className="w-full h-10 px-3 bg-fc-muted border border-white/15 rounded text-sm text-fc-fg"
              >
                <option value={1}>1 lượt</option>
                <option value={2}>2 lượt (lượt đi/về)</option>
              </select>
            </div>
            <Input
              label="Đội đi tiếp / bảng"
              type="number"
              min={1}
              max={4}
              value={firstStage.groupConfig?.advancePerGroup ?? 2}
              onChange={(e) =>
                updateStage(firstStage.id, {
                  groupConfig: {
                    ...(firstStage.groupConfig ?? {
                      groupCount: 3,
                      legs: 1,
                      advancePerGroup: 2,
                      bestExtra: null,
                    }),
                    advancePerGroup: Math.max(1, Number(e.target.value) || 1),
                  },
                })
              }
            />
            <Input
              label="Vé vớt hạng 3 xuất sắc"
              type="number"
              min={0}
              max={4}
              value={firstStage.groupConfig?.bestExtra?.count ?? 0}
              onChange={(e) => {
                const count = Math.max(0, Number(e.target.value) || 0);
                updateStage(firstStage.id, {
                  groupConfig: {
                    ...(firstStage.groupConfig ?? {
                      groupCount: 3,
                      legs: 1,
                      advancePerGroup: 2,
                      bestExtra: null,
                    }),
                    bestExtra: count > 0 ? { rank: 3, count } : null,
                  },
                });
              }}
            />
            <div className="md:col-span-4 flex flex-wrap items-center gap-4 pt-1">
              <Input
                label="Vòng bảng từ ngày"
                type="date"
                value={firstStage.dateRange?.from ?? '2026-11-29'}
                onChange={(e) =>
                  updateStage(firstStage.id, {
                    dateRange: { from: e.target.value, to: firstStage.dateRange?.to ?? '2026-12-15' },
                  })
                }
              />
              <Input
                label="Đến ngày"
                type="date"
                value={firstStage.dateRange?.to ?? '2026-12-15'}
                onChange={(e) =>
                  updateStage(firstStage.id, {
                    dateRange: { from: firstStage.dateRange?.from ?? '2026-11-29', to: e.target.value },
                  })
                }
              />
              {koStage && (
                <label className="inline-flex items-center gap-2 text-xs text-fc-fg mt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={koStage.knockoutConfig?.thirdPlace ?? true}
                    onChange={(e) =>
                      updateStage(koStage.id, {
                        knockoutConfig: {
                          avoidSameGroup: koStage.knockoutConfig?.avoidSameGroup ?? true,
                          thirdPlace: e.target.checked,
                        },
                      })
                    }
                  />
                  Có trận tranh hạng ba
                </label>
              )}
              <div className="mt-5 ml-auto">
                <Button size="sm" onClick={() => onSwitchTab('draw')}>
                  Sang tab Chia bảng / Bốc thăm →
                </Button>
              </div>
            </div>
          </div>
        )}

        {entryMode === 'manual' && (
          <div className="space-y-3 pt-2 border-t border-white/10">
            <label className="block text-xs text-fc-muted-fg">
              Dán danh sách bảng (mỗi dòng 1 bảng: <code className="text-fc-primary-light">Bảng A: Đội 1, Đội 2...</code> hoặc dán từ Excel)
            </label>
            <textarea
              rows={4}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              className="w-full p-3 bg-fc-muted border border-white/15 rounded text-xs text-fc-fg font-mono focus:outline-none focus:border-fc-primary"
            />
            <div className="flex items-center gap-3">
              <Button size="sm" onClick={handleApplyManualGroups}>
                Áp dụng bảng & tạo cặp đấu
              </Button>
              {manualNotice && <span className="text-xs text-fc-success">{manualNotice}</span>}
            </div>
          </div>
        )}

        {entryMode === 'single' && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
            <Button size="sm" variant="secondary" onClick={() => switchSingleStageFormat('league', 1)}>
              Đá vòng tròn 1 lượt
            </Button>
            <Button size="sm" variant="secondary" onClick={() => switchSingleStageFormat('league', 2)}>
              Đá vòng tròn 2 lượt
            </Button>
            <Button size="sm" variant="secondary" onClick={() => switchSingleStageFormat('knockout')}>
              Đá loại trực tiếp ngay
            </Button>
          </div>
        )}
      </Card>

      {/* 3. Luật thi đấu & Thứ tự phân hạng */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-5 space-y-4">
          <h2 className="font-heading text-base uppercase tracking-wider text-white">
            Luật tính điểm, cầu thủ & thẻ phạt
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <Input
              label="Điểm thắng"
              type="number"
              value={tournament.rules.pointsWin}
              onChange={(e) => updateRules({ pointsWin: Number(e.target.value) || 0 })}
            />
            <Input
              label="Điểm hoà"
              type="number"
              value={tournament.rules.pointsDraw}
              onChange={(e) => updateRules({ pointsDraw: Number(e.target.value) || 0 })}
            />
            <Input
              label="Điểm thua"
              type="number"
              value={tournament.rules.pointsLoss}
              onChange={(e) => updateRules({ pointsLoss: Number(e.target.value) || 0 })}
            />
            <Input
              label="Xử thua (thắng)"
              type="number"
              value={tournament.rules.forfeitScore.winner}
              onChange={(e) =>
                updateRules({
                  forfeitScore: {
                    ...tournament.rules.forfeitScore,
                    winner: Number(e.target.value) || 0,
                  },
                })
              }
            />
            <Input
              label="Cầu thủ tối thiểu"
              type="number"
              value={tournament.rules.minPlayers}
              onChange={(e) => updateRules({ minPlayers: Number(e.target.value) || 1 })}
            />
            <Input
              label="Cầu thủ tối đa"
              type="number"
              value={tournament.rules.maxPlayers}
              onChange={(e) => updateRules({ maxPlayers: Number(e.target.value) || 1 })}
            />
            <Input
              label="Vàng → treo giò"
              type="number"
              value={tournament.rules.suspension.yellowThreshold}
              onChange={(e) =>
                updateRules({
                  suspension: {
                    ...tournament.rules.suspension,
                    yellowThreshold: Number(e.target.value) || 2,
                  },
                })
              }
            />
            <Input
              label="Thẻ đỏ treo (trận)"
              type="number"
              value={tournament.rules.suspension.redBanMatches}
              onChange={(e) =>
                updateRules({
                  suspension: {
                    ...tournament.rules.suspension,
                    redBanMatches: Number(e.target.value) || 1,
                  },
                })
              }
            />
            <Input
              label="Thời lượng trận (phút)"
              type="number"
              value={tournament.rules.matchDurationMin}
              onChange={(e) => updateRules({ matchDurationMin: Number(e.target.value) || 50 })}
            />
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-fc-fg cursor-pointer">
            <input
              type="checkbox"
              checked={tournament.rules.suspension.resetYellowsAfterGroup}
              onChange={(e) =>
                updateRules({
                  suspension: {
                    ...tournament.rules.suspension,
                    resetYellowsAfterGroup: e.target.checked,
                  },
                })
              }
            />
            Xoá thẻ vàng tích luỹ sau khi kết thúc vòng bảng
          </label>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="font-heading text-base uppercase tracking-wider text-white">
            Thứ tự tiêu chí phân hạng (sau Điểm)
          </h2>
          <div className="space-y-2">
            {tournament.rules.tiebreakers.map((crit, idx) => (
              <div
                key={crit}
                className="flex items-center justify-between px-3 py-2 rounded bg-fc-muted border border-white/10 text-xs"
              >
                <span>
                  <strong className="text-fc-primary mr-2">{idx + 1}.</strong>
                  {CRITERION_NAME[crit]}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveTiebreaker(idx, -1)}
                    className="p-1 rounded hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === tournament.rules.tiebreakers.length - 1}
                    onClick={() => moveTiebreaker(idx, 1)}
                    className="p-1 rounded hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 4. Danh sách sân thi đấu */}
      <Card className="p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading text-base uppercase tracking-wider text-white">
            Sân thi đấu & Khung giờ sử dụng ({tournament.venues.length})
          </h2>
          <Button size="sm" variant="secondary" onClick={addVenue} icon={<Plus className="w-3.5 h-3.5" />}>
            Thêm sân
          </Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {tournament.venues.map((v) => (
            <div key={v.id} className="p-3 rounded bg-fc-muted/70 border border-white/10 space-y-2">
              <div className="flex items-center gap-2">
                <input
                  value={v.name}
                  onChange={(e) => updateVenue(v.id, { name: e.target.value })}
                  className="flex-1 bg-fc-bg border border-white/15 rounded px-2.5 py-1.5 text-sm font-medium text-white"
                />
                <button
                  type="button"
                  onClick={() => removeVenue(v.id)}
                  className="p-1.5 text-red-400 hover:bg-red-500/15 rounded cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <input
                  type="date"
                  value={v.availability[0]?.from ?? tournament.startDate}
                  onChange={(e) =>
                    updateVenue(v.id, {
                      availability: [
                        { from: e.target.value, to: v.availability[0]?.to ?? tournament.endDate },
                      ],
                    })
                  }
                  className="bg-fc-bg border border-white/10 rounded px-2 py-1 text-fc-fg"
                />
                <input
                  type="date"
                  value={v.availability[0]?.to ?? tournament.endDate}
                  onChange={(e) =>
                    updateVenue(v.id, {
                      availability: [
                        { from: v.availability[0]?.from ?? tournament.startDate, to: e.target.value },
                      ],
                    })
                  }
                  className="bg-fc-bg border border-white/10 rounded px-2 py-1 text-fc-fg"
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
