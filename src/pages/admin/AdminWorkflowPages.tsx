import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, ExternalLink, Eye, EyeOff, Plus, RefreshCw, Save, Trash2, Upload } from 'lucide-react';
import AdminShell from '../../components/admin/AdminShell';
import { useFootballLeagueStore } from '../../stores/footballLeagueStore';
import {
  calculateStandings,
  formatTeamSource,
  groupLetter,
  isMatchCompleted,
  type DrawMode,
} from '../../lib/football';
import {
  fetchPublicRegistrations,
  normalizeGoogleMapUrl,
  parseSheetMatchesText,
  resolveSheetMatch,
  savePublicHubConfig,
  saveSheetMatches,
  usePublicHubData,
  type PublicRegistration,
  type SheetMatchItem,
} from '../../lib/publicHub';
import {
  generateEsportsDraw,
  parseEsportsPresetText,
  type EsportsDrawFormat,
  type EsportsGroupPreview,
  type EsportsMatchPreview,
} from '../../lib/esportsDraw';
import { saveAppConfig } from '../../lib/api';
import { useThemeStore, type ThemeBgType } from '../../stores/themeStore';

function useHydratedLeague() {
  const store = useFootballLeagueStore();
  useEffect(() => {
    if (!store.tournament && !store.loading) {
      store.hydrate();
    }
  }, [store.tournament, store.loading]);
  return store;
}

