import { useMemo, useState } from 'react';
import { AlertTriangle, FileSpreadsheet, Plus, Shield, Trash2, Upload, UserPlus } from 'lucide-react';
import { Badge, Button, Card, Input } from '../ui';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import { uploadAssetFile } from '../../lib/api';
import { makeId } from '../../lib/football';
import { parsePlayerBulkText } from '../../lib/football/exportImport';
import { buildShortName } from '../../lib/teamUtils';
import type { Player, PlayerPosition, Team, TeamStatus } from '../../lib/football/types';

export default function TeamsTab() {
  const { tournament, upsertTeam, deleteTeam, upsertPlayer, deletePlayer, clearTeamPlayers } =
    useFootballLeagueStore();

  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [teamBulkText, setTeamBulkText] = useState('');
  const [playerBulkText, setPlayerBulkText] = useState('');
  const [showTeamBulk, setShowTeamBulk] = useState(false);
  const [showPlayerBulk, setShowPlayerBulk] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamShort, setNewTeamShort] = useState('');
  const [newTeamColor, setNewTeamColor] = useState('#2B82FF');
  const [newPlayerName, setNewPlayerName] = useState('');
  const [newPlayerNum, setNewPlayerNum] = useState('10');
  const [newPlayerPos, setNewPlayerPos] = useState<PlayerPosition>('MF');
  const [newPlayerStudentId, setNewPlayerStudentId] = useState('');
  const [newPlayerClass, setNewPlayerClass] = useState('');

  const activeTeam = useMemo(() => {
    if (!tournament || tournament.teams.length === 0) return null;
    return tournament.teams.find((t) => t.id === selectedTeamId) ?? tournament.teams[0];
  }, [tournament, selectedTeamId]);

  const validations = useMemo(() => {
    if (!tournament) return new Map<string, string[]>();
    const map = new Map<string, string[]>();
    const nameCounts = new Map<string, number>();
    tournament.teams.forEach((t) => {
      const k = t.name.trim().toLowerCase();
      nameCounts.set(k, (nameCounts.get(k) ?? 0) + 1);
    });

    for (const t of tournament.teams) {
      const errs: string[] = [];
      if ((nameCounts.get(t.name.trim().toLowerCase()) ?? 0) > 1) {
        errs.push('Trùng tên đội');
      }
      const list = tournament.players.filter((p) => p.teamId === t.id);
      if (list.length < tournament.rules.minPlayers) {
        errs.push(`Thiếu cầu thủ (${list.length}/${tournament.rules.minPlayers})`);
      }
      if (list.length > tournament.rules.maxPlayers) {
        errs.push(`Vượt tối đa (${list.length}/${tournament.rules.maxPlayers})`);
      }
      const nums = new Set<number>();
      for (const p of list) {
        if (nums.has(p.shirtNumber)) {
          errs.push(`Trùng số áo #${p.shirtNumber}`);
          break;
        }
        nums.add(p.shirtNumber);
      }
      map.set(t.id, errs);
    }
    return map;
  }, [tournament]);

  if (!tournament) return null;

  const teamPlayers = activeTeam
    ? tournament.players.filter((p) => p.teamId === activeTeam.id)
    : [];

  const handleAddTeam = () => {
    if (!newTeamName.trim()) return;
    const created: Team = {
      id: makeId('tm_'),
      name: newTeamName.trim(),
      shortName: buildShortName(newTeamName, newTeamShort),
      logo: '',
      color: newTeamColor,
      seed: tournament.teams.length + 1,
      pot: 1,
      status: 'approved',
    };
    upsertTeam(created);
    setSelectedTeamId(created.id);
    setNewTeamName('');
    setNewTeamShort('');
  };

  const handleImportTeams = () => {
    const lines = teamBulkText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    for (const line of lines) {
      const cols = line.split(/\t|;|,/).map((c) => c.trim());
      if (!cols[0]) continue;
      upsertTeam({
        id: makeId('tm_'),
        name: cols[0],
        shortName: buildShortName(cols[0], cols[1]),
        logo: '',
        color: cols[2]?.startsWith('#') ? cols[2] : '#2B82FF',
        contactName: cols[3] || '',
        contactPhone: cols[4] || '',
        status: 'approved',
      });
    }
    setTeamBulkText('');
    setShowTeamBulk(false);
  };

  const handleAddPlayer = () => {
    if (!activeTeam || !newPlayerName.trim()) return;
    upsertPlayer({
      id: makeId('pl_'),
      teamId: activeTeam.id,
      fullName: newPlayerName.trim(),
      shirtNumber: Math.max(0, Number(newPlayerNum) || 0),
      position: newPlayerPos,
      photo: '',
      isCaptain: teamPlayers.length === 0,
      studentId: newPlayerStudentId.trim(),
      className: newPlayerClass.trim(),
    });
    setNewPlayerName('');
    setNewPlayerStudentId('');
    setNewPlayerClass('');
  };

  const handleImportPlayers = () => {
    if (!activeTeam) return;
    const parsed = parsePlayerBulkText(playerBulkText);
    for (const p of parsed) {
      upsertPlayer({
        id: makeId('pl_'),
        teamId: activeTeam.id,
        shirtNumber: p.shirtNumber,
        fullName: p.fullName,
        position: p.position,
        photo: '',
        isCaptain: p.isCaptain,
        studentId: p.studentId,
        className: p.className,
      });
    }
    setPlayerBulkText('');
    setShowPlayerBulk(false);
  };

  const handleUploadTeamLogo = async (team: Team, file: File | undefined) => {
    if (!file) return;
    const res = await uploadAssetFile(file);
    if (res.ok && res.url) upsertTeam({ ...team, logo: res.url });
  };

  const handleUploadPlayerPhoto = async (player: Player, file: File | undefined) => {
    if (!file) return;
    const res = await uploadAssetFile(file);
    if (res.ok && res.url) upsertPlayer({ ...player, photo: res.url });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Cột trái: Danh sách đội */}
      <div className="lg:col-span-5 space-y-4">
        <Card className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-heading text-base uppercase tracking-wider text-white">
              Danh sách đội ({tournament.teams.length})
            </h2>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setShowTeamBulk((v) => !v)}
              icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            >
              Dán Excel
            </Button>
          </div>

          {showTeamBulk && (
            <div className="p-3 rounded bg-fc-muted border border-white/10 space-y-2">
              <div className="text-[11px] text-fc-muted-fg">
                Cột: <code>Tên đội | Viết tắt | Màu | Đại diện | SĐT</code>
              </div>
              <textarea
                rows={4}
                value={teamBulkText}
                onChange={(e) => setTeamBulkText(e.target.value)}
                placeholder={'FIT K65 United\tF65\t#2B82FF\tNguyễn Văn A\t0901234567'}
                className="w-full p-2 bg-fc-bg border border-white/15 rounded text-xs font-mono text-white"
              />
              <Button size="sm" onClick={handleImportTeams}>
                Nhập danh sách đội
              </Button>
            </div>
          )}

          <div className="grid grid-cols-12 gap-2">
            <input
              placeholder="Tên đội mới"
              value={newTeamName}
              onChange={(e) => setNewTeamName(e.target.value)}
              className="col-span-6 h-9 px-2.5 bg-fc-muted border border-white/15 rounded text-xs text-white"
            />
            <input
              placeholder="Mã (3-4)"
              value={newTeamShort}
              onChange={(e) => setNewTeamShort(e.target.value)}
              className="col-span-3 h-9 px-2 bg-fc-muted border border-white/15 rounded text-xs text-white uppercase"
            />
            <input
              type="color"
              value={newTeamColor}
              onChange={(e) => setNewTeamColor(e.target.value)}
              className="col-span-1 h-9 w-full bg-fc-muted border border-white/15 rounded p-0.5 cursor-pointer"
            />
            <Button size="sm" className="col-span-2 h-9 px-2" onClick={handleAddTeam}>
              <Plus className="w-4 h-4" />
            </Button>
          </div>

          <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
            {tournament.teams.map((t) => {
              const errs = validations.get(t.id) ?? [];
              const isSelected = activeTeam?.id === t.id;
              return (
                <div
                  key={t.id}
                  onClick={() => setSelectedTeamId(t.id)}
                  className={`p-2.5 rounded border flex items-center justify-between gap-2 cursor-pointer transition ${
                    isSelected
                      ? 'bg-fc-primary/15 border-fc-primary'
                      : 'bg-fc-muted/50 border-white/10 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3 h-8 rounded-sm shrink-0"
                      style={{ backgroundColor: t.color }}
                    />
                    {t.logo ? (
                      <img src={t.logo} alt={t.shortName} className="w-8 h-8 object-contain shrink-0" />
                    ) : (
                      <div
                        className={`h-8 rounded bg-black/40 flex items-center justify-center font-heading font-bold text-fc-muted-fg shrink-0 whitespace-nowrap overflow-hidden ${
                          t.shortName.length > 3 ? 'min-w-8 px-1.5 text-[9px]' : 'w-8 text-[10px]'
                        }`}
                      >
                        {t.shortName}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{t.name}</div>
                      <div className="text-[11px] text-fc-muted-fg flex items-center gap-2">
                        <span>{t.shortName}</span>
                        {t.pot ? <span>· Pot {t.pot}</span> : null}
                        {t.avoidTag ? <span>· {t.avoidTag}</span> : null}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {errs.length > 0 && (
                      <span title={errs.join(', ')} className="text-amber-400">
                        <AlertTriangle className="w-4 h-4" />
                      </span>
                    )}
                    <Badge variant={t.status === 'approved' ? 'success' : t.status === 'pending' ? 'warning' : 'red'}>
                      {t.status === 'approved' ? 'Duyệt' : t.status === 'pending' ? 'Chờ' : 'Rút'}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Cột phải: Chi tiết đội & cầu thủ */}
      <div className="lg:col-span-7 space-y-4">
        {activeTeam ? (
          <>
            <Card className="p-4 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-3">
                  <Shield className="w-5 h-5 text-fc-primary" />
                  <h3 className="font-heading text-lg text-white uppercase">{activeTeam.name}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded bg-fc-muted border border-white/15 text-xs cursor-pointer hover:bg-fc-elevated">
                    <Upload className="w-3.5 h-3.5 text-fc-primary" />
                    Logo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadTeamLogo(activeTeam, e.target.files?.[0])}
                    />
                  </label>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => deleteTeam(activeTeam.id)}
                    icon={<Trash2 className="w-3.5 h-3.5" />}
                  >
                    Xoá đội
                  </Button>
                </div>
              </div>

              {(validations.get(activeTeam.id) ?? []).length > 0 && (
                <div className="p-2.5 rounded bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{(validations.get(activeTeam.id) ?? []).join(' · ')}</span>
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <Input
                  label="Tên đội"
                  value={activeTeam.name}
                  onChange={(e) => upsertTeam({ ...activeTeam, name: e.target.value })}
                />
                <Input
                  label="Viết tắt"
                  value={activeTeam.shortName}
                  onChange={(e) =>
                    upsertTeam({ ...activeTeam, shortName: e.target.value.toUpperCase().slice(0, 8) })
                  }
                />
                <Input
                  label="Pot hạt giống"
                  type="number"
                  min={1}
                  max={8}
                  value={activeTeam.pot ?? ''}
                  onChange={(e) =>
                    upsertTeam({ ...activeTeam, pot: Number(e.target.value) || null })
                  }
                />
                <Input
                  label="Nhãn tránh cùng bảng"
                  placeholder="VD: K65, CNTT"
                  value={activeTeam.avoidTag ?? ''}
                  onChange={(e) => upsertTeam({ ...activeTeam, avoidTag: e.target.value })}
                />
                <Input
                  label="Đại diện (chỉ BTC)"
                  value={activeTeam.contactName ?? ''}
                  onChange={(e) => upsertTeam({ ...activeTeam, contactName: e.target.value })}
                />
                <Input
                  label="SĐT liên hệ (chỉ BTC)"
                  value={activeTeam.contactPhone ?? ''}
                  onChange={(e) => upsertTeam({ ...activeTeam, contactPhone: e.target.value })}
                />
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-fc-muted-fg">
                    Trạng thái
                  </label>
                  <select
                    value={activeTeam.status}
                    onChange={(e) =>
                      upsertTeam({ ...activeTeam, status: e.target.value as TeamStatus })
                    }
                    className="w-full h-10 px-2.5 bg-fc-muted border border-white/12 rounded text-sm text-fc-fg"
                  >
                    <option value="approved">Đã duyệt</option>
                    <option value="pending">Chờ duyệt</option>
                    <option value="withdrawn">Bỏ cuộc</option>
                  </select>
                </div>
                <Input
                  label="Ngày bận (cách dấu ,)"
                  placeholder="2026-12-03"
                  value={(activeTeam.busyDates ?? []).join(', ')}
                  onChange={(e) =>
                    upsertTeam({
                      ...activeTeam,
                      busyDates: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </div>
            </Card>

            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h4 className="font-heading text-sm uppercase tracking-wider text-white">
                  Cầu thủ ({teamPlayers.length}/{tournament.rules.maxPlayers})
                </h4>
                <div className="flex items-center gap-2">
                  {teamPlayers.length > 0 && (
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        if (window.confirm(`Xoá toàn bộ ${teamPlayers.length} cầu thủ của đội ${activeTeam.name}?`)) {
                          clearTeamPlayers(activeTeam.id);
                        }
                      }}
                      icon={<Trash2 className="w-3.5 h-3.5" />}
                    >
                      Xoá tất cả
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setShowPlayerBulk((v) => !v)}
                    icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
                  >
                    Dán danh sách từ Excel
                  </Button>
                </div>
              </div>

              {showPlayerBulk && (
                <div className="p-3 rounded bg-fc-muted border border-white/10 space-y-2">
                  <div className="text-[11px] text-fc-muted-fg">
                    Hỗ trợ dán bảng 8 cột (<code>STT | Họ và tên | Mã sinh viên | Lớp | Khoa/Viện | Số áo | Vai trò | Ghi chú</code>) hoặc 5 cột (<code>Số áo | Họ tên | Vị trí | Mã SV | Lớp</code>).
                  </div>
                  <textarea
                    rows={4}
                    value={playerBulkText}
                    onChange={(e) => setPlayerBulkText(e.target.value)}
                    placeholder={'10\tNguyễn Văn A\tFW\t11240001\tCNTT-1'}
                    className="w-full p-2 bg-fc-bg border border-white/15 rounded text-xs font-mono text-white"
                  />
                  <Button size="sm" onClick={handleImportPlayers}>
                    Nhập cầu thủ vào đội
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-12 gap-2">
                <input
                  type="number"
                  placeholder="Số"
                  value={newPlayerNum}
                  onChange={(e) => setNewPlayerNum(e.target.value)}
                  className="col-span-2 h-9 px-2 bg-fc-muted border border-white/15 rounded text-xs text-white text-center"
                />
                <input
                  placeholder="Họ tên cầu thủ"
                  value={newPlayerName}
                  onChange={(e) => setNewPlayerName(e.target.value)}
                  className="col-span-4 h-9 px-2.5 bg-fc-muted border border-white/15 rounded text-xs text-white"
                />
                <select
                  value={newPlayerPos}
                  onChange={(e) => setNewPlayerPos(e.target.value as PlayerPosition)}
                  className="col-span-2 h-9 px-1.5 bg-fc-muted border border-white/15 rounded text-xs text-white"
                >
                  <option value="GK">GK</option>
                  <option value="DF">DF</option>
                  <option value="MF">MF</option>
                  <option value="FW">FW</option>
                </select>
                <input
                  placeholder="Mã SV (BTC)"
                  value={newPlayerStudentId}
                  onChange={(e) => setNewPlayerStudentId(e.target.value)}
                  className="col-span-2 h-9 px-2 bg-fc-muted border border-white/15 rounded text-xs text-white"
                />
                <Button size="sm" className="col-span-2 h-9 px-2" onClick={handleAddPlayer}>
                  <UserPlus className="w-4 h-4" />
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-fc-muted-fg border-b border-white/10">
                      <th className="py-2 pr-2">Số</th>
                      <th className="py-2 pr-2">Họ tên</th>
                      <th className="py-2 pr-2">Vị trí</th>
                      <th className="py-2 pr-2">Mã SV / Lớp (BTC)</th>
                      <th className="py-2 pr-2">Ảnh</th>
                      <th className="py-2 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamPlayers.map((p) => (
                      <tr key={p.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                        <td className="py-2 pr-2 font-heading font-bold text-fc-primary tabular-nums">
                          #{p.shirtNumber}
                        </td>
                        <td className="py-2 pr-2 text-white font-medium">
                          {p.fullName}
                          {p.isCaptain && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-fc-primary/20 text-fc-primary-light text-[10px]">
                              Đội trưởng
                            </span>
                          )}
                        </td>
                        <td className="py-2 pr-2 text-fc-muted-fg">{p.position || '—'}</td>
                        <td className="py-2 pr-2 text-fc-muted-fg">
                          {[p.studentId, p.className].filter(Boolean).join(' · ') || '—'}
                        </td>
                        <td className="py-2 pr-2">
                          <label className="text-fc-blue hover:underline cursor-pointer">
                            {p.photo ? 'Đổi ảnh' : 'Tải ảnh'}
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={(e) => handleUploadPlayerPhoto(p, e.target.files?.[0])}
                            />
                          </label>
                        </td>
                        <td className="py-2 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => upsertPlayer({ ...p, isCaptain: !p.isCaptain })}
                            className="text-fc-muted-fg hover:text-fc-primary cursor-pointer"
                          >
                            {p.isCaptain ? 'Bỏ ĐT' : 'Đặt ĐT'}
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePlayer(p.id)}
                            className="text-red-400 hover:text-red-300 cursor-pointer"
                          >
                            Xoá
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        ) : (
          <Card className="p-8 text-center text-fc-muted-fg text-sm">
            Chưa có đội nào. Hãy thêm đội hoặc nạp dữ liệu mẫu ở tab Tổng quan.
          </Card>
        )}
      </div>
    </div>
  );
}
