import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ExternalLink, Plus, Radio, Save, Trash2, Users, X } from 'lucide-react';
import { fetchAppConfig } from '../../lib/api';
import {
  DEFAULT_PUBLIC_HUB_CONFIG,
  PUBLIC_HUB_CONFIG_KEY,
  deletePublicRegistration,
  fetchPublicRegistrations,
  savePublicHubConfig,
  toEmbedStreamUrl,
  updatePublicRegistrationStatus,
  type PublicHubConfig,
  type PublicRegistration,
  type TimelineStep,
} from '../../lib/publicHub';

export default function BtcPublicSettingsPanel({
  defaultOpen = false,
}: {
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [tab, setTab] = useState<'info' | 'timeline' | 'stream' | 'registrations'>('info');
  const [cfg, setCfg] = useState<PublicHubConfig>(DEFAULT_PUBLIC_HUB_CONFIG);
  const [regs, setRegs] = useState<PublicRegistration[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetchAppConfig<PublicHubConfig>(PUBLIC_HUB_CONFIG_KEY).then((saved) => {
      if (saved) setCfg({ ...DEFAULT_PUBLIC_HUB_CONFIG, ...saved });
    });
    fetchPublicRegistrations().then(setRegs);
  }, [open]);

  const handleSaveCfg = async () => {
    setSaving(true);
    const ok = await savePublicHubConfig(cfg);
    setSaving(false);
    setNotice(ok ? 'Đã lưu thay đổi lên website công khai.' : 'Lưu thất bại.');
    window.setTimeout(() => setNotice(null), 2500);
  };

  const handleStatus = async (id: string, status: 'approved' | 'rejected') => {
    const ok = await updatePublicRegistrationStatus(id, status);
    if (ok) {
      setRegs((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
    }
  };

  const handleDeleteReg = async (id: string) => {
    const ok = await deletePublicRegistration(id);
    if (ok) setRegs((prev) => prev.filter((r) => r.id !== id));
  };

  const updateTimelineStep = (idx: number, patch: Partial<TimelineStep>) => {
    setCfg((prev) => ({
      ...prev,
      timeline: prev.timeline.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    }));
  };

  const addTimelineStep = () => {
    setCfg((prev) => ({
      ...prev,
      timeline: [
        ...prev.timeline,
        {
          id: `step-${Date.now()}`,
          title: 'VÒNG MỚI',
          dateLabel: 'Chưa xác định',
          status: 'upcoming',
          description: '',
        },
      ],
    }));
  };

  const removeTimelineStep = (idx: number) => {
    setCfg((prev) => ({
      ...prev,
      timeline: prev.timeline.filter((_, i) => i !== idx),
    }));
  };

  const inputCls =
    'w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[13px] text-[#F9F9F9]';
  const labelCls =
    'block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5';

  return (
    <div id="btc-public-settings" className="bg-[#212E3B] border border-[#343434] p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#FF4655]">
            QUẢN LÝ NỘI DUNG WEBSITE CÔNG KHAI
          </div>
          <h2 className="font-anton text-[26px] uppercase text-[#F9F9F9] mt-0.5">
            CHỈNH SỬA THÔNG TIN TRANG WEB
          </h2>
          <p className="text-[13px] text-[#A3ABB3]">
            Chỉnh sửa tiêu đề, mô tả trang chủ, thông tin giải, lộ trình, liên hệ, link Livestream và duyệt đội đăng ký.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/" className="pub-btn-secondary inline-flex items-center gap-1.5 py-2.5 px-4 text-[11px]">
            <ExternalLink className="w-3.5 h-3.5" /> XEM TRANG CÔNG KHAI
          </Link>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="pub-btn-primary inline-flex items-center gap-1.5 py-2.5 px-4 text-[11px]"
          >
            <Radio className="w-3.5 h-3.5" />
            {open ? 'THU GỌN' : 'MỞ TRÌNH CHỈNH SỬA'}
          </button>
        </div>
      </div>

      {open && (
        <div className="pt-4 border-t border-[#343434] space-y-5">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'info' as const, label: 'Trang chủ & Thông tin giải' },
              { id: 'timeline' as const, label: `Lộ trình (${cfg.timeline.length})` },
              { id: 'stream' as const, label: 'Livestream (/phat-song)' },
              {
                id: 'registrations' as const,
                label: `Duyệt đăng ký (${regs.filter((r) => r.status === 'pending').length})`,
              },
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

          {notice && (
            <div className="px-4 py-2.5 bg-emerald-500/15 border border-emerald-500/40 text-[13px] text-emerald-300">
              {notice}
            </div>
          )}

          {tab === 'info' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Tên góc trái Navbar</label>
                <input
                  type="text"
                  value={cfg.brandTitle ?? 'FIT CUP S3'}
                  onChange={(e) => setCfg({ ...cfg, brandTitle: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Câu phụ dưới tên góc trái</label>
                <input
                  type="text"
                  value={cfg.brandSubtitle ?? 'LIÊN CHI ĐOÀN KHOA CNTT - ĐH KINH TẾ QUỐC DÂN'}
                  onChange={(e) => setCfg({ ...cfg, brandSubtitle: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Logo giải đấu (URL hoặc tải ảnh lên)</label>
                <div className="flex flex-wrap items-center gap-3">
                  {cfg.brandLogoUrl && (
                    <img
                      src={cfg.brandLogoUrl}
                      alt="Logo giải đấu"
                      className="w-10 h-10 object-contain bg-[#0F1923] border border-[#343434] p-1 shrink-0"
                    />
                  )}
                  <input
                    type="text"
                    value={cfg.brandLogoUrl ?? ''}
                    onChange={(e) => setCfg({ ...cfg, brandLogoUrl: e.target.value })}
                    placeholder="/ava.png hoặc https://..."
                    className={`${inputCls} flex-1 min-w-[200px]`}
                  />
                  <label className="px-3 py-2 bg-[#212E3B] border border-[#343434] hover:border-[#FF4655] text-xs font-bold text-[#F9F9F9] cursor-pointer shrink-0">
                    TẢI ẢNH LOGO
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === 'string') {
                            setCfg({ ...cfg, brandLogoUrl: reader.result });
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className={labelCls}>Tên giải đấu (Trang chủ)</label>
                <input
                  type="text"
                  value={cfg.tournamentTitle}
                  onChange={(e) => setCfg({ ...cfg, tournamentTitle: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Nhãn mùa giải (Eyebrow trang chủ)</label>
                <input
                  type="text"
                  value={cfg.seasonBadge}
                  onChange={(e) => setCfg({ ...cfg, seasonBadge: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Tiêu đề lớn Hero (Trang chủ)</label>
                <textarea
                  rows={2}
                  value={cfg.heroHeadline}
                  onChange={(e) => setCfg({ ...cfg, heroHeadline: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Đoạn giới thiệu Hero (Trang chủ &amp; Thông tin giải)</label>
                <textarea
                  rows={2}
                  value={cfg.heroSubheadline}
                  onChange={(e) => setCfg({ ...cfg, heroSubheadline: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Tổng giải thưởng</label>
                <input
                  type="text"
                  value={cfg.prizePool}
                  onChange={(e) => setCfg({ ...cfg, prizePool: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Địa điểm thi đấu</label>
                <input
                  type="text"
                  value={cfg.venueSummary}
                  onChange={(e) => setCfg({ ...cfg, venueSummary: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Thể thức tóm tắt</label>
                <input
                  type="text"
                  value={cfg.formatSummary}
                  onChange={(e) => setCfg({ ...cfg, formatSummary: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Hạn đăng ký đội</label>
                <input
                  type="text"
                  value={cfg.registrationDeadline}
                  onChange={(e) => setCfg({ ...cfg, registrationDeadline: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Fanpage / Liên kết liên hệ</label>
                <input
                  type="text"
                  value={cfg.contactFanpage}
                  onChange={(e) => setCfg({ ...cfg, contactFanpage: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Email Ban Tổ Chức</label>
                <input
                  type="text"
                  value={cfg.contactEmail}
                  onChange={(e) => setCfg({ ...cfg, contactEmail: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelCls}>Quy định &amp; Điều lệ chung (/thong-tin-giai)</label>
                <textarea
                  rows={3}
                  value={cfg.rulesSummary}
                  onChange={(e) => setCfg({ ...cfg, rulesSummary: e.target.value })}
                  className={inputCls}
                />
              </div>
              <label className="flex items-center gap-2.5 sm:col-span-2 text-[13px] text-[#F9F9F9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.registrationOpen}
                  onChange={(e) => setCfg({ ...cfg, registrationOpen: e.target.checked })}
                  className="accent-[#FF4655] w-4 h-4"
                />
                <span>Mở cổng đăng ký đội công khai (/dang-ky)</span>
              </label>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleSaveCfg}
                  disabled={saving}
                  className="pub-btn-primary inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'ĐANG LƯU...' : 'LƯU THÔNG TIN WEBSITE'}
                </button>
              </div>
            </div>
          )}

          {tab === 'timeline' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="text-[13px] text-[#A3ABB3]">
                  Các mốc thời gian hiển thị trên trang /thong-tin-giai.
                </div>
                <button
                  type="button"
                  onClick={addTimelineStep}
                  className="pub-btn-secondary inline-flex items-center gap-1.5 py-2 px-3.5 text-[11px]"
                >
                  <Plus className="w-3.5 h-3.5" /> THÊM MỐC
                </button>
              </div>

              <div className="space-y-3">
                {cfg.timeline.map((step, idx) => (
                  <div
                    key={step.id}
                    className="bg-[#0F1923] border border-[#343434] p-4 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
                  >
                    <div className="sm:col-span-3">
                      <label className={labelCls}>Tiêu đề</label>
                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) => updateTimelineStep(idx, { title: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className={labelCls}>Thời gian</label>
                      <input
                        type="text"
                        value={step.dateLabel}
                        onChange={(e) => updateTimelineStep(idx, { dateLabel: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={labelCls}>Trạng thái</label>
                      <select
                        value={step.status}
                        onChange={(e) =>
                          updateTimelineStep(idx, {
                            status: e.target.value as TimelineStep['status'],
                          })
                        }
                        className={inputCls}
                      >
                        <option value="done">Đã xong</option>
                        <option value="active">Đang diễn ra</option>
                        <option value="upcoming">Sắp tới</option>
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <label className={labelCls}>Mô tả ngắn</label>
                      <input
                        type="text"
                        value={step.description || ''}
                        onChange={(e) => updateTimelineStep(idx, { description: e.target.value })}
                        className={inputCls}
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <button
                        type="button"
                        onClick={() => removeTimelineStep(idx)}
                        className="p-2.5 text-red-400 hover:text-red-300 cursor-pointer"
                        title="Xóa mốc"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleSaveCfg}
                disabled={saving}
                className="pub-btn-primary inline-flex items-center gap-2 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? 'ĐANG LƯU...' : 'LƯU LỘ TRÌNH'}
              </button>
            </div>
          )}

          {tab === 'stream' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelCls}>
                  Link Livestream hoặc Mã nhúng &lt;iframe&gt; (YouTube / Facebook Live / Twitch / Kick)
                </label>
                <input
                  type="text"
                  value={cfg.livestreamUrl}
                  onChange={(e) => setCfg({ ...cfg, livestreamUrl: e.target.value })}
                  placeholder="https://www.youtube.com/watch?v=... hoặc dán nguyên thẻ <iframe src='...'></iframe>"
                  className={inputCls}
                />
                {toEmbedStreamUrl(cfg.livestreamUrl) && (
                  <div className="mt-3 border border-[#343434] bg-[#0F1923] overflow-hidden">
                    <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-400 border-b border-[#343434]">
                      Xem trước khung nhúng trực tiếp trên website
                    </div>
                    <div className="aspect-video w-full max-w-xl">
                      <iframe
                        src={toEmbedStreamUrl(cfg.livestreamUrl)!}
                        title="Xem trước Livestream"
                        className="w-full h-full border-0"
                        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                        allowFullScreen
                      />
                    </div>
                  </div>
                )}
              </div>
              <div>
                <label className={labelCls}>Tiêu đề buổi phát sóng</label>
                <input
                  type="text"
                  value={cfg.livestreamTitle}
                  onChange={(e) => setCfg({ ...cfg, livestreamTitle: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Tên kênh phát sóng</label>
                <input
                  type="text"
                  value={cfg.livestreamChannel}
                  onChange={(e) => setCfg({ ...cfg, livestreamChannel: e.target.value })}
                  className={inputCls}
                />
              </div>
              <label className="flex items-center gap-2.5 sm:col-span-2 text-[13px] text-[#F9F9F9] cursor-pointer">
                <input
                  type="checkbox"
                  checked={cfg.isLiveStreamActive}
                  onChange={(e) => setCfg({ ...cfg, isLiveStreamActive: e.target.checked })}
                  className="accent-[#FF4655] w-4 h-4"
                />
                <span>Bật huy hiệu &quot;Đang phát sóng&quot; trên thanh điều hướng công khai</span>
              </label>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleSaveCfg}
                  disabled={saving}
                  className="pub-btn-primary inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? 'ĐANG LƯU...' : 'LƯU CÀI ĐẶT LIVESTREAM'}
                </button>
              </div>
            </div>
          )}

          {tab === 'registrations' && (
            <div className="space-y-2.5">
              {regs.length === 0 ? (
                <div className="p-6 text-center text-[13px] text-[#A3ABB3] bg-[#0F1923] border border-[#343434]">
                  Chưa có đội nào nộp hồ sơ đăng ký qua /dang-ky.
                </div>
              ) : (
                regs.map((r) => (
                  <div
                    key={r.id}
                    className="p-4 bg-[#0F1923] border border-[#343434] flex flex-wrap items-center justify-between gap-3 text-[13px]"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-2 font-bold text-[#F9F9F9]">
                        <span className="px-2 py-0.5 bg-[#212E3B] border border-[#343434] text-[10px] uppercase">
                          {r.discipline === 'football'
                            ? 'Bóng đá'
                            : r.discipline === 'lq'
                            ? 'Liên Quân'
                            : 'Valorant'}
                        </span>
                        <span>
                          {r.teamName} ({r.shortName})
                        </span>
                        <span className="text-[11px] font-mono text-[#A3ABB3]">{r.trackingCode}</span>
                      </div>
                      <div className="text-[12px] text-[#A3ABB3]">
                        Đại diện: {r.contactName} · SĐT: {r.contactPhone} ·{' '}
                        <Users className="w-3 h-3 inline" /> {r.players?.length || 0} thành viên
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2.5 py-1 text-[11px] font-bold uppercase ${
                          r.status === 'approved'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : r.status === 'rejected'
                            ? 'bg-red-500/20 text-red-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {r.status === 'approved'
                          ? 'Đã duyệt'
                          : r.status === 'rejected'
                          ? 'Từ chối'
                          : 'Chờ duyệt'}
                      </span>
                      {r.status !== 'approved' && (
                        <button
                          type="button"
                          onClick={() => handleStatus(r.id, 'approved')}
                          className="p-1.5 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-300 cursor-pointer"
                          title="Duyệt"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      )}
                      {r.status !== 'rejected' && (
                        <button
                          type="button"
                          onClick={() => handleStatus(r.id, 'rejected')}
                          className="p-1.5 bg-amber-500/20 hover:bg-amber-500/35 text-amber-300 cursor-pointer"
                          title="Từ chối"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteReg(r.id)}
                        className="p-1.5 bg-red-500/20 hover:bg-red-500/35 text-red-300 cursor-pointer"
                        title="Xóa"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
