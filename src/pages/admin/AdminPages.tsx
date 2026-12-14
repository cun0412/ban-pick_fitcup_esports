import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, Plus, Search, Trash2, Upload, X } from 'lucide-react';
import { buildShortName } from '../../lib/teamUtils';
import AdminShell from '../../components/admin/AdminShell';
import BtcPublicSettingsPanel from '../../components/public/BtcPublicSettingsPanel';
import {
  deletePublicRegistration,
  fetchPublicRegistrations,
  submitPublicRegistration,
  updatePublicRegistrationStatus,
  usePublicHubData,
  type PublicRegistration,
} from '../../lib/publicHub';
import { formatTeamSource, isMatchCompleted } from '../../lib/football';

/* ==================== 14. TỔNG QUAN QUẢN TRỊ (/quan-tri) ==================== */
export function AdminOverviewPage() {
  const { tournament, esportsSchedule, reload } = usePublicHubData();
  const [registrations, setRegistrations] = useState<PublicRegistration[]>([]);

  useEffect(() => {
    fetchPublicRegistrations().then(setRegistrations);
  }, []);

  const footballMatches = tournament?.matches || [];
  const esportsMatches = esportsSchedule?.matches || [];
  const teamById = useMemo(
    () => new Map((tournament?.teams || []).map((t) => [t.id, t])),
    [tournament]
  );

  const pendingRegistrations = registrations.filter((r) => r.status === 'pending').length;
  const liveOrUpcoming =
    footballMatches.filter((m) => !isMatchCompleted(m)).length +
    esportsMatches.filter((m) => m.status !== 'done').length;
  const awaitingResult = footballMatches.filter(
    (m) => m.status === 'live' || (!isMatchCompleted(m) && Boolean(m.date))
  ).length;

  const todayRows = useMemo(() => {
    const f = footballMatches.slice(0, 4).map((m) => {
      const h = m.homeTeamId ? teamById.get(m.homeTeamId) : null;
      const a = m.awayTeamId ? teamById.get(m.awayTeamId) : null;
      return {
        id: m.id,
        timeDiscipline: `${m.time || '15:00'} · Bóng đá`,
        matchup: `${h?.shortName || formatTeamSource(m.homeSource)} ${
          isMatchCompleted(m) || m.status === 'live'
            ? `${m.score?.home ?? 0} : ${m.score?.away ?? 0}`
            : '—'
        } ${a?.shortName || formatTeamSource(m.awaySource)}`,
        status:
          m.status === 'live'
            ? 'Trực tiếp'
            : isMatchCompleted(m)
            ? 'Kết thúc'
            : 'Sắp diễn ra',
        to: `/football?matchId=${m.id}`,
      };
    });
    const e = esportsMatches.slice(0, 3).map((m) => {
      const isVal = esportsSchedule?.gameLabel?.toLowerCase().includes('valorant');
      return {
        id: m.id,
        timeDiscipline: `${m.boLabel || 'BO3'} · ${isVal ? 'Valorant' : 'Liên Quân'}`,
        matchup: `${m.teamAName} ${
          m.status === 'live' || m.status === 'done' ? `${m.scoreA} : ${m.scoreB}` : '—'
        } ${m.teamBName}`,
        status:
          m.status === 'live'
            ? 'Trực tiếp'
            : m.status === 'done'
            ? 'Kết thúc'
            : 'Sắp diễn ra',
        to: isVal ? '/valorant/control' : '/lq/control',
      };
    });
    return [...f, ...e].slice(0, 6);
  }, [footballMatches, esportsMatches, teamById]);

  return (
    <AdminShell>
      <div className="space-y-8">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC / TỔNG QUAN
          </div>
          <h1 className="font-anton text-[40px] sm:text-[48px] leading-[1.05] uppercase text-[#F9F9F9] mt-1">
            TỔNG QUAN QUẢN TRỊ
          </h1>
          <p className="text-[15px] text-[#A3ABB3] mt-1">
            Theo dõi công việc, duyệt đăng ký và điều hành trận đấu trong ngày.
          </p>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'TRẬN SẮP / ĐANG ĐẤU', value: String(liveOrUpcoming).padStart(2, '0') },
            { label: 'CHỜ KẾT QUẢ', value: String(awaitingResult).padStart(2, '0') },
            { label: 'ĐỘI CHỜ DUYỆT', value: String(pendingRegistrations).padStart(2, '0') },
            { label: 'ĐỘI ĐÃ DUYỆT', value: String(tournament?.teams.length || 0).padStart(2, '0') },
          ].map((m) => (
            <div key={m.label} className="bg-[#212E3B] border border-[#343434] p-5">
              <div className="font-anton text-[38px] leading-none text-[#F9F9F9] tabular-nums">
                {m.value}
              </div>
              <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mt-2">
                {m.label}
              </div>
            </div>
          ))}
        </div>

        {/* Quick actions */}
        <div className="flex flex-wrap gap-3">
          <Link to="/football/manage?tab=schedule" className="pub-btn-primary">
            XẾP LỊCH
          </Link>
          <Link to="/quan-tri/doi-tuyen" className="pub-btn-secondary">
            DUYỆT ĐĂNG KÝ
          </Link>
          <Link to="/football/manage?tab=results" className="pub-btn-secondary">
            NHẬP KẾT QUẢ
          </Link>
          <Link to="/lq/control" className="pub-btn-secondary">
            BAN/PICK LIÊN QUÂN
          </Link>
          <Link to="/valorant/control" className="pub-btn-secondary">
            VETO VALORANT
          </Link>
          <a href="#btc-public-settings" className="pub-btn-secondary">
            SỬA NỘI DUNG WEB
          </a>
        </div>

        {/* Today matches */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
              TRẬN ĐẤU HÔM NAY
            </h2>
            <Link to="/lich-dau" className="pub-btn-secondary py-2 px-4 text-[11px]">
              XEM TẤT CẢ
            </Link>
          </div>

          <div className="border border-[#343434] overflow-hidden">
            <div className="bg-[#0F1923] border-b border-[#343434] grid grid-cols-3 px-4 py-3 text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
              <div>GIỜ / BỘ MÔN</div>
              <div>TRẬN ĐẤU</div>
              <div className="text-right">TRẠNG THÁI</div>
            </div>
            {todayRows.length === 0 ? (
              <div className="bg-[#212E3B] px-4 py-6 text-[13px] text-[#A3ABB3]">
                Chưa có trận đấu nào.
              </div>
            ) : (
              <div className="divide-y divide-[#343434]">
                {todayRows.map((row) => (
                  <Link
                    key={row.id}
                    to={row.to}
                    className="bg-[#212E3B] hover:bg-[#2A3948] grid grid-cols-3 px-4 py-3.5 text-[14px] text-[#F9F9F9] transition items-center"
                  >
                    <div className="text-[#A3ABB3]">{row.timeDiscipline}</div>
                    <div className="font-semibold">{row.matchup}</div>
                    <div className="text-right text-[12px] font-bold uppercase text-[#F9F9F9]">
                      {row.status}
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Pending work */}
        <div className="space-y-3">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            CÔNG VIỆC CẦN XỬ LÝ
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Link
              to="/quan-tri/doi-tuyen"
              className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] p-5 space-y-1.5 transition"
            >
              <div className="pub-ui font-bold text-[16px] text-[#F9F9F9]">
                {String(pendingRegistrations).padStart(2, '0')} ĐỘI CHỜ DUYỆT
              </div>
              <div className="text-[14px] text-[#A3ABB3]">
                Kiểm tra danh sách tuyển thủ và thông tin đội đăng ký công khai.
              </div>
            </Link>

            <Link
              to="/trong-tai"
              className="bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] p-5 space-y-1.5 transition"
            >
              <div className="pub-ui font-bold text-[16px] text-[#F9F9F9]">
                ĐIỀU KHIỂN TRỌNG TÀI
              </div>
              <div className="text-[14px] text-[#A3ABB3]">
                Mở bảng điều khiển tỉ số trực tiếp và ghi nhận sự kiện trận đấu.
              </div>
            </Link>
          </div>
        </div>

        {/* Existing BTC Public Hub Settings Panel */}
        <div className="pt-4 border-t border-[#343434]">
          <BtcPublicSettingsPanel defaultOpen />
        </div>
      </div>
    </AdminShell>
  );
}

/* ==================== 15. QUẢN LÝ ĐỘI & TUYỂN THỦ (/quan-tri/doi-tuyen) ==================== */
export function AdminTeamsPage() {
  const { tournament, reload } = usePublicHubData();
  const [registrations, setRegistrations] = useState<PublicRegistration[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'pending'>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [showEsportsForm, setShowEsportsForm] = useState(false);
  const [esportsDisc, setEsportsDisc] = useState<'lq' | 'valorant'>('lq');
  const [teamName, setTeamName] = useState('');
  const [shortName, setShortName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [playersText, setPlayersText] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [savingEsports, setSavingEsports] = useState(false);
  const [esportsMsg, setEsportsMsg] = useState<string | null>(null);

  const loadRegs = async () => {
    const list = await fetchPublicRegistrations();
    setRegistrations(list);
  };

  useEffect(() => {
    loadRegs();
  }, []);

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    setBusyId(id);
    await updatePublicRegistrationStatus(id, status);
    await loadRegs();
    await reload();
    setBusyId(null);
  };

  const handleDeleteReg = async (id: string) => {
    setBusyId(id);
    await deletePublicRegistration(id);
    await loadRegs();
    await reload();
    setBusyId(null);
  };

  const makeShort = (name: string) => buildShortName(name);

  const handleAddEsportsTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim() || savingEsports) return;
    setSavingEsports(true);
    setEsportsMsg(null);
    const players = playersText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line, i) => {
        const [name, role] = line.split(/[|\t,]/).map((s) => s.trim());
        return {
          id: `p-${Date.now()}-${i}`,
          fullName: name,
          shirtNumber: i + 1,
          position: role || 'Tuyển thủ',
          isCaptain: i === 0,
        };
      });
    const res = await submitPublicRegistration({
      discipline: esportsDisc,
      teamName: teamName.trim(),
      shortName: (shortName.trim() || makeShort(teamName)).toUpperCase(),
      contactName: contactName.trim() || 'BTC',
      contactPhone: contactPhone.trim() || '—',
      players,
    });
    if (res.ok && res.registration) {
      await updatePublicRegistrationStatus(res.registration.id, 'approved');
      setTeamName('');
      setShortName('');
      setContactName('');
      setContactPhone('');
      setPlayersText('');
      setEsportsMsg(`Đã thêm và duyệt đội "${res.registration.teamName}"`);
      await loadRegs();
      await reload();
    } else {
      setEsportsMsg(res.error || 'Không thể thêm đội');
    }
    setSavingEsports(false);
  };

  const handleBulkImportEsports = async () => {
    const lines = bulkText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!lines.length || savingEsports) return;
    setSavingEsports(true);
    setEsportsMsg(null);
    let okCount = 0;
    for (const line of lines) {
      const sep = line.includes('\t') ? '\t' : ',';
      const cols = line.split(sep).map((c) => c.trim());
      const name = cols[0];
      if (!name) continue;
      const res = await submitPublicRegistration({
        discipline: esportsDisc,
        teamName: name,
        shortName: (cols[1] || makeShort(name)).toUpperCase(),
        contactName: cols[2] || 'BTC',
        contactPhone: cols[3] || '—',
        players: [],
      });
      if (res.ok && res.registration) {
        await updatePublicRegistrationStatus(res.registration.id, 'approved');
        okCount += 1;
      }
    }
    setBulkText('');
    setEsportsMsg(`Đã nhập và duyệt ${okCount}/${lines.length} đội`);
    await loadRegs();
    await reload();
    setSavingEsports(false);
  };

  const combinedRows = useMemo(() => {
    const regRows = registrations.map((r) => ({
      id: r.id,
      kind: 'registration' as const,
      teamLabel: `${r.teamName} · ${r.shortName}`,
      discipline:
        r.discipline === 'football'
          ? 'Bóng đá'
          : r.discipline === 'lq'
          ? 'Liên Quân'
          : 'Valorant',
      contact: `${r.contactName} · ${r.contactPhone}`,
      status: r.status,
      statusText:
        r.status === 'approved'
          ? 'Đã duyệt'
          : r.status === 'rejected'
          ? 'Từ chối'
          : 'Chờ duyệt',
    }));

    const teamRows = (tournament?.teams || []).map((t) => ({
      id: t.id,
      kind: 'team' as const,
      teamLabel: `${t.name} · ${t.shortName}`,
      discipline: 'Bóng đá',
      contact: `${t.contactName || 'BTC'} · ${t.contactPhone || '—'}`,
      status: 'approved' as const,
      statusText: 'Đã duyệt',
    }));

    const q = search.trim().toLowerCase();
    return [...regRows, ...teamRows].filter((row) => {
      if (statusFilter === 'approved' && row.status !== 'approved') return false;
      if (statusFilter === 'pending' && row.status !== 'pending') return false;
      if (q && !row.teamLabel.toLowerCase().includes(q) && !row.contact.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [registrations, tournament, search, statusFilter]);

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC / ĐỘI &amp; TUYỂN THỦ
          </div>
          <h1 className="font-anton text-[40px] sm:text-[48px] leading-[1.05] uppercase text-[#F9F9F9] mt-1">
            QUẢN LÝ ĐỘI &amp; TUYỂN THỦ
          </h1>
          <p className="text-[15px] text-[#A3ABB3] mt-1">
            Duyệt đăng ký, quản lý danh sách đội và tuyển thủ.
          </p>
        </div>

        {/* Team toolbar */}
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setShowEsportsForm((v) => !v)}
            className="pub-btn-primary inline-flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> THÊM / NHẬP ĐỘI LIÊN QUÂN &amp; VALORANT
          </button>
          <Link
            to="/football/manage?tab=teams"
            className="pub-btn-secondary inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> QUẢN LÝ ĐỘI BÓNG ĐÁ
          </Link>
          <Link
            to="/draw/control"
            className="pub-btn-secondary inline-flex items-center gap-2"
          >
            <Upload className="w-4 h-4" /> BỐC THĂM ESPORTS
          </Link>
          <Link
            to="/football/manage?tab=export"
            className="pub-btn-secondary inline-flex items-center gap-2"
          >
            <Download className="w-4 h-4" /> XUẤT DANH SÁCH
          </Link>
        </div>

        {showEsportsForm && (
          <div className="bg-[#0F1923] border border-[#343434] p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-anton text-[22px] uppercase text-[#F9F9F9]">
                  NHẬP ĐỘI ESPORTS (LIÊN QUÂN / VALORANT)
                </h2>
                <p className="text-[13px] text-[#A3ABB3]">
                  Đội thêm tại đây được duyệt ngay và hiển thị trên trang công khai (/doi-tuyen).
                </p>
              </div>
              <div className="flex gap-2">
                {(
                  [
                    { id: 'lq', label: 'Liên Quân Mobile' },
                    { id: 'valorant', label: 'Valorant' },
                  ] as const
                ).map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setEsportsDisc(d.id)}
                    className={`px-3.5 py-2 text-[11px] font-bold uppercase border cursor-pointer ${
                      esportsDisc === d.id
                        ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                        : 'bg-[#212E3B] border-[#343434] text-[#A3ABB3]'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            </div>

            {esportsMsg && (
              <div className="p-3 bg-[#212E3B] border border-[#3FB68B] text-[13px] text-[#3FB68B]">
                {esportsMsg}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <form onSubmit={handleAddEsportsTeam} className="space-y-3 bg-[#212E3B] border border-[#343434] p-4">
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                  THÊM 1 ĐỘI
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Tên đội *"
                    className="bg-[#0F1923] border border-[#343434] px-3 py-2 text-[13px] text-[#F9F9F9] outline-none focus:border-[#FF4655]"
                  />
                  <input
                    type="text"
                    value={shortName}
                    onChange={(e) => setShortName(e.target.value)}
                    placeholder="Viết tắt (VD: FCT)"
                    maxLength={5}
                    className="bg-[#0F1923] border border-[#343434] px-3 py-2 text-[13px] text-[#F9F9F9] outline-none focus:border-[#FF4655]"
                  />
                  <input
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Đội trưởng / Liên hệ"
                    className="bg-[#0F1923] border border-[#343434] px-3 py-2 text-[13px] text-[#F9F9F9] outline-none focus:border-[#FF4655]"
                  />
                  <input
                    type="text"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="SĐT liên hệ"
                    className="bg-[#0F1923] border border-[#343434] px-3 py-2 text-[13px] text-[#F9F9F9] outline-none focus:border-[#FF4655]"
                  />
                </div>
                <textarea
                  rows={3}
                  value={playersText}
                  onChange={(e) => setPlayersText(e.target.value)}
                  placeholder="Danh sách tuyển thủ (tuỳ chọn, mỗi dòng 1 người: Tên | Vị trí)"
                  className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2 text-[13px] text-[#F9F9F9] outline-none focus:border-[#FF4655]"
                />
                <button
                  type="submit"
                  disabled={savingEsports || !teamName.trim()}
                  className="pub-btn-primary px-4 py-2 text-xs disabled:opacity-50"
                >
                  {savingEsports ? 'ĐANG LƯU...' : 'LƯU ĐỘI'}
                </button>
              </form>

              <div className="space-y-3 bg-[#212E3B] border border-[#343434] p-4">
                <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
                  DÁN HÀNG LOẠT TỪ EXCEL / GOOGLE SHEETS
                </div>
                <textarea
                  rows={6}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={"Mỗi dòng 1 đội: Tên đội, Viết tắt, Đội trưởng, SĐT\nVD:\n5 Cái Tôi, 5CT, Nguyễn Văn A, 0912345678\nHam Esport, HAM, Trần Văn B, 0987654321"}
                  className="w-full bg-[#0F1923] border border-[#343434] px-3 py-2 text-[13px] text-[#F9F9F9] outline-none focus:border-[#FF4655]"
                />
                <button
                  type="button"
                  disabled={savingEsports || !bulkText.trim()}
                  onClick={handleBulkImportEsports}
                  className="pub-btn-secondary px-4 py-2 text-xs disabled:opacity-50"
                >
                  {savingEsports ? 'ĐANG NHẬP...' : 'NHẬP HÀNG LOẠT'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Search */}
        <div className="space-y-1.5 max-w-md">
          <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            TÌM KIẾM
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-[#A3ABB3] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tên đội, mã đội hoặc liên hệ"
              className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none pl-10 pr-3.5 py-2.5 text-[14px] text-[#F9F9F9]"
            />
          </div>
        </div>

        {/* Section header + Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-anton text-[24px] uppercase text-[#F9F9F9]">
            DANH SÁCH ĐĂNG KÝ ({combinedRows.length})
          </h2>
          <div className="flex items-center gap-2">
            {[
              { id: 'all' as const, label: 'TẤT CẢ' },
              { id: 'pending' as const, label: 'CHỜ DUYỆT' },
              { id: 'approved' as const, label: 'ĐÃ DUYỆT' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3.5 py-2 text-[11px] font-bold uppercase border cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-[#FF4655] border-[#FF4655] text-[#0F1923]'
                    : 'bg-[#0F1923] border-[#343434] text-[#A3ABB3]'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* Team table */}
        <div className="border border-[#343434] overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="bg-[#0F1923] border-b border-[#343434] text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
                <th className="px-4 py-3">ĐỘI / MÃ</th>
                <th className="px-4 py-3">BỘ MÔN</th>
                <th className="px-4 py-3">THÔNG TIN LIÊN HỆ</th>
                <th className="px-4 py-3 text-right">TRẠNG THÁI</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#343434] text-[14px]">
              {combinedRows.length === 0 ? (
                <tr className="bg-[#212E3B]">
                  <td colSpan={4} className="px-4 py-8 text-center text-[#A3ABB3]">
                    Không có đội nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                combinedRows.map((row) => (
                  <tr key={`${row.kind}-${row.id}`} className="bg-[#212E3B] hover:bg-[#2A3948]">
                    <td className="px-4 py-3.5 font-semibold text-[#F9F9F9]">{row.teamLabel}</td>
                    <td className="px-4 py-3.5 text-[#A3ABB3]">{row.discipline}</td>
                    <td className="px-4 py-3.5 text-[#F9F9F9]">{row.contact}</td>
                    <td className="px-4 py-3.5 text-right">
                      {row.kind === 'registration' && row.status === 'pending' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => handleReview(row.id, 'approved')}
                            className="inline-flex items-center gap-1 bg-[#3FB68B] text-[#0F1923] px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer"
                          >
                            <Check className="w-3 h-3" /> DUYỆT
                          </button>
                          <button
                            type="button"
                            disabled={busyId === row.id}
                            onClick={() => handleReview(row.id, 'rejected')}
                            className="inline-flex items-center gap-1 bg-[#0F1923] border border-[#343434] text-[#FF6B77] px-2.5 py-1 text-[11px] font-bold uppercase cursor-pointer"
                          >
                            <X className="w-3 h-3" /> TỪ CHỐI
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2.5">
                          <span
                            className={`text-[12px] font-bold uppercase ${
                              row.status === 'approved'
                                ? 'text-[#3FB68B]'
                                : row.status === 'rejected'
                                ? 'text-[#FF6B77]'
                                : 'text-[#5AA9E6]'
                            }`}
                          >
                            {row.statusText}
                          </span>
                          {row.kind === 'registration' && (
                            <button
                              type="button"
                              disabled={busyId === row.id}
                              onClick={() => handleDeleteReg(row.id)}
                              title="Xóa đội này"
                              className="p-1 text-[#A3ABB3] hover:text-[#FF4655] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Privacy notice */}
        <div className="bg-[#0F1923] border border-[#343434] p-5 space-y-1">
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9]">
            THÔNG TIN CÁ NHÂN
          </div>
          <p className="text-[13px] text-[#A3ABB3]">
            Số điện thoại và mã sinh viên chỉ hiển thị với tài khoản ban tổ chức được phân quyền.
          </p>
        </div>

        {/* Approval actions */}
        <div className="bg-[#0F1923] border border-[#343434] p-5 space-y-1">
          <h3 className="font-anton text-[22px] uppercase text-[#F9F9F9]">
            DUYỆT ĐĂNG KÝ
          </h3>
          <p className="text-[13px] text-[#A3ABB3]">
            Chọn đội để xem chi tiết, chỉnh sửa danh sách và duyệt hoặc từ chối đăng ký.
          </p>
        </div>
      </div>
    </AdminShell>
  );
}