/* ==================== 16. CHIA BẢNG & BỐC THĂM (/quan-tri/boc-tham) ==================== */
export function AdminDrawPage() {
  const {
    tournament,
    saving,
    runDrawForStage,
    toggleLockDraw,
    rebuildStageMatches,
  } = useHydratedLeague();

  const groupStage = useMemo(
    () => tournament?.stages.find((s) => s.type === 'group') || tournament?.stages[0],
    [tournament]
  );

  const [discipline, setDiscipline] = useState<'football' | 'lq' | 'valorant'>('football');
  const [groupCount, setGroupCount] = useState<number>(groupStage?.groupConfig?.groupCount || 2);
  const [drawMode, setDrawMode] = useState<DrawMode>('pots');
  const [avoidSameUnit, setAvoidSameUnit] = useState(true);

  // Esports draw & matchup state (Liên Quân / Valorant)
  const hub = usePublicHubData();
  const [esportsRegs, setEsportsRegs] = useState<PublicRegistration[]>([]);
  const [esportsFormat, setEsportsFormat] = useState<EsportsDrawFormat>('round-robin-1');
  const [esportsGroupsCount, setEsportsGroupsCount] = useState<number>(2);
  const [esportsBo, setEsportsBo] = useState<string>('BO3');
  const [esportsShuffle, setEsportsShuffle] = useState<boolean>(true);
  const [esportsPresetText, setEsportsPresetText] = useState<string>('');
  const [esportsGroups, setEsportsGroups] = useState<EsportsGroupPreview[]>([]);
  const [esportsMatches, setEsportsMatches] = useState<EsportsMatchPreview[]>([]);
  const [publishingEsports, setPublishingEsports] = useState(false);
  const [esportsNotice, setEsportsNotice] = useState<string | null>(null);

  useEffect(() => {
    fetchPublicRegistrations().then(setEsportsRegs);
  }, []);

  const esportsTeams = useMemo(
    () =>
      esportsRegs.filter(
        (r) => r.status === 'approved' && r.discipline === discipline
      ),
    [esportsRegs, discipline]
  );

  const handleGenerateEsports = () => {
    setEsportsNotice(null);
    const res = generateEsportsDraw({
      teamNames: esportsTeams.map((t) => t.teamName),
      format: esportsFormat,
      groupCount: esportsGroupsCount,
      shuffle: esportsShuffle,
      boLabel: esportsBo,
    });
    setEsportsGroups(res.groups);
    setEsportsMatches(res.matches);
  };

  const handleParseEsportsPreset = () => {
    setEsportsNotice(null);
    const res = parseEsportsPresetText(esportsPresetText, esportsBo);
    setEsportsGroups(res.groups);
    setEsportsMatches(res.matches);
    if (res.matches.length === 0) {
      setEsportsNotice('Chưa nhận diện được bảng hoặc cặp đấu hợp lệ từ nội dung đã dán.');
    }
  };

  const handlePublishEsports = async () => {
    if (discipline === 'football' || esportsMatches.length === 0) return;
    setPublishingEsports(true);
    setEsportsNotice(null);

    const kept = hub.sheetMatches.filter((m) => m.discipline !== discipline);
    const now = Date.now();
    const nextRows: SheetMatchItem[] = esportsMatches.map((m, idx) => ({
      id: `es-${discipline}-${now}-${idx}`,
      discipline,
      matchLabel: m.matchLabel,
      groupName: m.groupName || m.roundLabel,
      team1: m.team1,
      team1Status: 'Đã xác nhận',
      team2: m.team2,
      team2Status: 'Đã xác nhận',
      matchDate: 'Chưa chốt',
      matchTime: 'Chưa chốt',
      status: 'Đã xác nhận',
      venueStatus: m.boLabel,
      visible: true,
    }));

    const ok = await saveSheetMatches([...kept, ...nextRows]);

    if (esportsGroups.length > 0) {
      const regByName = new Map(
        esportsTeams.map((t) => [t.teamName.trim().toLowerCase(), t])
      );
      const poolTeams = esportsTeams.map((t, i) => ({
        id: `dt-${now}-${i}`,
        name: t.teamName,
        logo: t.logo || '',
        pot: 1,
      }));
      const groupsPayload = esportsGroups.map((g, gi) => ({
        id: `grp-${gi + 1}`,
        name: g.name,
        slots: g.teams.map((name, si) => {
          const found = regByName.get(name.trim().toLowerCase());
          return {
            id: `dt-${now}-${gi}-${si}`,
            name,
            logo: found?.logo || '',
            pot: 1,
          };
        }),
      }));
      await saveAppConfig('draw-state-v1', {
        mode: esportsFormat === 'knockout' ? 'matchups' : 'groups',
        title:
          discipline === 'lq'
            ? 'BỐC THĂM LIÊN QUÂN MOBILE'
            : 'BỐC THĂM VALORANT',
        groups: groupsPayload,
        poolTeams,
        history: [],
        isDrawing: false,
      });
    }

    await hub.reload();
    setPublishingEsports(false);
    setEsportsNotice(
      ok
        ? `Đã đẩy ${nextRows.length} cặp đấu ${discipline === 'lq' ? 'Liên Quân' : 'Valorant'} lên lịch & web công khai!`
        : 'Lưu cặp đấu thất bại, vui lòng thử lại.'
    );
  };

  useEffect(() => {
    if (groupStage?.groupConfig?.groupCount) setGroupCount(groupStage.groupConfig.groupCount);
  }, [groupStage?.groupConfig?.groupCount]);

  const teams = tournament?.teams || [];
  const isLocked = Boolean(groupStage?.drawLocked);

  const groupedTeams = useMemo(() => {
    const map = new Map<string, typeof teams>();
    for (let i = 0; i < groupCount; i++) {
      map.set(groupLetter(i), []);
    }
    teams.forEach((t) => {
      const g = t.groupId || 'A';
      if (!map.has(g)) map.set(g, []);
      map.get(g)!.push(t);
    });
    return Array.from(map.entries());
  }, [teams, groupCount]);

  const maxRows = Math.max(1, ...groupedTeams.map(([, list]) => list.length));

  const handleDraw = () => {
    if (!groupStage || isLocked) return;
    runDrawForStage(groupStage.id, groupCount, avoidSameUnit ? 'pots' : drawMode);
  };

  const handleReset = () => {
    if (!groupStage || isLocked) return;
    rebuildStageMatches(groupStage.id);
  };

  return (
    <AdminShell>
      <div className="space-y-8">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC / CHIA BẢNG
          </div>
          <h1 className="font-anton text-[40px] sm:text-[48px] leading-[1.05] uppercase text-[#F9F9F9] mt-1">
            CHIA BẢNG &amp; BỐC THĂM
          </h1>
          <p className="text-[15px] text-[#A3ABB3] mt-1">
            Thiết lập thể thức, hạt giống và khóa kết quả bốc thăm.
          </p>
        </div>

        {/* Draw configuration */}
        {discipline === 'football' ? (
          <>
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
              <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-5">
                <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                  THIẾT LẬP BỐC THĂM
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                      BỘ MÔN
                    </label>
                    <select
                      value={discipline}
                      onChange={(e) => setDiscipline(e.target.value as any)}
                      className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2.5 text-[#F9F9F9]"
                    >
                      <option value="football">Bóng đá</option>
                      <option value="lq">Liên Quân Mobile</option>
                      <option value="valorant">Valorant</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                      THỂ THỨC
                    </label>
                    <select
                      value={groupCount}
                      onChange={(e) => setGroupCount(Number(e.target.value))}
                      disabled={isLocked}
                      className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2.5 text-[#F9F9F9] disabled:opacity-50"
                    >
                      {[2, 3, 4].map((g) => (
                        <option key={g} value={g}>
                          {g} bảng · ~{Math.ceil(Math.max(teams.length, 4) / g)} đội/bảng
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                      HẠT GIỐNG
                    </label>
                    <select
                      value={drawMode}
                      onChange={(e) => setDrawMode(e.target.value as DrawMode)}
                      disabled={isLocked}
                      className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2.5 text-[#F9F9F9] disabled:opacity-50"
                    >
                      <option value="pots">Theo nhóm hạt giống (Pot)</option>
                      <option value="random">Ngẫu nhiên hoàn toàn</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-[14px] text-[#F9F9F9] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={avoidSameUnit}
                    onChange={(e) => setAvoidSameUnit(e.target.checked)}
                    className="accent-[#FF4655] w-4 h-4"
                  />
                  <span>Tránh xếp cùng nhóm đăng ký</span>
                </label>

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    disabled={!groupStage || isLocked || saving}
                    onClick={handleDraw}
                    className="pub-btn-primary disabled:opacity-40"
                  >
                    BẮT ĐẦU BỐC THĂM
                  </button>
                  <button
                    type="button"
                    disabled={!groupStage || isLocked}
                    onClick={handleReset}
                    className="pub-btn-secondary disabled:opacity-40"
                  >
                    ĐẶT LẠI
                  </button>
                </div>
              </div>

              {/* Draw summary */}
              <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-4">
                <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                  TRẠNG THÁI
                </h2>
                <span
                  className={`inline-block px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] bg-[#1A242E] ${
                    isLocked ? 'text-[#3FB68B]' : 'text-[#5AA9E6]'
                  }`}
                >
                  {isLocked ? 'ĐÃ KHÓA' : 'CHƯA KHÓA'}
                </span>
                <div className="pub-ui font-bold text-[16px] text-[#F9F9F9]">
                  {teams.length} đội đủ điều kiện · {groupCount} bảng
                </div>
                <p className="text-[13px] text-[#A3ABB3]">
                  Kiểm tra ràng buộc trước khi xác nhận kết quả.
                </p>
                {groupStage && (
                  <button
                    type="button"
                    onClick={() => toggleLockDraw(groupStage.id, !isLocked)}
                    className="pub-btn-secondary w-full"
                  >
                    {isLocked ? 'MỞ KHÓA KẾT QUẢ' : 'KHÓA KẾT QUẢ'}
                  </button>
                )}
                <Link
                  to="/football/manage?tab=draw"
                  className="block text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9] pt-1"
                >
                  MỞ CẤU HÌNH NÂNG CAO →
                </Link>
              </div>
            </div>

            {/* Draw groups table */}
            <div className="space-y-3">
              <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                KẾT QUẢ DỰ KIẾN
              </h2>

              <div className="border border-[#343434] overflow-x-auto">
                <table className="w-full min-w-[540px] text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                      {groupedTeams.map(([g]) => (
                        <th key={g} className="px-4 py-3">
                          BẢNG {g}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#343434] text-[14px]">
                    {Array.from({ length: maxRows }).map((_, rIdx) => (
                      <tr key={rIdx} className="bg-[#212E3B]">
                        {groupedTeams.map(([g, list]) => {
                          const t = list[rIdx];
                          return (
                            <td key={g} className="px-4 py-3.5 text-[#F9F9F9]">
                              {t ? `${t.name} · ${t.shortName}` : '—'}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-6 items-start">
              <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-5">
                <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                  CHIA BẢNG &amp; CẶP ĐẤU ESPORTS
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-[13px]">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                      BỘ MÔN
                    </label>
                    <select
                      value={discipline}
                      onChange={(e) => {
                        setDiscipline(e.target.value as any);
                        setEsportsGroups([]);
                        setEsportsMatches([]);
                        setEsportsNotice(null);
                      }}
                      className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2.5 text-[#F9F9F9]"
                    >
                      <option value="football">Bóng đá</option>
                      <option value="lq">Liên Quân Mobile</option>
                      <option value="valorant">Valorant</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                      THỂ THỨC
                    </label>
                    <select
                      value={esportsFormat}
                      onChange={(e) => setEsportsFormat(e.target.value as EsportsDrawFormat)}
                      className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2.5 text-[#F9F9F9]"
                    >
                      <option value="round-robin-1">Vòng tròn 1 lượt</option>
                      <option value="round-robin-2">Vòng tròn 2 lượt</option>
                      <option value="groups-rr">Chia bảng + Vòng tròn</option>
                      <option value="knockout">Loại trực tiếp</option>
                    </select>
                  </div>

                  {esportsFormat === 'groups-rr' ? (
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                        SỐ BẢNG
                      </label>
                      <select
                        value={esportsGroupsCount}
                        onChange={(e) => setEsportsGroupsCount(Number(e.target.value))}
                        className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2.5 text-[#F9F9F9]"
                      >
                        {[2, 3, 4].map((g) => (
                          <option key={g} value={g}>
                            {g} bảng
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                        ĐỊNH DẠNG TRẬN
                      </label>
                      <select
                        value={esportsBo}
                        onChange={(e) => setEsportsBo(e.target.value)}
                        className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2.5 text-[#F9F9F9]"
                      >
                        <option value="BO1">BO1</option>
                        <option value="BO3">BO3</option>
                        <option value="BO5">BO5</option>
                      </select>
                    </div>
                  )}

                  {esportsFormat === 'groups-rr' && (
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                        ĐỊNH DẠNG TRẬN
                      </label>
                      <select
                        value={esportsBo}
                        onChange={(e) => setEsportsBo(e.target.value)}
                        className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2.5 text-[#F9F9F9]"
                      >
                        <option value="BO1">BO1</option>
                        <option value="BO3">BO3</option>
                        <option value="BO5">BO5</option>
                      </select>
                    </div>
                  )}
                </div>

                <label className="flex items-center gap-2.5 text-[14px] text-[#F9F9F9] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={esportsShuffle}
                    onChange={(e) => setEsportsShuffle(e.target.checked)}
                    className="accent-[#FF4655] w-4 h-4"
                  />
                  <span>Xáo trộn ngẫu nhiên thứ tự đội trước khi chia cặp</span>
                </label>

                <div className="flex flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    disabled={esportsTeams.length < 2}
                    onClick={handleGenerateEsports}
                    className="pub-btn-primary disabled:opacity-40"
                  >
                    CHIA CẶP TỪ DANH SÁCH ({esportsTeams.length} ĐỘI)
                  </button>
                  <Link to="/quan-tri/doi-tuyen" className="pub-btn-secondary">
                    QUẢN LÝ ĐỘI ({esportsTeams.length})
                  </Link>
                  <Link to="/draw/control" className="pub-btn-secondary">
                    MỞ LỄ BỐC THĂM OVERLAY →
                  </Link>
                </div>

                {/* Nhập sẵn bảng hoặc cặp đấu từ Excel / text */}
                <div className="pt-4 border-t border-[#343434] space-y-3">
                  <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                    HOẶC NHẬP SẴN BẢNG / CẶP ĐẤU TỪ EXCEL
                  </div>
                  <textarea
                    rows={4}
                    value={esportsPresetText}
                    onChange={(e) => setEsportsPresetText(e.target.value)}
                    placeholder={"Cách 1 (Chia bảng sẵn):\nBảng A: Đội 1, Đội 2, Đội 3\nBảng B: Đội 4, Đội 5, Đội 6\n\nCách 2 (Cặp đấu sẵn từ Excel):\nĐội 1 vs Đội 2\nTrận 2\tĐội 3\tĐội 4\tBO3"}
                    className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2 text-[13px] text-[#F9F9F9] outline-none focus:border-[#FF4655]"
                  />
                  <button
                    type="button"
                    disabled={!esportsPresetText.trim()}
                    onClick={handleParseEsportsPreset}
                    className="pub-btn-secondary px-4 py-2 text-xs disabled:opacity-40"
                  >
                    NẠP BẢNG / CẶP ĐẤU ĐÃ DÁN
                  </button>
                </div>
              </div>

              <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-4">
                <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                  XUẤT RA LỊCH ĐẤU
                </h2>
                <div className="pub-ui font-bold text-[16px] text-[#F9F9F9]">
                  {esportsTeams.length} đội · {esportsMatches.length} cặp đấu dự kiến
                </div>
                <p className="text-[13px] text-[#A3ABB3]">
                  Bấm đẩy lên để hiển thị các cặp đấu này ở trang Lịch đấu công khai (`/lich-dau`) và chỉnh giờ/sân tại `/quan-tri/xep-lich`.
                </p>
                {esportsNotice && (
                  <div className="p-3 bg-[#212E3B] border border-[#3FB68B] text-[13px] text-[#3FB68B]">
                    {esportsNotice}
                  </div>
                )}
                <button
                  type="button"
                  disabled={esportsMatches.length === 0 || publishingEsports}
                  onClick={handlePublishEsports}
                  className="pub-btn-primary w-full disabled:opacity-40"
                >
                  {publishingEsports ? 'ĐANG ĐẨY LÊN...' : 'ĐẨY LÊN LỊCH & WEB CÔNG KHAI'}
                </button>
                <Link
                  to="/quan-tri/xep-lich"
                  className="block text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9] pt-1"
                >
                  CHỈNH GIỜ &amp; TRẠNG THÁI TRẬN →
                </Link>
              </div>
            </div>

            {esportsGroups.length > 1 && (
              <div className="space-y-3">
                <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                  BẢNG ĐẤU DỰ KIẾN
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  {esportsGroups.map((g) => (
                    <div key={g.name} className="bg-[#212E3B] border border-[#343434] p-4 space-y-2">
                      <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                        {g.name}
                      </div>
                      <ul className="space-y-1 text-[14px] text-[#F9F9F9]">
                        {g.teams.map((tm) => (
                          <li key={tm} className="border-b border-[#343434]/60 pb-1 last:border-b-0">
                            {tm}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                DANH SÁCH CẶP ĐẤU ({esportsMatches.length})
              </h2>
              <div className="border border-[#343434] overflow-x-auto">
                <table className="w-full min-w-[600px] text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                      <th className="px-4 py-3">TRẬN</th>
                      <th className="px-4 py-3">VÒNG / BẢNG</th>
                      <th className="px-4 py-3">ĐỘI 1</th>
                      <th className="px-4 py-3">ĐỘI 2</th>
                      <th className="px-4 py-3 text-right">THỂ THỨC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#343434] text-[14px]">
                    {esportsMatches.length === 0 ? (
                      <tr className="bg-[#212E3B]">
                        <td colSpan={5} className="px-4 py-8 text-center text-[#A3ABB3]">
                          Bấm &quot;CHIA CẶP TỪ DANH SÁCH&quot; hoặc dán bảng/cặp đấu từ Excel để xem trước.
                        </td>
                      </tr>
                    ) : (
                      esportsMatches.map((m) => (
                        <tr key={m.id} className="bg-[#212E3B] hover:bg-[#2A3948]">
                          <td className="px-4 py-3 font-semibold text-[#F9F9F9]">{m.matchLabel}</td>
                          <td className="px-4 py-3 text-[#A3ABB3]">{m.roundLabel}</td>
                          <td className="px-4 py-3 font-semibold text-[#F9F9F9]">{m.team1}</td>
                          <td className="px-4 py-3 font-semibold text-[#F9F9F9]">{m.team2}</td>
                          <td className="px-4 py-3 text-right text-[#A3ABB3]">{m.boLabel}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
}

/* ==================== 17. XẾP LỊCH THI ĐẤU (/quan-tri/xep-lich) ==================== */
export function AdminSchedulePage() {
  const { tournament, runAutoSchedule, updateTournamentMeta, saving } = useHydratedLeague();
  const { esportsSchedule, sheetMatches, reload } = usePublicHubData();
  const [venueNameDraft, setVenueNameDraft] = useState('');
  const [venueSavedNotice, setVenueSavedNotice] = useState(false);

  useEffect(() => {
    setVenueNameDraft(tournament?.venues?.[0]?.name || '');
  }, [tournament?.venues]);

  const handleSaveDefaultVenue = () => {
    if (!tournament) return;
    const trimmed = venueNameDraft.trim();
    if (!trimmed) return;
    const existing = tournament.venues || [];
    const nextVenues =
      existing.length > 0
        ? existing.map((v, i) => (i === 0 ? { ...v, name: trimmed } : v))
        : [
            {
              id: `venue-${Date.now()}`,
              name: trimmed,
              note: 'Sân 7 người',
              availability: [{ from: tournament.startDate || '2026-11-22', to: tournament.endDate || '2027-01-07' }],
              dailyWindows: [{ start: '14:00', end: '21:30' }],
            },
          ];
    updateTournamentMeta({ venues: nextVenues });
    setVenueSavedNotice(true);
    window.setTimeout(() => setVenueSavedNotice(false), 2500);
  };

  const [sheetItems, setSheetItems] = useState<SheetMatchItem[]>([]);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pasteDiscipline, setPasteDiscipline] = useState<'football' | 'lq' | 'valorant'>('football');
  const [disciplineFilter, setDisciplineFilter] = useState<'all' | 'football' | 'lq' | 'valorant'>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [savingSheet, setSavingSheet] = useState(false);
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);

  const isEsportsView = disciplineFilter === 'lq' || disciplineFilter === 'valorant';

  const disciplineItems = useMemo(
    () =>
      disciplineFilter === 'all'
        ? sheetItems
        : sheetItems.filter((it) => it.discipline === disciplineFilter),
    [sheetItems, disciplineFilter]
  );

  const sheetGroups = useMemo(() => {
    const set = new Set<string>();
    disciplineItems.forEach((it) => {
      if (it.groupName?.trim()) set.add(it.groupName.trim());
    });
    return Array.from(set);
  }, [disciplineItems]);

  const visibleSheetItems = useMemo(() => {
    return disciplineItems.filter((it) => {
      if (groupFilter === 'all') return true;
      if (groupFilter === '__none__') return !it.groupName?.trim();
      return (it.groupName || '').trim() === groupFilter;
    });
  }, [disciplineItems, groupFilter]);

  useEffect(() => {
    setSheetItems(sheetMatches);
  }, [sheetMatches]);

  const handleParsePaste = () => {
    const parsed = parseSheetMatchesText(pasteText, pasteDiscipline);
    if (parsed.length === 0) {
      setSheetNotice('Không đọc được dòng trận nào. Vui lòng dán bảng có ít nhất cột Trận, Đội 1, Đội 2.');
      return;
    }
    setSheetItems((prev) => [...prev, ...parsed]);
    setPasteText('');
    setPasteOpen(false);
    setSheetNotice(`Đã thêm ${parsed.length} trận vào danh sách. Bấm "LƯU LÊN WEBSITE" để áp dụng.`);
  };

  const handleAddEmptyRow = () => {
    setSheetItems((prev) => [
      ...prev,
      {
        id: `sm-${Date.now()}`,
        matchLabel: `Trận ${prev.length + 1}`,
        discipline: pasteDiscipline,
        team1: 'Đội 1',
        team1Status: 'Chưa xác nhận',
        team2: 'Đội 2',
        team2Status: 'Chưa xác nhận',
        matchDate: 'Chưa chốt',
        matchTime: 'Chưa chốt',
        status: 'Chờ BTC xác nhận',
        venueStatus: pasteDiscipline === 'football' ? 'Chưa đặt' : 'Online / Hội trường',
        venueName: '',
        venueMapUrl: '',
        visible: true,
      },
    ]);
  };

  const updateRow = (id: string, patch: Partial<SheetMatchItem>) => {
    setSheetItems((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const deleteRow = (id: string) => {
    setSheetItems((prev) => prev.filter((r) => r.id !== id));
  };

  const handleSaveSheet = async () => {
    setSavingSheet(true);
    const ok = await saveSheetMatches(sheetItems);
    setSavingSheet(false);
    if (ok) await reload();
    setSheetNotice(
      ok
        ? 'Đã lưu danh sách trận đấu và cập nhật lên website công khai.'
        : 'Lưu thất bại. Vui lòng thử lại.'
    );
    window.setTimeout(() => setSheetNotice(null), 3000);
  };

  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );

  const timeSlots = ['13:00', '15:00', '17:00', '19:00'];

  // Detect simple conflicts (two football matches on same date + time + venueId)
  const conflicts = useMemo(() => {
    const seen = new Map<string, number>();
    (tournament?.matches || []).forEach((m) => {
      if (!m.date || !m.time || !m.venueId) return;
      const key = `${m.date}|${m.time}|${m.venueId}`;
      seen.set(key, (seen.get(key) || 0) + 1);
    });
    return Array.from(seen.values()).filter((c) => c > 1).length;
  }, [tournament]);

  const handleAutoSchedule = () => {
    const firstStage = tournament?.stages[0];
    if (!tournament || !firstStage) return;
    runAutoSchedule(
      {
        startDate: tournament.startDate || '2026-11-29',
        endDate: tournament.endDate || '2026-12-15',
        excludedDates: [],
        dailyWindows: [{ start: '13:00', end: '20:30' }],
        matchDurationMin: 50,
        breakBetweenMatchesMin: 10,
        maxMatchesPerDay: 6,
        minRestDays: 1,
      },
      firstStage.id
    );
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC / XẾP LỊCH
          </div>
          <h1 className="font-anton text-[40px] sm:text-[48px] leading-[1.05] uppercase text-[#F9F9F9] mt-1">
            XẾP LỊCH THI ĐẤU
          </h1>
          <p className="text-[15px] text-[#A3ABB3] mt-1">
            Sắp xếp trận theo ngày, sân và kênh thi đấu.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={!tournament || saving}
            onClick={handleAutoSchedule}
            className="pub-btn-primary disabled:opacity-40"
          >
            TỰ ĐỘNG XẾP LỊCH
          </button>
          <Link to="/football/manage?tab=schedule" className="pub-btn-secondary">
            CHỈNH TAY &amp; KÉO THẢ
          </Link>
          <Link to="/lq/schedule" className="pub-btn-secondary">
            LỊCH ESPORTS
          </Link>
        </div>

        {/* Quick edit default football venue */}
        <div className="bg-[#0F1923] border border-[#343434] p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div className="space-y-0.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
              SÂN BÓNG ĐÁ HIỂN THỊ MẶC ĐỊNH
            </div>
            <div className="text-[12px] text-[#A3ABB3]">
              Áp dụng cho các trận bóng đá chưa chọn sân riêng (hoặc đổi nhiều sân trong{' '}
              <Link to="/football/manage?tab=setup" className="text-[#FF7A85] hover:underline">
                Thiết lập giải
              </Link>
              ).
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={venueNameDraft}
              onChange={(e) => setVenueNameDraft(e.target.value)}
              placeholder="VD: Sân bóng Minh Kiệt / Sân 1..."
              className="w-64 max-w-full bg-[#212E3B] border border-[#343434] px-3 py-2 text-[13px] text-[#F9F9F9] focus:outline-none focus:border-[#FF4655]"
            />
            <button
              type="button"
              disabled={!tournament || !venueNameDraft.trim()}
              onClick={handleSaveDefaultVenue}
              className="pub-btn-primary text-xs px-3 py-2 disabled:opacity-40"
            >
              {venueSavedNotice ? 'ĐÃ LƯU SÂN' : 'CẬP NHẬT SÂN'}
            </button>
          </div>
        </div>

        {/* Conflict warning */}
        <div className="bg-[#0F1923] border border-[#343434] p-5 space-y-1">
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#E8B04A]">
            CẢNH BÁO XUNG ĐỘT · {String(conflicts).padStart(2, '0')}
          </div>
          <p className="text-[14px] text-[#F9F9F9]">
            {conflicts > 0
              ? `Phát hiện ${conflicts} khung giờ bị trùng sân. Vào Chỉnh tay & kéo thả để xử lý.`
              : 'Chưa phát hiện xung đột lịch đấu nào theo sân và khung giờ.'}
          </p>
        </div>

        <div className="space-y-3">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            LỊCH THEO SÂN &amp; THỜI GIAN
          </h2>

          <div className="border border-[#343434] overflow-x-auto">
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  <th className="px-4 py-3">GIỜ</th>
                  <th className="px-4 py-3">SÂN A</th>
                  <th className="px-4 py-3">SÂN B</th>
                  <th className="px-4 py-3">TRỰC TUYẾN</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#343434] text-[14px]">
                {timeSlots.map((slot, idx) => {
                  const slotMatches = (tournament?.matches || []).filter((m) => m.time === slot);
                  const mA = slotMatches[0];
                  const mB = slotMatches[1];
                  const eM = esportsSchedule?.matches[idx];
                  const label = (m?: typeof mA) => {
                    if (!m) return 'Còn trống';
                    const h = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
                    const a = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
                    return `${h?.shortName || formatTeamSource(m.homeSource)} — ${
                      a?.shortName || formatTeamSource(m.awaySource)
                    }`;
                  };
                  return (
                    <tr key={slot} className="bg-[#212E3B]">
                      <td className="px-4 py-3.5 font-semibold tabular-nums text-[#F9F9F9]">
                        {slot}
                      </td>
                      <td className="px-4 py-3.5 text-[#F9F9F9]">{label(mA)}</td>
                      <td className="px-4 py-3.5 text-[#F9F9F9]">{label(mB)}</td>
                      <td className="px-4 py-3.5 text-[#F9F9F9]">
                        {eM ? `${eM.teamAName} — ${eM.teamBName}` : 'Còn trống'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <p className="text-[13px] text-[#A3ABB3]">
            Sử dụng màn hình Chỉnh tay &amp; kéo thả để thay đổi ngày/sân từng trận chi tiết.
          </p>
        </div>

        {/* Quản lý danh sách trận đấu (Dán từ Excel / Google Sheets & Hiển thị lên Website) */}
        <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
                ĐIỀU KHIỂN LỊCH TRẬN ĐẤU (EXCEL / GOOGLE SHEETS)
              </div>
              <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9] mt-0.5">
                DANH SÁCH TRẬN ĐẤU HIỂN THỊ TRÊN WEBSITE ({sheetItems.length})
              </h2>
              <p className="text-[13px] text-[#A3ABB3]">
                Dán trực tiếp bảng từ Google Sheets / Excel, chỉnh trạng thái đội, trạng thái sân, ẩn/hiện hoặc xóa trận rồi bấm Lưu lên Website.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPasteOpen((v) => !v)}
                className="pub-btn-secondary inline-flex items-center gap-1.5 py-2.5 px-4 text-[11px]"
              >
                <Upload className="w-3.5 h-3.5" /> DÁN TỪ SHEETS / EXCEL
              </button>
              <button
                type="button"
                onClick={handleAddEmptyRow}
                className="pub-btn-secondary inline-flex items-center gap-1.5 py-2.5 px-4 text-[11px]"
              >
                <Plus className="w-3.5 h-3.5" /> THÊM TRẬN
              </button>
              <button
                type="button"
                onClick={handleSaveSheet}
                disabled={savingSheet}
                className="pub-btn-primary inline-flex items-center gap-1.5 py-2.5 px-4 text-[11px] disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                {savingSheet ? 'ĐANG LƯU...' : 'LƯU LÊN WEBSITE'}
              </button>
            </div>
          </div>

          {sheetNotice && (
            <div className="px-4 py-2.5 bg-emerald-500/15 border border-emerald-500/40 text-[13px] text-emerald-300">
              {sheetNotice}
            </div>
          )}

          {pasteOpen && (
            <div className="bg-[#0F1923] border border-[#343434] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                  DÁN BẢNG TỪ SHEETS / EXCEL (hỗ trợ dòng &quot;Bảng A&quot; hoặc cột Bảng ở đầu/cuối)
                </div>
                <select
                  value={pasteDiscipline}
                  onChange={(e) => setPasteDiscipline(e.target.value as any)}
                  className="bg-[#1A242E] border border-[#343434] px-3 py-1.5 text-[12px] text-[#F9F9F9]"
                >
                  <option value="football">Bộ môn: Bóng đá</option>
                  <option value="lq">Bộ môn: Liên Quân</option>
                  <option value="valorant">Bộ môn: Valorant</option>
                </select>
              </div>
              <textarea
                rows={5}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                placeholder={
                  pasteDiscipline === 'football'
                    ? 'Trận 1\tCS66\tĐã xác nhận\tEP17 67\tĐã xác nhận\tThứ Năm\t15h-17h\tĐã xác nhận\tChưa đặt'
                    : 'Trận 1\tCounter Strike\tChưa xác nhận thi đấu\tKTPM66\tChưa xác nhận thi đấu\t17/12/2026\t19:00–20:00\tChờ BTC xác nhận'
                }
                className="w-full bg-[#1A242E] border border-[#343434] focus:border-[#FF4655] outline-none p-3 text-[13px] text-[#F9F9F9] font-mono"
              />
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={handleParsePaste} className="pub-btn-primary py-2 px-4 text-[11px]">
                  NẠP VÀO BẢNG
                </button>
                <button
                  type="button"
                  onClick={() => setPasteOpen(false)}
                  className="pub-btn-secondary py-2 px-4 text-[11px]"
                >
                  ĐÓNG
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mr-1">
              BỘ MÔN:
            </span>
            {(
              [
                { key: 'all', label: `Tất cả (${sheetItems.length})` },
                {
                  key: 'football',
                  label: `Bóng đá (${sheetItems.filter((i) => i.discipline === 'football').length})`,
                },
                {
                  key: 'lq',
                  label: `Liên Quân (${sheetItems.filter((i) => i.discipline === 'lq').length})`,
                },
                {
                  key: 'valorant',
                  label: `Valorant (${sheetItems.filter((i) => i.discipline === 'valorant').length})`,
                },
              ] as const
            ).map((d) => (
              <button
                key={d.key}
                type="button"
                onClick={() => {
                  setDisciplineFilter(d.key);
                  setGroupFilter('all');
                  if (d.key !== 'all') setPasteDiscipline(d.key);
                }}
                className={`px-3 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
                  disciplineFilter === d.key
                    ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                    : 'bg-[#0F1923] border-[#343434] text-[#A3ABB3]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>

          {sheetGroups.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mr-1">
                LỌC THEO BẢNG:
              </span>
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={`px-3 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
                  groupFilter === 'all'
                    ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                    : 'bg-[#0F1923] border-[#343434] text-[#A3ABB3]'
                }`}
              >
                Tất cả ({disciplineItems.length})
              </button>
              {sheetGroups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={`px-3 py-1.5 text-[11px] font-bold uppercase border cursor-pointer ${
                    groupFilter === g
                      ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                      : 'bg-[#0F1923] border-[#343434] text-[#A3ABB3]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          <div className="border border-[#343434] overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left border-collapse text-[12px]">
              <thead>
                <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.06em] text-[#A3ABB3]">
                  <th className="px-2.5 py-2.5">Trận</th>
                  <th className="px-2.5 py-2.5">Mã giải</th>
                  <th className="px-2.5 py-2.5">Bảng</th>
                  <th className="px-2.5 py-2.5">Bộ môn</th>
                  <th className="px-2.5 py-2.5">Đội 1</th>
                  <th className="px-2.5 py-2.5">TT Đội 1</th>
                  <th className="px-2.5 py-2.5">Đội 2</th>
                  <th className="px-2.5 py-2.5">TT Đội 2</th>
                  <th className="px-2.5 py-2.5">Tỉ số</th>
                  <th className="px-2.5 py-2.5">Ngày</th>
                  <th className="px-2.5 py-2.5">Giờ</th>
                  <th className="px-2.5 py-2.5">Trạng thái</th>
                  {!isEsportsView && (
                    <>
                      <th className="px-2.5 py-2.5">Sân / Địa điểm</th>
                      <th className="px-2.5 py-2.5">Link Google Map</th>
                      <th className="px-2.5 py-2.5">TT Sân</th>
                    </>
                  )}
                  {isEsportsView && <th className="px-2.5 py-2.5">Hình thức / Phòng</th>}
                  <th className="px-2.5 py-2.5 text-center">Web</th>
                  <th className="px-2.5 py-2.5 text-center">
                    {isEsportsView ? 'Điều khiển' : 'Biên bản'}
                  </th>
                  <th className="px-2.5 py-2.5 text-right">Xóa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#343434]">
                {visibleSheetItems.length === 0 ? (
                  <tr className="bg-[#1A242E]">
                    <td colSpan={isEsportsView ? 16 : 18} className="px-4 py-6 text-center text-[#A3ABB3]">
                      Chưa có trận đấu nào. Bấm &quot;DÁN TỪ SHEETS / EXCEL&quot; hoặc &quot;THÊM TRẬN&quot;.
                    </td>
                  </tr>
                ) : (
                  visibleSheetItems.map((row) => {
                    const resolved = resolveSheetMatch(row, tournament ?? null);
                    return (
                    <tr key={row.id} className="bg-[#1A242E] hover:bg-[#2A3948]/60">
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.matchLabel}
                          onChange={(e) => updateRow(row.id, { matchLabel: e.target.value })}
                          className="w-20 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.linkedMatchCode || ''}
                          onChange={(e) => updateRow(row.id, { linkedMatchCode: e.target.value.toUpperCase() })}
                          placeholder={resolved.linkedCode || 'VD: A5'}
                          className="w-20 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                        />
                        {resolved.linkedCode && (
                          <div className="text-[10px] text-[#3FB68B] mt-0.5 whitespace-nowrap">
                            {resolved.score1 != null && resolved.score2 != null
                              ? `${resolved.linkedCode}: ${resolved.score1}-${resolved.score2}`
                              : `Khớp ${resolved.linkedCode}`}
                          </div>
                        )}
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.groupName || ''}
                          onChange={(e) => updateRow(row.id, { groupName: e.target.value })}
                          placeholder={resolved.groupName || 'Bảng A...'}
                          className="w-24 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={row.discipline}
                          onChange={(e) => updateRow(row.id, { discipline: e.target.value as any })}
                          className="bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                        >
                          <option value="football">Bóng đá</option>
                          <option value="lq">Liên Quân</option>
                          <option value="valorant">Valorant</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.team1}
                          onChange={(e) => updateRow(row.id, { team1: e.target.value })}
                          className="w-24 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9] font-semibold"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={row.team1Status}
                          onChange={(e) => updateRow(row.id, { team1Status: e.target.value as any })}
                          className={`border border-[#343434] px-2 py-1 font-semibold ${
                            row.team1Status === 'Đã xác nhận'
                              ? 'bg-emerald-950 text-emerald-300'
                              : 'bg-red-950 text-red-300'
                          }`}
                        >
                          <option value="Đã xác nhận">Đã xác nhận</option>
                          <option value="Chưa xác nhận">Chưa xác nhận</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.team2}
                          onChange={(e) => updateRow(row.id, { team2: e.target.value })}
                          className="w-24 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9] font-semibold"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={row.team2Status}
                          onChange={(e) => updateRow(row.id, { team2Status: e.target.value as any })}
                          className={`border border-[#343434] px-2 py-1 font-semibold ${
                            row.team2Status === 'Đã xác nhận'
                              ? 'bg-emerald-950 text-emerald-300'
                              : 'bg-red-950 text-red-300'
                          }`}
                        >
                          <option value="Đã xác nhận">Đã xác nhận</option>
                          <option value="Chưa xác nhận">Chưa xác nhận</option>
                        </select>
                      </td>
                      <td className="p-2">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            value={row.score1 ?? ''}
                            onChange={(e) => {
                              const nextScore1 = e.target.value === '' ? null : Number(e.target.value);
                              const hasScores = nextScore1 !== null && row.score2 != null;
                              updateRow(row.id, {
                                score1: nextScore1,
                                ...(hasScores ? { venueStatus: 'Đã hoàn thành' } : {}),
                              });
                            }}
                            placeholder="-"
                            className="w-11 bg-[#0F1923] border border-[#343434] px-1.5 py-1 text-center text-[#F9F9F9] tabular-nums"
                          />
                          <span className="text-[#A3ABB3]">-</span>
                          <input
                            type="number"
                            min={0}
                            value={row.score2 ?? ''}
                            onChange={(e) => {
                              const nextScore2 = e.target.value === '' ? null : Number(e.target.value);
                              const hasScores = row.score1 != null && nextScore2 !== null;
                              updateRow(row.id, {
                                score2: nextScore2,
                                ...(hasScores ? { venueStatus: 'Đã hoàn thành' } : {}),
                              });
                            }}
                            placeholder="-"
                            className="w-11 bg-[#0F1923] border border-[#343434] px-1.5 py-1 text-center text-[#F9F9F9] tabular-nums"
                          />
                        </div>
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.matchDate}
                          onChange={(e) => updateRow(row.id, { matchDate: e.target.value })}
                          className="w-24 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.matchTime}
                          onChange={(e) => updateRow(row.id, { matchTime: e.target.value })}
                          className="w-24 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                        />
                      </td>
                      <td className="p-2">
                        <select
                          value={row.status}
                          onChange={(e) => updateRow(row.id, { status: e.target.value as any })}
                          className="bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                        >
                          <option value="Đã xác nhận">Đã xác nhận</option>
                          <option value="Chờ BTC xác nhận">Chờ BTC xác nhận</option>
                          <option value="Đang diễn ra">Đang diễn ra</option>
                          <option value="Kết thúc">Kết thúc</option>
                          <option value="Hoãn">Hoãn</option>
                        </select>
                      </td>
                      {!isEsportsView && (
                        <>
                          <td className="p-2">
                            {row.discipline === 'football' ? (
                              <input
                                type="text"
                                value={row.venueName || ''}
                                onChange={(e) => {
                                  const nextName = e.target.value;
                                  const hasVenue = nextName.trim().length > 0;
                                  const hasScore = row.score1 != null && row.score2 != null;
                                  updateRow(row.id, {
                                    venueName: nextName,
                                    venueStatus: hasScore
                                      ? 'Đã hoàn thành'
                                      : hasVenue
                                      ? 'Đã đặt'
                                      : 'Chưa đặt',
                                  });
                                }}
                                placeholder="Nhập tên sân..."
                                className="w-36 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                              />
                            ) : (
                              <span className="text-[#A3ABB3] text-[11px]">—</span>
                            )}
                          </td>
                          <td className="p-2">
                            {row.discipline === 'football' ? (
                              <>
                                <input
                                  type="text"
                                  value={row.venueMapUrl || ''}
                                  onChange={(e) =>
                                    updateRow(row.id, {
                                      venueMapUrl: e.target.value,
                                    })
                                  }
                                  placeholder="Link / iframe Maps..."
                                  className="w-36 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                                />
                                {normalizeGoogleMapUrl(row.venueMapUrl) && (
                                  <a
                                    href={normalizeGoogleMapUrl(row.venueMapUrl)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-[10px] text-sky-400 hover:text-sky-300 mt-0.5"
                                  >
                                    <ExternalLink className="w-3 h-3" />
                                    Mở Google Map
                                  </a>
                                )}
                              </>
                            ) : (
                              <span className="text-[#A3ABB3] text-[11px]">—</span>
                            )}
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={row.venueStatus}
                              onChange={(e) => updateRow(row.id, { venueStatus: e.target.value })}
                              className={`w-28 border border-[#343434] px-2 py-1 font-semibold ${
                                row.discipline !== 'football'
                                  ? 'bg-[#0F1923] text-[#F9F9F9]'
                                  : row.venueName?.trim() || !/chưa đặt/i.test(row.venueStatus || '')
                                  ? 'bg-emerald-950/70 text-emerald-300'
                                  : 'bg-amber-950/70 text-amber-300'
                              }`}
                            />
                          </td>
                        </>
                      )}
                      {isEsportsView && (
                        <td className="p-2">
                          <input
                            type="text"
                            value={row.venueStatus}
                            onChange={(e) => updateRow(row.id, { venueStatus: e.target.value })}
                            placeholder="Online / Hội trường..."
                            className="w-36 bg-[#0F1923] border border-[#343434] px-2 py-1 text-[#F9F9F9]"
                          />
                        </td>
                      )}
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => updateRow(row.id, { visible: !row.visible })}
                          title={row.visible ? 'Đang hiện trên web' : 'Đang ẩn trên web'}
                          className={`p-1.5 cursor-pointer ${
                            row.visible ? 'text-emerald-400' : 'text-[#A3ABB3]'
                          }`}
                        >
                          {row.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                        </button>
                      </td>
                      <td className="p-2 text-center">
                        <Link
                          to={
                            row.discipline === 'football'
                              ? `/football?team1=${encodeURIComponent(row.team1)}&team2=${encodeURIComponent(row.team2)}&code=${encodeURIComponent(row.linkedMatchCode || resolved.linkedCode || '')}&group=${encodeURIComponent(row.groupName || resolved.groupName || '')}`
                              : row.discipline === 'lq'
                              ? '/lq/control'
                              : '/valorant/control'
                          }
                          className="inline-block px-2 py-1 bg-[#0F1923] border border-[#343434] hover:border-[#FF4655] text-[10px] font-bold uppercase text-[#F9F9F9] whitespace-nowrap transition"
                        >
                          {row.discipline === 'football' ? 'Biên bản' : 'Ban/Pick'}
                        </Link>
                      </td>
                      <td className="p-2 text-right">
                        <button
                          type="button"
                          onClick={() => deleteRow(row.id)}
                          title="Xóa trận"
                          className="p-1.5 text-red-400 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

/* ==================== 18. NHẬP KẾT QUẢ (/quan-tri/ket-qua) ==================== */
export function AdminResultsPage() {
  const { tournament, history, saveMatchResult, undoLastResult } = useHydratedLeague();
  const [filter, setFilter] = useState<'pending' | 'done' | 'special'>('pending');
  const [selectedMatchId, setSelectedMatchId] = useState<string>('');
  const [homeGoals, setHomeGoals] = useState(0);
  const [awayGoals, setAwayGoals] = useState(0);

  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );

  const filteredMatches = useMemo(() => {
    const all = tournament?.matches || [];
    if (filter === 'done') return all.filter((m) => isMatchCompleted(m));
    if (filter === 'special') {
      return all.filter((m) => m.status === 'postponed' || m.status === 'forfeit');
    }
    return all.filter((m) => !isMatchCompleted(m));
  }, [tournament, filter]);

  const activeMatch =
    (tournament?.matches || []).find((m) => m.id === selectedMatchId) ||
    filteredMatches[0] ||
    tournament?.matches[0];

  useEffect(() => {
    if (activeMatch) {
      setHomeGoals(activeMatch.score?.home ?? 0);
      setAwayGoals(activeMatch.score?.away ?? 0);
    }
  }, [activeMatch?.id]);

  const homeTeam = activeMatch?.homeTeamId ? teamById.get(activeMatch.homeTeamId) : null;
  const awayTeam = activeMatch?.awayTeamId ? teamById.get(activeMatch.awayTeamId) : null;

  const handleSave = (status: 'finished' | 'postponed' | 'forfeit' | 'scheduled') => {
    if (!activeMatch) return;
    saveMatchResult(
      activeMatch.id,
      {
        ...activeMatch,
        status,
        score:
          status === 'scheduled' || status === 'postponed'
            ? { home: null, away: null }
            : { home: homeGoals, away: awayGoals },
      },
      'Ban Tổ Chức'
    );
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC / NHẬP KẾT QUẢ
          </div>
          <h1 className="font-anton text-[40px] sm:text-[48px] leading-[1.05] uppercase text-[#F9F9F9] mt-1">
            NHẬP KẾT QUẢ
          </h1>
          <p className="text-[15px] text-[#A3ABB3] mt-1">
            Cập nhật tỷ số, trạng thái đặc biệt và lịch sử thay đổi.
          </p>
        </div>

        {/* Result toolbar */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'pending' as const, label: 'CHỜ NHẬP KẾT QUẢ' },
            { id: 'done' as const, label: 'ĐÃ HOÀN TẤT' },
            { id: 'special' as const, label: 'TRẠNG THÁI ĐẶC BIỆT' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-4 py-2.5 text-[12px] font-bold uppercase border cursor-pointer ${
                filter === t.id
                  ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                  : 'bg-[#0F1923] border-[#343434] text-[#F9F9F9]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Results table */}
        <div className="space-y-3">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            DANH SÁCH TRẬN ({filteredMatches.length})
          </h2>

          <div className="border border-[#343434] overflow-x-auto">
            <table className="w-full min-w-[540px] text-left border-collapse">
              <thead>
                <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  <th className="px-4 py-3">TRẬN / THỜI GIAN</th>
                  <th className="px-4 py-3">TỶ SỐ</th>
                  <th className="px-4 py-3 text-right">TRẠNG THÁI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#343434] text-[14px]">
                {filteredMatches.slice(0, 12).map((m) => {
                  const h = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
                  const a = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
                  const selected = activeMatch?.id === m.id;
                  return (
                    <tr
                      key={m.id}
                      onClick={() => setSelectedMatchId(m.id)}
                      className={`cursor-pointer transition ${
                        selected ? 'bg-[#2A3948]' : 'bg-[#212E3B] hover:bg-[#2A3948]'
                      }`}
                    >
                      <td className="px-4 py-3.5 text-[#F9F9F9]">
                        {h?.shortName || formatTeamSource(m.homeSource)} —{' '}
                        {a?.shortName || formatTeamSource(m.awaySource)} · {m.date || m.code}
                      </td>
                      <td className="px-4 py-3.5 font-semibold tabular-nums text-[#F9F9F9]">
                        {isMatchCompleted(m) || m.status === 'live'
                          ? `${m.score?.home ?? 0} : ${m.score?.away ?? 0}`
                          : '— : —'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <div className="inline-flex items-center gap-3">
                          <span className="text-[#A3ABB3]">
                            {m.status === 'finished'
                              ? 'Đã xác nhận'
                              : m.status === 'live'
                              ? 'Đang diễn ra'
                              : m.status === 'postponed'
                              ? 'Tạm hoãn'
                              : m.status === 'forfeit'
                              ? 'Xử thua'
                              : 'Sắp diễn ra'}
                          </span>
                          <Link
                            to={`/football?matchId=${m.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="px-2.5 py-1 bg-[#0F1923] border border-[#343434] hover:border-[#FF4655] text-[11px] font-bold uppercase text-[#F9F9F9] whitespace-nowrap transition"
                          >
                            Lập biên bản
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Quick result entry */}
        {activeMatch && (
          <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                NHẬP NHANH KẾT QUẢ
              </h2>
              <Link
                to={`/football?matchId=${activeMatch.id}`}
                className="pub-btn-secondary px-3.5 py-2 text-xs"
              >
                MỞ BIÊN BẢN ĐÃ ĐIỀN CẦU THỦ →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                  TRẬN ĐẤU
                </div>
                <div className="bg-[#0F1923] border border-[#343434] px-3.5 py-2.5 text-[#F9F9F9] font-semibold">
                  {homeTeam?.shortName || formatTeamSource(activeMatch.homeSource)} —{' '}
                  {awayTeam?.shortName || formatTeamSource(activeMatch.awaySource)}
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                  TỶ SỐ {homeTeam?.shortName || 'ĐỘI NHÀ'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={homeGoals}
                  onChange={(e) => setHomeGoals(Number(e.target.value))}
                  className="w-full bg-[#1A242E] border border-[#343434] px-3.5 py-2.5 text-[#F9F9F9] tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                  TỶ SỐ {awayTeam?.shortName || 'ĐỘI KHÁCH'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={awayGoals}
                  onChange={(e) => setAwayGoals(Number(e.target.value))}
                  className="w-full bg-[#1A242E] border border-[#343434] px-3.5 py-2.5 text-[#F9F9F9] tabular-nums"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => handleSave('finished')}
                className="pub-btn-primary"
              >
                LƯU KẾT QUẢ
              </button>
              <button
                type="button"
                onClick={() => handleSave('postponed')}
                className="pub-btn-secondary"
              >
                TẠM HOÃN
              </button>
              <button
                type="button"
                onClick={() => handleSave('forfeit')}
                className="pub-btn-secondary"
              >
                XỬ THUA
              </button>
              <button
                type="button"
                disabled={history.length === 0}
                onClick={undoLastResult}
                className="pub-btn-secondary disabled:opacity-40"
              >
                HOÀN TÁC
              </button>
              <Link
                to={`/football?matchId=${activeMatch.id}`}
                className="pub-btn-secondary ml-auto"
              >
                LẬP BIÊN BẢN →
              </Link>
            </div>

            {history[0] && (
              <div className="text-[13px] text-[#A3ABB3]">
                Lịch sử gần nhất: {history[0].action} · {history[0].actor}
              </div>
            )}
          </div>
        )}

        {/* Special result states */}
        <div className="bg-[#0F1923] border border-[#343434] p-5 space-y-1">
          <h3 className="font-anton text-[22px] uppercase text-[#F9F9F9]">
            TRẠNG THÁI ĐẶC BIỆT
          </h3>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
            TẠM HOÃN / XỬ THUA / HỦY KẾT QUẢ
          </div>
          <p className="text-[13px] text-[#A3ABB3]">
            Mọi thay đổi được ghi vào lịch sử điều chỉnh và có thể hoàn tác.
          </p>
        </div>
      </div>
    </AdminShell>
  );
}

/* ==================== 19. BẢNG XẾP HẠNG & NHÁNH ĐẤU (/quan-tri/xep-hang) ==================== */
export function AdminStandingsPage() {
  const { tournament, confirmQualifiersAndBuildKnockout } = useHydratedLeague();
  const [tab, setTab] = useState<'standings' | 'bracket'>('standings');
  const [selectedGroup, setSelectedGroup] = useState('A');

  const groupStage = tournament?.stages.find((s) => s.type === 'group');
  const koStage = tournament?.stages.find((s) => s.type === 'knockout');

  const groups = useMemo(() => {
    const set = new Set<string>();
    (tournament?.teams || []).forEach((t) => {
      if (t.groupId) set.add(t.groupId);
    });
    return set.size > 0 ? Array.from(set).sort() : ['A', 'B'];
  }, [tournament]);

  const rows = useMemo(() => {
    if (!tournament) return [];
    const teamIds = tournament.teams
      .filter((t) => !t.groupId || t.groupId === selectedGroup)
      .map((t) => t.id);
    return calculateStandings({
      teamIds,
      teams: tournament.teams,
      matches: tournament.matches,
      rules: tournament.rules,
      groupId: selectedGroup,
    });
  }, [tournament, selectedGroup]);

  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );

  const koMatches = useMemo(
    () => (tournament?.matches || []).filter((m) => koStage && m.stageId === koStage.id),
    [tournament, koStage]
  );

  const handleConfirmQualifiers = () => {
    if (!groupStage || !koStage) return;
    confirmQualifiersAndBuildKnockout(groupStage.id, koStage.id);
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC / XẾP HẠNG &amp; NHÁNH
          </div>
          <h1 className="font-anton text-[40px] sm:text-[48px] leading-[1.05] uppercase text-[#F9F9F9] mt-1">
            BẢNG XẾP HẠNG &amp; NHÁNH ĐẤU
          </h1>
          <p className="text-[15px] text-[#A3ABB3] mt-1">
            Kiểm tra bảng tính tự động và xác nhận đội đi tiếp.
          </p>
        </div>

        {/* Standings tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('standings')}
            className={`px-4 py-2.5 text-[12px] font-bold uppercase border cursor-pointer ${
              tab === 'standings'
                ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                : 'bg-[#0F1923] border-[#343434] text-[#F9F9F9]'
            }`}
          >
            BẢNG XẾP HẠNG
          </button>
          <button
            type="button"
            onClick={() => setTab('bracket')}
            className={`px-4 py-2.5 text-[12px] font-bold uppercase border cursor-pointer ${
              tab === 'bracket'
                ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                : 'bg-[#0F1923] border-[#343434] text-[#F9F9F9]'
            }`}
          >
            NHÁNH ĐẤU
          </button>
          {groups.map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setSelectedGroup(g)}
              className={`px-4 py-2.5 text-[12px] font-bold uppercase border cursor-pointer ${
                selectedGroup === g
                  ? 'bg-[#212E3B] border-[#FF4655] text-[#F9F9F9]'
                  : 'bg-[#0F1923] border-[#343434] text-[#A3ABB3]'
              }`}
            >
              BÓNG ĐÁ · BẢNG {g}
            </button>
          ))}
        </div>

        {/* Computed standings */}
        {tab === 'standings' && (
          <div className="space-y-4">
            <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
              BẢNG TÍNH TỰ ĐỘNG · BẢNG {selectedGroup}
            </h2>
            <div className="border border-[#343434] overflow-x-auto">
              <table className="w-full min-w-[540px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                    <th className="px-4 py-3">HẠNG / ĐỘI</th>
                    <th className="px-4 py-3">TR</th>
                    <th className="px-4 py-3">HS</th>
                    <th className="px-4 py-3 text-right">ĐIỂM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#343434] text-[14px]">
                  {rows.map((r) => {
                    const t = teamById.get(r.teamId);
                    return (
                      <tr key={r.teamId} className="bg-[#212E3B]">
                        <td className="px-4 py-3.5 font-semibold text-[#F9F9F9]">
                          {String(r.rank).padStart(2, '0')} · {t?.name || r.teamId}
                        </td>
                        <td className="px-4 py-3.5 tabular-nums text-[#F9F9F9]">{r.played}</td>
                        <td className="px-4 py-3.5 tabular-nums text-[#F9F9F9]">
                          {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold tabular-nums text-[#F9F9F9]">
                          {r.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Qualification control */}
        <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-3">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            XÁC NHẬN ĐỘI ĐI TIẾP
          </h2>
          <p className="text-[14px] text-[#A3ABB3]">
            Đội đứng đầu mỗi bảng vào vòng loại trực tiếp. Bấm xác nhận để tự động điền đội vào nhánh đấu.
          </p>
          <button
            type="button"
            disabled={!groupStage || !koStage}
            onClick={handleConfirmQualifiers}
            className="pub-btn-secondary disabled:opacity-40"
          >
            XÁC NHẬN ĐỘI ĐI TIẾP
          </button>
        </div>

        {/* Bracket admin */}
        <div className="space-y-3">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            NHÁNH LOẠI TRỰC TIẾP ({koMatches.length})
          </h2>
          <div className="border border-[#343434] overflow-x-auto">
            <table className="w-full min-w-[540px] text-left border-collapse">
              <thead>
                <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  <th className="px-4 py-3">TRẬN</th>
                  <th className="px-4 py-3">ĐỘI A</th>
                  <th className="px-4 py-3">ĐỘI B</th>
                  <th className="px-4 py-3 text-right">THAO TÁC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#343434] text-[14px]">
                {koMatches.length === 0 ? (
                  <tr className="bg-[#212E3B]">
                    <td colSpan={4} className="px-4 py-6 text-center text-[#A3ABB3]">
                      Chưa tạo nhánh loại trực tiếp.
                    </td>
                  </tr>
                ) : (
                  koMatches.map((m) => {
                    const h = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
                    const a = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
                    return (
                      <tr key={m.id} className="bg-[#212E3B]">
                        <td className="px-4 py-3.5 font-semibold text-[#F9F9F9]">{m.code}</td>
                        <td className="px-4 py-3.5 text-[#F9F9F9]">
                          {h?.name || formatTeamSource(m.homeSource)}
                        </td>
                        <td className="px-4 py-3.5 text-[#F9F9F9]">
                          {a?.name || formatTeamSource(m.awaySource)}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <Link
                            to="/quan-tri/ket-qua"
                            className="text-[12px] font-bold uppercase text-[#FF4655] hover:underline"
                          >
                            Nhập kết quả
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

/* ==================== 20. PHÁT SÓNG & LỚP PHỦ (/quan-tri/phat-song) ==================== */
export function AdminBroadcastPage() {
  const { reload } = usePublicHubData();
  const [bgMode, setBgMode] = useState<'dark' | 'transparent' | 'chroma'>('transparent');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [syncedAt, setSyncedAt] = useState<string>('Vừa đồng bộ');

  const overlays = [
    { name: 'Tỷ số trực tiếp', source: 'Scorebug Bóng đá', path: '/overlay/scorebug' },
    { name: 'Lịch thi đấu', source: 'Tất cả bộ môn', path: '/lq/overlay/schedule' },
    { name: 'Bảng xếp hạng', source: 'Bóng đá · Vòng bảng', path: '/overlay/standings' },
    { name: 'Nhánh đấu', source: 'Loại trực tiếp', path: '/overlay/bracket' },
    { name: 'Màn hình chờ', source: 'Kênh phát sóng', path: '/overlay/starting' },
    { name: 'Ban/Pick Liên Quân', source: 'Đấu trường Liên Quân', path: '/lq/overlay' },
    { name: 'Veto Valorant', source: 'Map Veto Valorant', path: '/valorant/overlay' },
  ];

  const withBg = (path: string) =>
    bgMode === 'transparent' ? path : `${path}?bg=${bgMode}`;

  const handleCopy = (path: string) => {
    const url = `${window.location.origin}${withBg(path)}`;
    navigator.clipboard.writeText(url);
    setCopiedPath(path);
    window.setTimeout(() => setCopiedPath(null), 1800);
  };

  const handleSync = async () => {
    await reload();
    setSyncedAt(new Date().toLocaleTimeString('vi-VN'));
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC / PHÁT SÓNG
          </div>
          <h1 className="font-anton text-[40px] sm:text-[48px] leading-[1.05] uppercase text-[#F9F9F9] mt-1">
            PHÁT SÓNG &amp; LỚP PHỦ
          </h1>
          <p className="text-[15px] text-[#A3ABB3] mt-1">
            Quản lý lớp phủ OBS, đường dẫn và trạng thái đồng bộ.
          </p>
        </div>

        {/* Broadcast toolbar */}
        <div className="flex flex-wrap items-center gap-3">
          <Link to="/overlays" className="pub-btn-secondary">
            ☰ DANH MỤC LỚP PHỦ
          </Link>
          <button
            type="button"
            onClick={handleSync}
            className="pub-btn-primary inline-flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" /> ĐỒNG BỘ NGAY
          </button>
          <span className="bg-[#0F1923] border border-[#343434] px-3.5 py-2.5 text-[12px] font-bold uppercase tracking-[0.08em] text-[#3FB68B]">
            ● ĐÃ ĐỒNG BỘ
          </span>
          <Link to="/broadcast/control" className="pub-btn-secondary ml-auto">
            ĐIỀU KHIỂN PHÁT SÓNG →
          </Link>
        </div>

        {/* Overlay table */}
        <div className="space-y-3">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            CÁC LỚP PHỦ PHÁT SÓNG
          </h2>

          <div className="border border-[#343434] overflow-x-auto">
            <table className="w-full min-w-[600px] text-left border-collapse">
              <thead>
                <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                  <th className="px-4 py-3">LỚP PHỦ</th>
                  <th className="px-4 py-3">TRẬN / NGUỒN</th>
                  <th className="px-4 py-3 text-right">THAO TÁC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#343434] text-[14px]">
                {overlays.map((ov) => (
                  <tr key={ov.path} className="bg-[#212E3B]">
                    <td className="px-4 py-3.5 font-semibold text-[#F9F9F9]">{ov.name}</td>
                    <td className="px-4 py-3.5 text-[#A3ABB3]">{ov.source}</td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-3 text-[12px] font-bold uppercase">
                        <a
                          href={withBg(ov.path)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#F9F9F9] hover:text-[#FF4655] inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Mở
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopy(ov.path)}
                          className="text-[#A3ABB3] hover:text-[#F9F9F9] inline-flex items-center gap-1 cursor-pointer"
                        >
                          {copiedPath === ov.path ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#3FB68B]" /> Đã chép
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" /> Sao chép
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Background selection */}
        <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-4">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            NỀN NHANH
          </h2>
          <div className="flex flex-wrap gap-3">
            {[
              { id: 'dark' as const, label: 'TỐI' },
              { id: 'transparent' as const, label: 'TRONG SUỐT' },
              { id: 'chroma' as const, label: 'XANH PHÔNG' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setBgMode(opt.id)}
                className={`px-4 py-2.5 text-[12px] font-bold uppercase border cursor-pointer ${
                  bgMode === opt.id
                    ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                    : 'bg-[#0F1923] border-[#343434] text-[#F9F9F9]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <div className="text-[13px] text-[#A3ABB3]">
            Cập nhật gần nhất: {syncedAt}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}

/* ==================== 21. GIAO DIỆN GIẢI (/quan-tri/giao-dien) ==================== */
export function AdminThemePage() {
  const theme = useThemeStore();
  const [footballTitle, setFootballTitle] = useState(theme.tournamentName || 'FIT CUP S3');
  const [esportsTitle, setEsportsTitle] = useState(theme.organizerLabel || 'FIT ESPORT S2');
  const [primaryColor, setPrimaryColor] = useState(theme.primaryColor || '#FF4655');
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    if (!theme.hydrated) theme.hydrate();
  }, [theme.hydrated]);

  useEffect(() => {
    if (theme.hydrated) {
      setFootballTitle(theme.tournamentName || 'FIT CUP S3');
      setEsportsTitle(theme.organizerLabel || 'FIT ESPORT S2');
      setPrimaryColor(theme.primaryColor || '#FF4655');
    }
  }, [theme.hydrated, theme.tournamentName, theme.organizerLabel, theme.primaryColor]);

  const handleSave = () => {
    theme.updateTheme({
      tournamentName: footballTitle,
      organizerLabel: esportsTitle,
      primaryColor,
    });
    setSavedMsg(true);
    window.setTimeout(() => setSavedMsg(false), 2000);
  };

  const bgTypes: { id: ThemeBgType; label: string }[] = [
    { id: 'image', label: 'HÌNH ẢNH' },
    { id: 'video', label: 'VIDEO' },
    { id: 'gradient', label: 'CHUYỂN SẮC' },
    { id: 'transparent', label: 'TRONG SUỐT' },
    { id: 'chroma', label: 'XANH PHÔNG' },
  ];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC / GIAO DIỆN GIẢI
          </div>
          <h1 className="font-anton text-[40px] sm:text-[48px] leading-[1.05] uppercase text-[#F9F9F9] mt-1">
            GIAO DIỆN GIẢI
          </h1>
          <p className="text-[15px] text-[#A3ABB3] mt-1">
            Điều chỉnh nhận diện và xem trước giao diện giải.
          </p>
        </div>

        {/* Appearance editor */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
          <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-5">
            <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
              NHẬN DIỆN GIẢI
            </h2>

            <div className="space-y-4 text-[13px]">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                  TÊN GIẢI BÓNG ĐÁ
                </label>
                <input
                  type="text"
                  value={footballTitle}
                  onChange={(e) => setFootballTitle(e.target.value)}
                  className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                  TÊN GIẢI THỂ THAO ĐIỆN TỬ / ĐƠN VỊ
                </label>
                <input
                  type="text"
                  value={esportsTitle}
                  onChange={(e) => setEsportsTitle(e.target.value)}
                  className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
                  MÀU CHỦ ĐẠO
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="h-10 w-14 bg-[#0F1923] border border-[#343434] p-1 cursor-pointer"
                  />
                  <input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="flex-1 bg-[#0F1923] border border-[#343434] px-3.5 py-2 text-[#F9F9F9] uppercase"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link to="/theme" className="pub-btn-secondary">
                TẢI BIỂU TRƯNG &amp; NỀN CHI TIẾT
              </Link>
              <button type="button" onClick={handleSave} className="pub-btn-primary">
                {savedMsg ? 'ĐÃ LƯU THAY ĐỔI' : 'LƯU THAY ĐỔI'}
              </button>
            </div>
          </div>

          {/* Live preview */}
          <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-4">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
              XEM TRƯỚC TRỰC TIẾP
            </div>
            <div className="font-anton text-[32px] leading-none uppercase text-[#F9F9F9]">
              {footballTitle || 'FIT CUP S3'}
            </div>
            <div className="text-[13px] text-[#A3ABB3]">{esportsTitle}</div>
            <div className="text-[13px] text-[#F9F9F9]">22/11/2026 — 07/01/2027</div>
            <span
              className="inline-block px-3 py-1 text-[11px] font-bold uppercase tracking-[0.08em] text-[#0F1923]"
              style={{ backgroundColor: primaryColor }}
            >
              TRỰC TIẾP
            </span>
          </div>
        </div>

        {/* Background library */}
        <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-4">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            THƯ VIỆN NỀN
          </h2>
          <div className="flex flex-wrap gap-2">
            {bgTypes.map((bg) => (
              <button
                key={bg.id}
                type="button"
                onClick={() => theme.updateBackground({ bgType: bg.id })}
                className={`px-3.5 py-2 text-[11px] font-bold uppercase border cursor-pointer ${
                  theme.background.bgType === bg.id
                    ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                    : 'bg-[#1A242E] border-[#343434] text-[#F9F9F9]'
                }`}
              >
                {bg.label}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-[#A3ABB3]">
            Chọn nền cho trang giải và lớp phủ; bản xem trước cập nhật theo lựa chọn.
          </p>
        </div>
      </div>
    </AdminShell>
  );
}

/* ==================== 22. CÀI ĐẶT & PHÂN QUYỀN (/quan-tri/cai-dat) ==================== */
export function AdminSettingsPage() {
  const [tab, setTab] = useState<'accounts' | 'roles' | 'pin'>('accounts');
  const { hubConfig, reload } = usePublicHubData();
  const [winPts, setWinPts] = useState<number>(hubConfig.esportsScoring?.win ?? 3);
  const [drawPts, setDrawPts] = useState<number>(hubConfig.esportsScoring?.draw ?? 1);
  const [lossPts, setLossPts] = useState<number>(hubConfig.esportsScoring?.loss ?? 0);
  const [savingPts, setSavingPts] = useState(false);
  const [ptsMsg, setPtsMsg] = useState<string | null>(null);

  useEffect(() => {
    setWinPts(hubConfig.esportsScoring?.win ?? 3);
    setDrawPts(hubConfig.esportsScoring?.draw ?? 1);
    setLossPts(hubConfig.esportsScoring?.loss ?? 0);
  }, [hubConfig.esportsScoring?.win, hubConfig.esportsScoring?.draw, hubConfig.esportsScoring?.loss]);

  const handleSaveScoring = async () => {
    setSavingPts(true);
    setPtsMsg(null);
    const ok = await savePublicHubConfig({
      ...hubConfig,
      esportsScoring: { win: winPts, draw: drawPts, loss: lossPts },
    });
    await reload();
    setSavingPts(false);
    setPtsMsg(ok ? 'Đã lưu quy tắc tính điểm Esports!' : 'Lưu thất bại.');
  };

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC / CÀI ĐẶT
          </div>
          <h1 className="font-anton text-[40px] sm:text-[48px] leading-[1.05] uppercase text-[#F9F9F9] mt-1">
            CÀI ĐẶT &amp; PHÂN QUYỀN
          </h1>
          <p className="text-[15px] text-[#A3ABB3] mt-1">
            Quản lý tài khoản, vai trò và mã truy cập.
          </p>
        </div>

        {/* Settings tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'accounts' as const, label: 'TÀI KHOẢN' },
            { id: 'roles' as const, label: 'VAI TRÒ' },
            { id: 'pin' as const, label: 'MÃ PIN' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-4 py-2.5 text-[12px] font-bold uppercase border cursor-pointer ${
                tab === t.id
                  ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                  : 'bg-[#0F1923] border-[#343434] text-[#F9F9F9]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {(tab === 'accounts' || tab === 'roles') && (
          <>
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                  TÀI KHOẢN QUẢN TRỊ
                </h2>
                <Link to="/football/manage?tab=setup" className="pub-btn-secondary py-2 px-4 text-[11px]">
                  THIẾT LẬP GIẢI
                </Link>
              </div>

              <div className="border border-[#343434] overflow-x-auto">
                <table className="w-full min-w-[540px] text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                      <th className="px-4 py-3">TÀI KHOẢN</th>
                      <th className="px-4 py-3">VAI TRÒ</th>
                      <th className="px-4 py-3 text-right">TRẠNG THÁI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#343434] text-[14px]">
                    {[
                      { name: 'Ban Tổ Chức (PIN)', role: 'Ban tổ chức', status: 'Đang hoạt động' },
                      { name: 'Trần Hoàng Phúc', role: 'Trọng tài', status: 'Đang hoạt động' },
                      { name: 'Đội trưởng các đội', role: 'Đội trưởng', status: 'Đang hoạt động' },
                    ].map((acc) => (
                      <tr key={acc.name} className="bg-[#212E3B]">
                        <td className="px-4 py-3.5 font-semibold text-[#F9F9F9]">{acc.name}</td>
                        <td className="px-4 py-3.5 text-[#A3ABB3]">{acc.role}</td>
                        <td className="px-4 py-3.5 text-right text-[#3FB68B] font-semibold">
                          {acc.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Permissions matrix */}
            <div className="space-y-3">
              <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
                PHÂN QUYỀN
              </h2>
              <div className="border border-[#343434] overflow-x-auto">
                <table className="w-full min-w-[640px] text-left border-collapse">
                  <thead>
                    <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                      <th className="px-4 py-3">QUYỀN</th>
                      <th className="px-4 py-3">KHÁN GIẢ</th>
                      <th className="px-4 py-3">ĐỘI TRƯỞNG</th>
                      <th className="px-4 py-3">TRỌNG TÀI</th>
                      <th className="px-4 py-3">BAN TỔ CHỨC</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#343434] text-[14px]">
                    {[
                      ['Xem thông tin giải', 'Có', 'Có', 'Có', 'Có'],
                      ['Quản lý đội', 'Không', 'Đội của mình', 'Không', 'Có'],
                      ['Ghi kết quả', 'Không', 'Không', 'Trận được giao', 'Có'],
                      ['Cấu hình giải', 'Không', 'Không', 'Không', 'Có'],
                    ].map((row) => (
                      <tr key={row[0]} className="bg-[#212E3B]">
                        <td className="px-4 py-3.5 font-semibold text-[#F9F9F9]">{row[0]}</td>
                        <td className="px-4 py-3.5 text-[#A3ABB3]">{row[1]}</td>
                        <td className="px-4 py-3.5 text-[#A3ABB3]">{row[2]}</td>
                        <td className="px-4 py-3.5 text-[#A3ABB3]">{row[3]}</td>
                        <td className="px-4 py-3.5 text-[#3FB68B] font-semibold">{row[4]}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}

        {/* Esports Scoring settings */}
        <div className="bg-[#212E3B] border border-[#343434] p-6 space-y-4">
          <div>
            <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
              QUY TẮC TÍNH ĐIỂM BXH ESPORTS (VALORANT &amp; LIÊN QUÂN)
            </h2>
            <p className="text-[13px] text-[#A3ABB3] mt-1">
              Thay đổi điểm Thắng / Hòa / Thua áp dụng trực tiếp cho Bảng xếp hạng công khai (/bang-xep-hang).
            </p>
          </div>
          <div className="grid grid-cols-3 gap-4 max-w-md text-[13px]">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1">
                ĐIỂM THẮNG
              </label>
              <input
                type="number"
                value={winPts}
                onChange={(e) => setWinPts(Number(e.target.value))}
                className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2 text-[#F9F9F9] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1">
                ĐIỂM HÒA
              </label>
              <input
                type="number"
                value={drawPts}
                onChange={(e) => setDrawPts(Number(e.target.value))}
                className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2 text-[#F9F9F9] tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1">
                ĐIỂM THUA
              </label>
              <input
                type="number"
                value={lossPts}
                onChange={(e) => setLossPts(Number(e.target.value))}
                className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2 text-[#F9F9F9] tabular-nums"
              />
            </div>
          </div>
          {ptsMsg && (
            <div className="text-[13px] text-[#3FB68B]">{ptsMsg}</div>
          )}
          <button
            type="button"
            disabled={savingPts}
            onClick={handleSaveScoring}
            className="pub-btn-primary px-5 py-2.5 text-xs disabled:opacity-50"
          >
            {savingPts ? 'ĐANG LƯU...' : 'LƯU QUY TẮC ĐIỂM'}
          </button>
        </div>

        {/* Auth settings */}
        <div className="bg-[#0F1923] border border-[#343434] p-6 space-y-3">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            TÀI KHOẢN &amp; BẢO MẬT
          </h2>
          <p className="text-[14px] text-[#A3ABB3]">
            Yêu cầu đăng nhập tài khoản quản trị tại <span className="text-[#F9F9F9] font-semibold">/admin</span> trước khi chỉnh sửa dữ liệu giải đấu.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/admin" className="pub-btn-secondary">
              TRANG ĐĂNG NHẬP (/admin)
            </Link>
            <Link to="/football/manage?tab=setup" className="pub-btn-secondary">
              CẤU HÌNH GIẢI BÓNG ĐÁ →
            </Link>
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
