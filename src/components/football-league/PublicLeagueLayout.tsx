import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  Calendar,
  Check,
  Copy,
  GitBranch,
  Home,
  QrCode,
  Radio,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { Badge, Button, Card } from '../ui';
import { fetchFootballLeagues } from '../../lib/api';
import { generateQrDataUrl } from '../../lib/football/share';
import type { Tournament } from '../../lib/football/types';

const NAV_ITEMS = [
  { to: '/football/league', label: 'Tổng quan', icon: Home, exact: true },
  { to: '/football/league/schedule', label: 'Lịch đấu', icon: Calendar },
  { to: '/football/league/standings', label: 'Bảng XH', icon: Trophy },
  { to: '/football/league/bracket', label: 'Nhánh đấu', icon: GitBranch },
  { to: '/football/league/teams', label: 'Đội bóng', icon: Users },
  { to: '/football/league/stats', label: 'Thống kê', icon: BarChart3 },
];

export function usePublicTournament() {
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const res = await fetchFootballLeagues();
      if (active) {
        setTournament(res.tournament);
        setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const hasLive = Boolean(tournament?.matches.some((m) => m.status === 'live'));

  useEffect(() => {
    if (!hasLive) return;
    const id = window.setInterval(async () => {
      const res = await fetchFootballLeagues();
      if (res.tournament) setTournament(res.tournament);
    }, 12000);
    return () => clearInterval(id);
  }, [hasLive]);

  return { tournament, loading, hasLive };
}

export default function PublicLeagueLayout({
  tournament,
  hasLive,
  pageTitle,
  pageDescription,
  children,
}: {
  tournament: Tournament | null;
  hasLive: boolean;
  pageTitle: string;
  pageDescription?: string;
  children: ReactNode;
}) {
  const location = useLocation();
  const [copied, setCopied] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  useEffect(() => {
    const tName = tournament ? `${tournament.name} · ${tournament.season}` : 'FIT CUP Bóng đá';
    document.title = `${pageTitle} | ${tName}`;
    if (pageDescription) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', pageDescription);
    }
  }, [pageTitle, pageDescription, tournament]);

  const handleCopyLink = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenQr = async () => {
    const dataUrl = await generateQrDataUrl(window.location.href);
    setQrUrl(dataUrl);
  };

  return (
    <div className="min-h-screen bg-fc-bg text-fc-fg flex flex-col font-body">
      {/* Header công khai mobile-first */}
      <header className="border-b border-white/10 bg-fc-surface sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <Link to="/football/league" className="flex items-center gap-3 min-w-0">
            {tournament?.logo ? (
              <img
                src={tournament.logo}
                alt={tournament.name}
                width={36}
                height={36}
                className="w-9 h-9 rounded object-contain bg-black/40 border border-white/10 p-0.5 shrink-0"
              />
            ) : (
              <div className="w-9 h-9 fc-chamfer-sm bg-fc-primary text-black font-heading font-bold text-sm flex items-center justify-center shrink-0">
                FC
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-heading text-sm sm:text-base text-white uppercase truncate">
                  {tournament?.name ?? 'FIT CUP BÓNG ĐÁ'}
                </span>
                {hasLive && <Badge variant="red">LIVE</Badge>}
              </div>
              <div className="text-[11px] text-fc-muted-fg truncate">
                {tournament ? `Mùa ${tournament.season} · ${tournament.startDate} → ${tournament.endDate}` : 'Giải bóng đá sinh viên'}
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-1.5 shrink-0">
            {tournament?.livestreamUrl && (
              <a href={tournament.livestreamUrl} target="_blank" rel="noreferrer">
                <Button size="sm" variant="red" icon={<Radio className="w-3.5 h-3.5" />}>
                  <span className="hidden sm:inline">Xem trực tiếp</span>
                </Button>
              </a>
            )}
            <Button
              size="sm"
              variant="secondary"
              onClick={handleCopyLink}
              icon={copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              aria-label="Sao chép liên kết"
            >
              <span className="hidden md:inline">{copied ? 'Đã copy' : 'Chia sẻ'}</span>
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleOpenQr}
              icon={<QrCode className="w-4 h-4" />}
              aria-label="Mã QR trang này"
            />
          </div>
        </div>

        {/* Navigation cuộn ngang mượt trên điện thoại */}
        <nav className="border-t border-white/5 bg-black/20 overflow-x-auto">
          <div className="max-w-6xl mx-auto px-4 flex items-center gap-1 py-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`px-3 py-1.5 rounded text-xs font-semibold whitespace-nowrap inline-flex items-center gap-1.5 transition ${
                    active
                      ? 'bg-fc-primary text-black'
                      : 'text-fc-muted-fg hover:text-white hover:bg-white/5'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </nav>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-5 space-y-6">{children}</main>

      <footer className="border-t border-white/10 bg-fc-surface/60 px-4 py-4 text-center text-xs text-fc-muted-fg">
        {tournament ? `${tournament.name} · Mùa ${tournament.season}` : 'FIT CUP'} · Dữ liệu cập nhật từ Ban tổ chức
      </footer>

      {qrUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <Card className="max-w-xs w-full p-5 text-center space-y-4">
            <div className="flex items-center justify-between">
              <span className="font-heading text-sm uppercase text-white">Mã QR chia sẻ</span>
              <button type="button" onClick={() => setQrUrl(null)} className="text-fc-muted-fg hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={qrUrl} alt="QR Code" width={240} height={240} className="mx-auto rounded bg-white p-2" />
            <p className="text-xs text-fc-muted-fg break-all">{window.location.href}</p>
          </Card>
        </div>
      )}
    </div>
  );
}
