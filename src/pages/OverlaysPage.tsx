import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Copy, Check, ExternalLink, Eye, Search } from 'lucide-react';
import {
  OVERLAY_BG_OPTIONS,
  OVERLAY_GROUP_LABELS,
  OVERLAY_REGISTRY,
  buildOverlayUrl,
  type OverlayBgOption,
  type OverlayGroup,
  type OverlayRegistryItem,
} from '../data/overlay-registry';
import { getBackendHealth } from '../lib/api';
import { Badge, Button, Card, useGoBack } from '../components/ui';

/**
 * Trang tổng hợp toàn bộ Overlay phát sóng dạng lưới thẻ có xem trước 16:9.
 */
export default function OverlaysPage() {
  const [query, setQuery] = useState('');
  const goBack = useGoBack('/quan-tri');
  const [groupFilter, setGroupFilter] = useState<'all' | OverlayGroup>('all');
  const [bg, setBg] = useState<OverlayBgOption>('theme');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activePreviews, setActivePreviews] = useState<Record<string, boolean>>({});
  const [health, setHealth] = useState<{ ok: boolean; storage: 'postgres' | 'memory' } | null>(null);

  useEffect(() => {
    getBackendHealth().then(setHealth);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return OVERLAY_REGISTRY.filter((item) => {
      if (groupFilter !== 'all' && item.group !== groupFilter) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.route.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [query, groupFilter]);

  const handleCopy = (item: OverlayRegistryItem) => {
    navigator.clipboard?.writeText(buildOverlayUrl(item.route, bg));
    setCopiedId(item.id);
    window.setTimeout(() => setCopiedId((p) => (p === item.id ? null : p)), 1800);
  };

  return (
    <div className="hub-modern min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
      <header className="border-b border-[#343434] bg-[#0F1923] px-4 md:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={goBack} icon={<ArrowLeft className="w-3.5 h-3.5" />}>
            Quay lại
          </Button>
          <div>
            <h1 className="font-heading text-lg tracking-wide text-fc-fg uppercase">
              Thư viện Overlay Phát Sóng ({filtered.length})
            </h1>
            <p className="text-xs text-fc-muted-fg">
              Thêm vào OBS dưới dạng Browser Source kích thước 1920×1080
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {health && (
            <Badge variant={health.ok ? 'success' : 'red'}>
              {health.ok
                ? health.storage === 'postgres'
                  ? 'Backend: Postgres'
                  : 'Backend: Memory'
                : 'Backend Offline'}
            </Badge>
          )}
          <select
            value={bg}
            onChange={(e) => setBg(e.target.value as OverlayBgOption)}
            className="bg-fc-muted border border-white/15 rounded px-3 py-1.5 text-xs text-fc-fg focus:outline-none focus:border-fc-primary"
          >
            {OVERLAY_BG_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Nền: {opt.label}
              </option>
            ))}
          </select>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-5">
        {/* Bộ lọc & tìm kiếm */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'common', 'lq', 'valorant'] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGroupFilter(g)}
                className={`px-3 py-1.5 fc-chamfer-sm text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
                  groupFilter === g
                    ? 'bg-fc-primary text-black'
                    : 'bg-fc-surface border border-white/10 text-fc-muted-fg hover:text-fc-fg hover:bg-fc-elevated'
                }`}
              >
                {g === 'all' ? 'Tất cả' : OVERLAY_GROUP_LABELS[g]}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-fc-muted-fg absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm overlay..."
              className="w-full bg-fc-muted border border-white/15 rounded pl-9 pr-3 py-1.5 text-xs text-fc-fg placeholder-fc-muted-fg focus:outline-none focus:border-fc-primary"
            />
          </div>
        </div>

        {/* Lưới thẻ Overlay */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((item) => {
            const url = buildOverlayUrl(item.route, bg);
            const showPreview = Boolean(activePreviews[item.id]);
            return (
              <Card
                key={item.id}
                hatch
                className="flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-video bg-[repeating-conic-gradient(#151924_0%_25%,#0e1119_0%_50%)] bg-[length:20px_20px] border-b border-white/10 flex items-center justify-center">
                    {showPreview ? (
                      <iframe
                        src={url}
                        title={item.name}
                        className="w-full h-full border-0 pointer-events-none"
                      />
                    ) : (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setActivePreviews((p) => ({ ...p, [item.id]: true }))
                        }
                        icon={<Eye className="w-3.5 h-3.5" />}
                      >
                        Bật xem trước 16:9
                      </Button>
                    )}
                    <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/75 border border-white/10 text-[10px] text-fc-fg">
                      {OVERLAY_GROUP_LABELS[item.group]}
                    </span>
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-black/75 border border-white/10 text-[10px] text-fc-muted-fg tabular-nums">
                      {item.recommendedSize || '1920x1080'}
                    </span>
                  </div>

                  <div className="p-4 space-y-1.5">
                    <h2 className="font-heading text-base text-fc-fg">
                      {item.name}
                    </h2>
                    <p className="text-xs text-fc-muted-fg leading-relaxed">
                      {item.description}
                    </p>
                    <div className="text-[11px] font-mono text-fc-muted-fg/70 truncate pt-1">
                      {item.route}?bg={bg}
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 flex flex-wrap items-center gap-2">
                  <a
                    href={url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs font-medium text-white transition"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Mở
                  </a>
                  <button
                    type="button"
                    onClick={() => handleCopy(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded bg-fc-primary/15 hover:bg-fc-primary/25 border border-fc-primary/35 text-xs font-medium text-fc-primary-light transition cursor-pointer"
                  >
                    {copiedId === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedId === item.id ? 'Đã copy' : 'Copy link'}
                  </button>
                  <Link
                    to={item.controlRoute}
                    className="px-3 py-1.5 rounded bg-fc-blue/15 hover:bg-fc-blue/25 border border-fc-blue/35 text-xs font-medium text-blue-300 ml-auto transition"
                  >
                    Trang điều khiển
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      </main>
    </div>
  );
}
