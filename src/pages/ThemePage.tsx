import React, { useEffect, useState } from 'react';
import { BackButton } from '../components/ui';
import ThemeBackdrop from '../components/common/ThemeBackdrop';
import { OVERLAY_REGISTRY } from '../data/overlay-registry';
import { useBroadcast } from '../hooks/useBroadcast';
import { uploadAssetFile } from '../lib/api';
import {
  DEFAULT_THEME_BACKGROUND,
  GRADIENT_PRESETS,
  extractThemePayload,
  useThemeStore,
  type ThemeBgType,
  type ThemeConfig,
} from '../stores/themeStore';

const BG_TYPE_OPTIONS: { value: ThemeBgType; label: string }[] = [
  { value: 'transparent', label: 'Trong suốt' },
  { value: 'chroma', label: 'Xanh lá Chroma' },
  { value: 'solid', label: 'Màu đặc' },
  { value: 'gradient', label: 'Gradient có sẵn' },
  { value: 'image', label: 'Ảnh tùy chọn' },
  { value: 'video', label: 'Video lặp (MP4/WebM)' },
];

export default function ThemePage() {
  const theme = useThemeStore();
  const { send, subscribe } = useBroadcast('theme-channel');
  const [selectedOverlayId, setSelectedOverlayId] = useState<string>(
    OVERLAY_REGISTRY[0]?.id || 'lq-schedule'
  );
  const [uploading, setUploading] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    theme.hydrate();
  }, []);

  // Broadcast ngay khi theme thay đổi (không cần F5 bên overlay)
  useEffect(() => {
    if (!theme.hydrated) return;
    send('theme-sync', extractThemePayload(theme));
  }, [
    theme.hydrated,
    theme.tournamentName,
    theme.season,
    theme.roundName,
    theme.tournamentLogo,
    theme.organizerLabel,
    theme.sponsors,
    theme.socials,
    theme.primaryColor,
    theme.secondaryColor,
    theme.teamAColor,
    theme.teamBColor,
    theme.background,
    theme.perOverlayBg,
    send,
  ]);

  useEffect(() => {
    return subscribe((msg) => {
      if (msg.type === 'request-sync') {
        send('theme-sync', extractThemePayload(useThemeStore.getState()));
      }
    });
  }, [subscribe, send]);

  const handleUpload = async (
    target: string,
    file: File | undefined,
    onUrl: (url: string) => void
  ) => {
    if (!file) return;
    setUploading(target);
    setUploadError(null);
    const res = await uploadAssetFile(file);
    setUploading(null);
    if (res.ok && res.url) {
      onUrl(res.url);
    } else {
      setUploadError(res.error || 'Upload thất bại');
    }
  };

  const handleExportJson = () => {
    const data = extractThemePayload(useThemeStore.getState());
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fitcup-theme-config.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}')) as ThemeConfig;
        theme.importThemeJson(parsed);
      } catch {
        setUploadError('Tệp JSON cấu hình giao diện không hợp lệ');
      }
    };
    reader.readAsText(file);
  };

  const overrideBg = theme.perOverlayBg[selectedOverlayId];
  const effectiveOverride = {
    ...DEFAULT_THEME_BACKGROUND,
    ...theme.background,
    ...(overrideBg || {}),
  };

  return (
    <div className="hub-modern min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
      <header className="border-b border-[#343434] bg-[#0F1923] px-4 md:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BackButton
            fallbackTo="/quan-tri"
            className="px-3 py-1.5 rounded bg-white/5 hover:bg-white/10 text-xs font-medium text-fc-muted-fg hover:text-fc-fg whitespace-nowrap inline-flex items-center gap-1.5 transition cursor-pointer"
          />
          <div>
            <h1 className="font-heading text-lg text-fc-fg tracking-wide uppercase">
              Cấu hình Giao diện &amp; Nền Giải Đấu
            </h1>
            <p className="text-xs text-fc-muted-fg">
              Áp dụng tức thì cho tất cả Overlay đang chạy (không cần F5)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-xs font-medium text-blue-300"
          >
            Xuất JSON
          </button>
          <label className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-xs font-medium text-emerald-300 cursor-pointer">
            Nhập JSON
            <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
          </label>
          <button
            type="button"
            onClick={() => theme.resetTheme()}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-gray-300"
          >
            Khôi phục mặc định
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Cột trái: Thông tin giải, màu, nhà tài trợ, MXH */}
        <div className="lg:col-span-7 space-y-5">
          {uploadError && (
            <div className="px-4 py-2.5 rounded-lg bg-red-500/15 border border-red-500/40 text-xs text-red-300">
              {uploadError}
            </div>
          )}

          {/* Thông tin giải */}
          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Thông tin giải đấu
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-400 block mb-1">Tên giải</label>
                <input
                  type="text"
                  value={theme.tournamentName}
                  onChange={(e) => theme.updateTheme({ tournamentName: e.target.value })}
                  className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Mùa</label>
                  <input
                    type="text"
                    value={theme.season}
                    onChange={(e) => theme.updateTheme({ season: e.target.value })}
                    className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400 block mb-1">Vòng đấu</label>
                  <input
                    type="text"
                    value={theme.roundName}
                    onChange={(e) => theme.updateTheme({ roundName: e.target.value })}
                    className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-gray-400 block mb-1">Đơn vị tổ chức</label>
                <input
                  type="text"
                  value={theme.organizerLabel}
                  onChange={(e) => theme.updateTheme({ organizerLabel: e.target.value })}
                  className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs text-gray-400 block mb-1">Logo giải đấu (URL hoặc upload)</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={theme.tournamentLogo}
                    onChange={(e) => theme.updateTheme({ tournamentLogo: e.target.value })}
                    placeholder="https://... hoặc /logo-neu.png"
                    className="flex-1 bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-amber-400"
                  />
                  <label className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium cursor-pointer shrink-0">
                    {uploading === 'tournamentLogo' ? 'Đang tải...' : 'Tải ảnh'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleUpload('tournamentLogo', e.target.files?.[0], (url) =>
                          theme.updateTheme({ tournamentLogo: url })
                        )
                      }
                    />
                  </label>
                </div>
              </div>
            </div>
          </section>

          {/* Bảng màu */}
          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Hệ thống màu (CSS Variables)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { key: 'primaryColor' as const, label: 'Màu chủ đạo' },
                { key: 'secondaryColor' as const, label: 'Màu phụ' },
                { key: 'teamAColor' as const, label: 'Màu Đội A' },
                { key: 'teamBColor' as const, label: 'Màu Đội B' },
              ].map((c) => (
                <div key={c.key} className="space-y-1.5">
                  <label className="text-xs text-gray-400 block">{c.label}</label>
                  <div className="flex items-center gap-2 bg-black/40 border border-white/12 rounded-lg p-1.5">
                    <input
                      type="color"
                      value={theme[c.key]}
                      onChange={(e) => theme.updateTheme({ [c.key]: e.target.value })}
                      className="w-7 h-7 rounded bg-transparent cursor-pointer border-0"
                    />
                    <span className="text-xs font-mono text-gray-300 uppercase">
                      {theme[c.key]}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Nhà tài trợ */}
          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                Danh sách Nhà tài trợ ({theme.sponsors.length})
              </h2>
              <button
                type="button"
                onClick={() =>
                  theme.updateTheme({
                    sponsors: [
                      ...theme.sponsors,
                      { id: Math.random().toString(36).slice(2, 9), name: 'Nhà tài trợ', logoUrl: '' },
                    ],
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold"
              >
                + Thêm tài trợ
              </button>
            </div>
            {theme.sponsors.length === 0 ? (
              <p className="text-xs text-gray-500">Chưa có nhà tài trợ nào.</p>
            ) : (
              <div className="space-y-2">
                {theme.sponsors.map((sp, idx) => (
                  <div
                    key={sp.id}
                    className="flex flex-wrap items-center gap-2 bg-black/30 border border-white/10 rounded-lg p-2.5"
                  >
                    <input
                      type="text"
                      value={sp.name}
                      onChange={(e) => {
                        const next = [...theme.sponsors];
                        next[idx] = { ...sp, name: e.target.value };
                        theme.updateTheme({ sponsors: next });
                      }}
                      placeholder="Tên nhà tài trợ"
                      className="w-36 bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={sp.logoUrl}
                      onChange={(e) => {
                        const next = [...theme.sponsors];
                        next[idx] = { ...sp, logoUrl: e.target.value };
                        theme.updateTheme({ sponsors: next });
                      }}
                      placeholder="URL logo"
                      className="flex-1 min-w-[140px] bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                    />
                    <label className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs cursor-pointer">
                      {uploading === `sp-${sp.id}` ? '...' : 'Upload'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) =>
                          handleUpload(`sp-${sp.id}`, e.target.files?.[0], (url) => {
                            const next = [...theme.sponsors];
                            next[idx] = { ...sp, logoUrl: url };
                            theme.updateTheme({ sponsors: next });
                          })
                        }
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        theme.updateTheme({
                          sponsors: theme.sponsors.filter((x) => x.id !== sp.id),
                        })
                      }
                      className="px-2 py-1.5 rounded bg-red-500/15 hover:bg-red-500/30 text-xs text-red-300"
                    >
                      Xóa
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Mạng xã hội */}
          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                Kênh Mạng xã hội
              </h2>
              <button
                type="button"
                onClick={() =>
                  theme.updateTheme({
                    socials: [
                      ...theme.socials,
                      { id: Math.random().toString(36).slice(2, 9), platform: 'Facebook', label: '' },
                    ],
                  })
                }
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium"
              >
                + Thêm kênh
              </button>
            </div>
            <div className="space-y-2">
              {theme.socials.map((soc, idx) => (
                <div key={soc.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={soc.platform}
                    onChange={(e) => {
                      const next = [...theme.socials];
                      next[idx] = { ...soc, platform: e.target.value };
                      theme.updateTheme({ socials: next });
                    }}
                    placeholder="Nền tảng"
                    className="w-32 bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    value={soc.label}
                    onChange={(e) => {
                      const next = [...theme.socials];
                      next[idx] = { ...soc, label: e.target.value };
                      theme.updateTheme({ socials: next });
                    }}
                    placeholder="Đường dẫn / tên kênh"
                    className="flex-1 bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      theme.updateTheme({
                        socials: theme.socials.filter((x) => x.id !== soc.id),
                      })
                    }
                    className="px-2 py-1.5 rounded bg-red-500/15 hover:bg-red-500/30 text-xs text-red-300"
                  >
                    Xóa
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Cột phải: Cấu hình nền chung, nền riêng từng overlay & xem trước */}
        <div className="lg:col-span-5 space-y-5">
          {/* Xem trước nền 16:9 */}
          <section className="rounded-xl bg-[#11141c] border border-white/10 overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 text-xs font-semibold text-gray-300">
              Xem trước nền chung (16:9)
            </div>
            <div className="relative aspect-video bg-[repeating-conic-gradient(#151924_0%_25%,#0e1119_0%_50%)] bg-[length:20px_20px] flex items-center justify-center">
              <ThemeBackdrop background={theme.background} />
              <div className="relative z-10 text-center px-4">
                <div
                  className="font-display font-bold text-2xl tracking-wider uppercase"
                  style={{ color: theme.secondaryColor }}
                >
                  {theme.tournamentName}
                </div>
                <div className="text-xs text-gray-300 mt-1">
                  {theme.roundName} · Mùa {theme.season}
                </div>
              </div>
            </div>
          </section>

          {/* Cấu hình nền chung */}
          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Nền chung cho Overlay toàn màn hình
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {BG_TYPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => theme.updateBackground({ bgType: opt.value })}
                  className={`px-2.5 py-2 rounded-lg text-xs font-medium border transition ${
                    theme.background.bgType === opt.value
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-black/30 border-white/10 text-gray-300 hover:bg-white/10'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {theme.background.bgType === 'solid' && (
              <div className="flex items-center gap-3">
                <label className="text-xs text-gray-400">Màu nền đặc:</label>
                <input
                  type="color"
                  value={theme.background.solidColor}
                  onChange={(e) => theme.updateBackground({ solidColor: e.target.value })}
                  className="w-9 h-9 rounded bg-transparent cursor-pointer"
                />
                <span className="text-xs font-mono text-gray-300">{theme.background.solidColor}</span>
              </div>
            )}

            {theme.background.bgType === 'gradient' && (
              <div className="grid grid-cols-2 gap-2">
                {GRADIENT_PRESETS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => theme.updateBackground({ gradientId: g.id })}
                    className={`p-2 rounded-lg border text-left transition ${
                      theme.background.gradientId === g.id
                        ? 'border-amber-400 ring-1 ring-amber-400'
                        : 'border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="h-8 rounded mb-1.5" style={{ background: g.css }} />
                    <div className="text-[11px] text-gray-200 truncate">{g.name}</div>
                  </button>
                ))}
              </div>
            )}

            {theme.background.bgType === 'image' && (
              <div className="space-y-2">
                <label className="text-xs text-gray-400 block">URL ảnh nền hoặc upload</label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={theme.background.bgImageUrl}
                    onChange={(e) => theme.updateBackground({ bgImageUrl: e.target.value })}
                    placeholder="/fitcup-s3-banner.jpg hoặc https://..."
                    className="flex-1 bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs"
                  />
                  <label className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs cursor-pointer">
                    {uploading === 'bgImage' ? 'Đang tải...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleUpload('bgImage', e.target.files?.[0], (url) =>
                          theme.updateBackground({ bgImageUrl: url })
                        )
                      }
                    />
                  </label>
                </div>
              </div>
            )}

            {theme.background.bgType === 'video' && (
              <div className="space-y-1">
                <label className="text-xs text-gray-400 block">URL Video lặp (MP4 / WebM)</label>
                <input
                  type="text"
                  value={theme.background.bgVideoUrl}
                  onChange={(e) => theme.updateBackground({ bgVideoUrl: e.target.value })}
                  placeholder="https://.../background.mp4"
                  className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs"
                />
              </div>
            )}

            {(theme.background.bgType === 'gradient' || theme.background.bgType === 'solid') && (
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-gray-300">
                    Hình mờ nền (Watermark phủ sau màu nền)
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[
                      { label: 'Banner FIT CUP', url: '/fitcup-s3-banner.jpg' },
                      { label: 'Logo IT NEU', url: '/logo-it-neu.png' },
                      { label: 'Tắt', url: '' },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => theme.updateBackground({ watermarkUrl: preset.url })}
                        className={`px-2 py-1 rounded text-[11px] font-semibold transition ${
                          (theme.background.watermarkUrl ?? '/fitcup-s3-banner.jpg') === preset.url
                            ? 'bg-amber-500 text-black'
                            : 'bg-white/10 hover:bg-white/20 text-gray-300'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={theme.background.watermarkUrl ?? '/fitcup-s3-banner.jpg'}
                    onChange={(e) => theme.updateBackground({ watermarkUrl: e.target.value })}
                    placeholder="/fitcup-s3-banner.jpg hoặc URL ảnh..."
                    className="flex-1 bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs"
                  />
                  <label className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs cursor-pointer">
                    {uploading === 'watermarkUrl' ? 'Đang tải...' : 'Upload'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleUpload('watermarkUrl', e.target.files?.[0], (url) =>
                          theme.updateBackground({ watermarkUrl: url })
                        )
                      }
                    />
                  </label>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-300 w-36 shrink-0">Độ rõ hình mờ</span>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={theme.background.watermarkOpacity ?? 22}
                    onChange={(e) =>
                      theme.updateBackground({ watermarkOpacity: Number(e.target.value) })
                    }
                    className="flex-1 accent-amber-400"
                  />
                  <span className="text-xs font-mono text-gray-400 w-10 text-right">
                    {theme.background.watermarkOpacity ?? 22}%
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-gray-300 w-36 shrink-0">Độ mờ (Blur ảnh)</span>
                  <input
                    type="range"
                    min={0}
                    max={24}
                    value={theme.background.watermarkBlur ?? 8}
                    onChange={(e) =>
                      theme.updateBackground({ watermarkBlur: Number(e.target.value) })
                    }
                    className="flex-1 accent-amber-400"
                  />
                  <span className="text-xs font-mono text-gray-400 w-10 text-right">
                    {theme.background.watermarkBlur ?? 8}px
                  </span>
                </div>
              </div>
            )}

            {/* Thanh trượt Dim / Blur / Vignette / Pattern */}
            <div className="space-y-2.5 pt-2 border-t border-white/10">
              {[
                { key: 'dim' as const, label: 'Độ tối (Dim)', min: 0, max: 90, unit: '%' },
                { key: 'blur' as const, label: 'Độ mờ (Blur)', min: 0, max: 24, unit: 'px' },
                { key: 'vignette' as const, label: 'Vignette tối góc', min: 0, max: 100, unit: '%' },
                { key: 'patternOpacity' as const, label: 'Hoa văn / hạt mịn', min: 0, max: 100, unit: '%' },
              ].map((s) => (
                <div key={s.key} className="flex items-center gap-3">
                  <span className="text-xs text-gray-300 w-36 shrink-0">{s.label}</span>
                  <input
                    type="range"
                    min={s.min}
                    max={s.max}
                    value={theme.background[s.key]}
                    onChange={(e) =>
                      theme.updateBackground({ [s.key]: Number(e.target.value) })
                    }
                    className="flex-1 accent-amber-400"
                  />
                  <span className="text-xs font-mono text-gray-400 w-10 text-right">
                    {theme.background[s.key]}
                    {s.unit}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Đặt nền riêng cho từng overlay */}
          <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
              Nền riêng cho từng Overlay
            </h2>
            <select
              value={selectedOverlayId}
              onChange={(e) => setSelectedOverlayId(e.target.value)}
              className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs text-white"
            >
              {OVERLAY_REGISTRY.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} ({o.route})
                </option>
              ))}
            </select>

            <div className="flex items-center justify-between">
              <span className="text-xs text-gray-300">
                {overrideBg ? 'Đang dùng nền riêng' : 'Đang dùng nền chung của giải'}
              </span>
              {overrideBg ? (
                <button
                  type="button"
                  onClick={() => theme.setOverlayBgOverride(selectedOverlayId, null)}
                  className="px-2.5 py-1 rounded bg-red-500/15 text-xs text-red-300"
                >
                  Dùng lại nền chung
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    theme.setOverlayBgOverride(selectedOverlayId, {
                      bgType: theme.background.bgType,
                    })
                  }
                  className="px-2.5 py-1 rounded bg-amber-500/20 text-xs text-amber-300"
                >
                  Đặt nền riêng
                </button>
              )}
            </div>

            {overrideBg && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                {BG_TYPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      theme.setOverlayBgOverride(selectedOverlayId, { bgType: opt.value })
                    }
                    className={`px-2 py-1.5 rounded text-xs border ${
                      effectiveOverride.bgType === opt.value
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-black/30 border-white/10 text-gray-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
