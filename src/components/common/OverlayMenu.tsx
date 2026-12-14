import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X, Search, ExternalLink, Copy, Check, Eye } from 'lucide-react';
import {
  OVERLAY_BG_OPTIONS,
  OVERLAY_GROUP_LABELS,
  OVERLAY_REGISTRY,
  buildOverlayUrl,
  type OverlayBgOption,
  type OverlayGroup,
  type OverlayRegistryItem,
} from '../../data/overlay-registry';
import { getBackendHealth } from '../../lib/api';

/**
 * Menu hamburger "Overlay Phát Sóng" cố định góc trên trái ở Home và mọi trang Control/Admin.
 * Không hiển thị trên các trang Overlay.
 */
export default function OverlayMenu() {
  const location = useLocation();
  const publicPaths = [
    '/',
    '/lich-dau',
    '/bang-xep-hang',
    '/nhanh-dau',
    '/doi-tuyen',
    '/tuyen-thu',
    '/tran',
    '/thong-tin-giai',
    '/phat-song',
    '/dang-ky',
    '/football/league',
  ];
  const isPublicRoute =
    location.pathname === '/' ||
    publicPaths.some((p) => p !== '/' && location.pathname.startsWith(p));
  const isOverlayRoute =
    location.pathname.includes('/overlay') || isPublicRoute;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [bg, setBg] = useState<OverlayBgOption>('theme');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<OverlayRegistryItem | null>(null);
  const [health, setHealth] = useState<{ ok: boolean; storage: 'postgres' | 'memory' } | null>(null);

  useEffect(() => {
    if (!open) return;
    getBackendHealth().then(setHealth);
  }, [open]);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  const filteredByGroup = useMemo(() => {
    const q = query.trim().toLowerCase();
    const groups: Record<OverlayGroup, OverlayRegistryItem[]> = {
      common: [],
      lq: [],
      valorant: [],
    };
    for (const item of OVERLAY_REGISTRY) {
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.route.toLowerCase().includes(q)
      ) {
        continue;
      }
      groups[item.group].push(item);
    }
    return groups;
  }, [query]);

  if (isOverlayRoute) return null;

  const handleCopy = (item: OverlayRegistryItem) => {
    const url = buildOverlayUrl(item.route, bg);
    navigator.clipboard?.writeText(url);
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
  };

  return (
    <>
      {/* Nút hamburger cố định góc dưới phải (không đè lên header trên cùng) */}
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Mở menu Overlay phát sóng"
        title="Overlay phát sóng"
        className="fixed bottom-4 right-4 z-40 h-10 px-3.5 fc-chamfer-sm bg-fc-surface/95 hover:bg-fc-elevated border border-white/20 hover:border-fc-primary/60 text-fc-fg shadow-2xl backdrop-blur-md flex items-center gap-2 text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer"
      >
        <Menu className="w-4 h-4 text-fc-primary" />
        <span className="hidden sm:inline">Overlay</span>
      </button>

      {/* Ngăn kéo bên phải */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex justify-end"
          onClick={() => setOpen(false)}
        >
          <aside
            className="w-full max-w-md h-full bg-fc-bg border-l border-white/12 flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Đầu ngăn kéo */}
            <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="font-heading text-base tracking-wide text-fc-primary uppercase">
                  Overlay Phát Sóng
                </div>
                <div className="text-[11px] text-fc-muted-fg tabular-nums">
                  Kích thước chuẩn OBS: 1920×1080
                </div>
              </div>
              <div className="flex items-center gap-2">
                {health && (
                  <span
                    className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] border ${
                      health.ok
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                        : 'bg-red-500/10 border-red-500/30 text-red-300'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        health.ok ? 'bg-emerald-400' : 'bg-red-400'
                      }`}
                    />
                    {health.ok
                      ? health.storage === 'postgres'
                        ? 'Đồng bộ DB'
                        : 'Bộ nhớ tạm'
                      : 'Mất kết nối'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1.5 rounded text-fc-muted-fg hover:text-fc-fg hover:bg-white/10 cursor-pointer"
                  aria-label="Đóng menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Tìm kiếm & chọn nền nhanh */}
            <div className="p-3.5 border-b border-white/10 space-y-2.5 bg-black/25">
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-fc-muted-fg">
                  <Search className="w-3.5 h-3.5" />
                </span>
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Tìm overlay theo tên hoặc route..."
                  className="w-full bg-fc-muted border border-white/12 rounded pl-9 pr-3 py-2 text-xs text-fc-fg placeholder-fc-muted-fg focus:outline-none focus:border-fc-primary"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] text-gray-400 shrink-0">Nền link copy/mở:</span>
                <select
                  value={bg}
                  onChange={(e) => setBg(e.target.value as OverlayBgOption)}
                  className="flex-1 bg-[#131722] border border-white/12 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {OVERLAY_BG_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label} (?bg={opt.value})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <Link
                  to="/overlays"
                  onClick={() => setOpen(false)}
                  className="text-xs text-amber-400 hover:text-amber-300 font-medium"
                >
                  Thư viện (/overlays) →
                </Link>
                <Link
                  to="/theme"
                  onClick={() => setOpen(false)}
                  className="text-xs text-blue-400 hover:text-blue-300 font-medium"
                >
                  Giao diện &amp; Nền (/theme) →
                </Link>
              </div>
            </div>

            {/* Danh sách overlay theo nhóm */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-5">
              {(['common', 'lq', 'valorant'] as OverlayGroup[]).map((grp) => {
                const list = filteredByGroup[grp];
                if (list.length === 0) return null;
                return (
                  <section key={grp} className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-widest text-gray-400 px-1">
                      {OVERLAY_GROUP_LABELS[grp]} ({list.length})
                    </h3>
                    <div className="space-y-2">
                      {list.map((item) => {
                        const url = buildOverlayUrl(item.route, bg);
                        return (
                          <div
                            key={item.id}
                            className="rounded-lg bg-[#131722] border border-white/10 p-3 space-y-2"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-sm font-semibold text-white truncate">
                                  {item.name}
                                </div>
                                <div className="text-xs text-gray-400 line-clamp-1">
                                  {item.description}
                                </div>
                              </div>
                              <Link
                                to={item.controlRoute}
                                onClick={() => setOpen(false)}
                                className="text-[11px] text-blue-400 hover:text-blue-300 shrink-0"
                              >
                                Điều khiển
                              </Link>
                            </div>

                            <div className="flex items-center gap-1.5 pt-1">
                              <a
                                href={url}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition inline-flex items-center gap-1"
                              >
                                <ExternalLink className="w-3 h-3" />
                                Mở
                              </a>
                              <button
                                type="button"
                                onClick={() => handleCopy(item)}
                                className="px-2.5 py-1 rounded bg-fc-primary/15 hover:bg-fc-primary/25 border border-fc-primary/35 text-xs font-medium text-fc-primary-light transition inline-flex items-center gap-1 cursor-pointer"
                              >
                                {copiedId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                {copiedId === item.id ? 'Đã copy' : 'Copy link'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setPreviewItem(item)}
                                className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/15 border border-white/10 text-xs text-fc-fg transition ml-auto inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                Xem trước
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </div>
          </aside>
        </div>
      )}

      {/* Modal xem trước 16:9 */}
      {previewItem && (
        <div
          className="fixed inset-0 z-[60] bg-black/85 flex items-center justify-center p-4"
          onClick={() => setPreviewItem(null)}
        >
          <div
            className="w-full max-w-4xl bg-[#0d1018] border border-white/15 rounded-xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-white">
                  Xem trước: {previewItem.name}
                </div>
                <div className="text-xs text-gray-400">
                  {buildOverlayUrl(previewItem.route, bg)}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={buildOverlayUrl(previewItem.route, bg)}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold"
                >
                  Mở tab mới
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded text-fc-muted-fg hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Đóng xem trước"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="relative w-full aspect-video bg-[repeating-conic-gradient(#151924_0%_25%,#0e1119_0%_50%)] bg-[length:24px_24px]">
              <iframe
                src={buildOverlayUrl(previewItem.route, bg)}
                title={previewItem.name}
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
