import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  Check,
  Copy,
  Menu,
  QrCode,
  X,
} from 'lucide-react';
import { generateQrDataUrl } from '../../lib/football/share';
import type { DisciplineKey, PublicHubData } from '../../lib/publicHub';

const NAV_LINKS = [
  { to: '/', label: 'Trung tâm', exact: true },
  { to: '/lich-dau', label: 'Lịch đấu' },
  { to: '/bang-xep-hang', label: 'Bảng xếp hạng' },
  { to: '/nhanh-dau', label: 'Nhánh đấu' },
  { to: '/doi-tuyen', label: 'Đội tuyển' },
  { to: '/phat-song', label: 'Phát sóng' },
  { to: '/thong-tin-giai', label: 'Thông tin giải' },
];

const DISCIPLINES: { key: DisciplineKey; label: string }[] = [
  { key: 'all', label: 'Tất cả' },
  { key: 'football', label: 'Bóng đá' },
  { key: 'valorant', label: 'Valorant' },
  { key: 'lq', label: 'Liên Quân' },
];

export function useDisciplineFilter(): [DisciplineKey, (d: DisciplineKey) => void] {
  const [searchParams, setSearchParams] = useSearchParams();
  const raw = searchParams.get('bo-mon') || searchParams.get('mon');
  const current: DisciplineKey =
    raw === 'bong-da' || raw === 'football'
      ? 'football'
      : raw === 'lien-quan' || raw === 'lq'
      ? 'lq'
      : raw === 'valorant'
      ? 'valorant'
      : 'all';

  const setDiscipline = (next: DisciplineKey) => {
    const sp = new URLSearchParams(searchParams);
    if (next === 'all') sp.delete('bo-mon');
    else if (next === 'football') sp.set('bo-mon', 'bong-da');
    else if (next === 'lq') sp.set('bo-mon', 'lien-quan');
    else sp.set('bo-mon', 'valorant');
    setSearchParams(sp, { replace: true });
  };

  return [current, setDiscipline];
}

export function PublicStatusPill({
  status,
  label,
}: {
  status: 'live' | 'upcoming' | 'finished' | 'warning';
  label?: string;
}) {
  if (status === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-[#FF4655]/20 border border-[#FF4655]/60 text-[#FF7A85] text-[10px] font-bold tracking-[0.14em] uppercase rounded-[5px]">
        <span className="w-1.5 h-1.5 rounded-full bg-[#FF4655] animate-pulse" />
        {label || 'TRỰC TIẾP'}
      </span>
    );
  }
  if (status === 'finished') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[10px] font-bold tracking-[0.14em] uppercase rounded-[5px]">
        {label || 'KẾT THÚC'}
      </span>
    );
  }
  if (status === 'warning') {
    return (
      <span className="inline-flex items-center px-2.5 py-0.5 bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[10px] font-bold tracking-[0.14em] uppercase rounded-[5px]">
        {label || 'HOÃN'}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2.5 py-0.5 bg-white/5 border border-white/15 text-[#A3ABB3] text-[10px] font-bold tracking-[0.14em] uppercase rounded-[5px]">
      {label || 'SẮP DIỄN RA'}
    </span>
  );
}

export default function PublicShell({
  data,
  pageTitle,
  pageDescription,
  showDisciplineBar = true,
  children,
}: {
  data: PublicHubData;
  pageTitle: string;
  pageDescription?: string;
  showDisciplineBar?: boolean;
  children: ReactNode;
}) {
  const location = useLocation();
  const [discipline, setDiscipline] = useDisciplineFilter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrUrl, setQrUrl] = useState<string | null>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.title = `${pageTitle} | ${data.hubConfig.tournamentTitle}`;
    if (pageDescription) {
      let meta = document.querySelector('meta[name="description"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'description');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', pageDescription);
    }
  }, [pageTitle, pageDescription, data.hubConfig.tournamentTitle]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleQr = async () => {
    const url = await generateQrDataUrl(window.location.href);
    setQrUrl(url);
  };

  const isActive = (to: string, exact?: boolean) => {
    if (exact) return location.pathname === '/' || location.pathname === '/football/league';
    return location.pathname === to || location.pathname.startsWith(`${to}/`);
  };

  return (
    <div className="min-h-screen bg-[#0F1923] text-[#F9F9F9] flex flex-col pub-root selection:bg-[#FF4655]/30 selection:text-white">
      {/* Navbar chính */}
      <header className="sticky top-0 z-40 bg-[#1A242E] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 pt-4 pb-3 space-y-3">
          <div className="flex items-center justify-between gap-6">
            {/* Brand Mark */}
            <Link to="/" className="flex items-center gap-3 min-w-0 shrink-0">
              {data.hubConfig.brandLogoUrl ? (
                <img
                  src={data.hubConfig.brandLogoUrl}
                  alt={data.hubConfig.brandTitle || 'FIT CUP S3'}
                  className="w-10 h-10 object-cover shrink-0 rounded-[5px] border border-white/15 bg-[#0F1923]"
                />
              ) : (
                <div className="w-10 h-10 bg-[#FF4655] text-[#0F1923] font-anton text-lg flex items-center justify-center shrink-0 rounded-[4px]">
                  F
                </div>
              )}
              <div className="min-w-0 leading-tight">
                <div className="pub-ui font-bold text-[15px] tracking-wide text-[#F9F9F9] uppercase whitespace-nowrap">
                  {data.hubConfig.brandTitle || 'FIT CUP S3'}
                </div>
                <div className="pub-ui text-[10px] font-bold tracking-[0.1em] text-[#A3ABB3] uppercase whitespace-nowrap">
                  {data.hubConfig.brandSubtitle || 'LIÊN CHI ĐOÀN KHOA CNTT - ĐH KINH TẾ QUỐC DÂN'}
                </div>
              </div>
            </Link>

            {/* Desktop Primary Links — căn phải cân đối với container */}
            <nav className="hidden lg:flex items-center gap-5 xl:gap-7 pub-ui ml-auto">
              {NAV_LINKS.map((item) => {
                const active = isActive(item.to, item.exact);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`py-1.5 text-[13px] font-bold uppercase tracking-[0.06em] whitespace-nowrap transition-colors relative ${
                      active ? 'text-[#F9F9F9]' : 'text-[#A3ABB3] hover:text-[#F9F9F9]'
                    }`}
                  >
                    {item.label}
                    {active && (
                      <span className="absolute inset-x-0 -bottom-1 h-[2px] bg-[#FF4655]" />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Mobile menu button */}
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Mở menu điều hướng"
              className="lg:hidden p-2 bg-[#0F1923] border border-[#343434] text-[#F9F9F9] shrink-0"
            >
              {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>

          {/* Discipline switcher row */}
          {showDisciplineBar && (
            <div className="flex flex-wrap items-center justify-between gap-4 pt-2.5 border-t border-white/10">
              <div className="flex items-center gap-5 overflow-x-auto no-scrollbar">
                {DISCIPLINES.map((d) => {
                  const selected = discipline === d.key;
                  const activeText =
                    d.key === 'valorant'
                      ? 'text-[#FF4655]'
                      : d.key === 'lq'
                      ? 'text-[#F59E0B]'
                      : d.key === 'football'
                      ? 'text-[#3FB68B]'
                      : 'text-[#F9F9F9]';
                  const activeBar =
                    d.key === 'valorant'
                      ? 'bg-[#FF4655]'
                      : d.key === 'lq'
                      ? 'bg-[#F59E0B]'
                      : d.key === 'football'
                      ? 'bg-[#3FB68B]'
                      : 'bg-[#F9F9F9]';
                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => setDiscipline(d.key)}
                      className={`relative inline-flex items-center py-1.5 text-[12px] leading-none font-bold uppercase tracking-[0.08em] whitespace-nowrap transition cursor-pointer focus:outline-none ${
                        selected
                          ? activeText
                          : 'text-[#A3ABB3] hover:text-[#F9F9F9]'
                      }`}
                    >
                      {d.label}
                      {selected && (
                        <span className={`absolute inset-x-0 bottom-0 h-[2px] ${activeBar}`} />
                      )}
                    </button>
                  );
                })}
                <span className="hidden sm:inline-block w-px h-3.5 bg-white/15 shrink-0" />
                <Link
                  to="/phat-song"
                  className="inline-flex items-center gap-1.5 py-1.5 text-[11px] leading-none font-bold uppercase tracking-[0.1em] text-[#FF4655] hover:text-[#FF7A85] whitespace-nowrap"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF4655] shrink-0" />
                  <span>{data.hasLive ? 'ĐANG TRỰC TIẾP' : 'TRỰC TIẾP'}</span>
                </Link>
              </div>

              <div className="hidden sm:flex items-center gap-3">
                <Link
                  to="/lich-dau"
                  className="hidden md:inline-flex items-center py-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9] whitespace-nowrap"
                >
                  Tra cứu trận đấu →
                </Link>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] text-[#A3ABB3] hover:text-white cursor-pointer"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Đã chép' : 'Chia sẻ'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleQr}
                  aria-label="Mã QR"
                  className="p-1 text-[#A3ABB3] hover:text-white cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Mobile Drawer Nav */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-white/10 bg-[#1A242E] px-4 py-3 space-y-1">
            {NAV_LINKS.map((item) => {
              const active = isActive(item.to, item.exact);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`block px-3 py-2.5 text-xs font-bold uppercase tracking-wider rounded-[5px] ${
                    active
                      ? 'bg-[#FF4655] text-white'
                      : 'text-[#A3ABB3] hover:bg-white/5 hover:text-[#F9F9F9]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              to="/dang-ky"
              className="block px-3 py-2.5 text-xs font-bold uppercase tracking-wider text-[#ECE8E1] bg-[#212E3B] border border-white/10 rounded-[5px] mt-2"
            >
              Đăng ký tham gia giải
            </Link>
          </div>
        )}

      </header>

      {/* Main Content */}
      <main className="flex-1 bg-[#1A242E]">{children}</main>

      {/* Footer */}
      <footer className="bg-[#0F1923] border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
          {/* Nhà tài trợ */}
          {(data.themeConfig?.sponsors?.length ?? 0) > 0 && (
            <div className="border-b border-white/10 pb-6">
              <div className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#A3ABB3] mb-3">
                Đơn vị đồng hành & Tài trợ
              </div>
              <div className="flex flex-wrap items-center gap-4">
                {data.themeConfig!.sponsors.map((sp) => (
                  <div
                    key={sp.id}
                    className="flex items-center gap-2.5 bg-[#1A242E] border border-white/10 px-4 py-2 rounded-[5px]"
                  >
                    {sp.logoUrl && (
                      <img src={sp.logoUrl} alt={sp.name} className="h-6 object-contain" />
                    )}
                    <span className="text-xs font-semibold text-[#ECE8E1]">{sp.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <div className="font-anton text-2xl tracking-wide text-[#F9F9F9] uppercase">
                {data.hubConfig.tournamentTitle}
              </div>
              <p className="text-xs text-[#A3ABB3] mt-2 leading-relaxed">
                Liên Chi Đoàn Khoa Công nghệ Thông tin · Đại học Kinh tế Quốc dân.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <Link to="/lich-dau" className="text-[#A3ABB3] hover:text-white">Lịch thi đấu</Link>
              <Link to="/bang-xep-hang" className="text-[#A3ABB3] hover:text-white">Bảng xếp hạng</Link>
              <Link to="/nhanh-dau" className="text-[#A3ABB3] hover:text-white">Sơ đồ nhánh đấu</Link>
              <Link to="/doi-tuyen" className="text-[#A3ABB3] hover:text-white">Đội tuyển</Link>
              <Link to="/thong-tin-giai" className="text-[#A3ABB3] hover:text-white">Thông tin giải</Link>
              <Link to="/phat-song" className="text-[#A3ABB3] hover:text-white">Phát sóng trực tiếp</Link>
              <Link to="/dang-ky" className="text-[#A3ABB3] hover:text-white">Đăng ký đội</Link>
            </div>

            <div className="text-xs text-[#A3ABB3] space-y-1.5 md:text-right">
              <div className="font-bold uppercase tracking-wider text-[#ECE8E1]">Liên hệ Ban Tổ Chức</div>
              <div>Fanpage: {data.hubConfig.contactFanpage}</div>
              <div>Email: {data.hubConfig.contactEmail}</div>
            </div>
          </div>
        </div>
      </footer>

      {/* Modal QR */}
      {qrUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setQrUrl(null)}
        >
          <div
            className="bg-[#1A242E] border border-white/15 p-5 max-w-xs w-full text-center space-y-3 rounded-[5px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-anton text-base uppercase tracking-wider">Mã QR trang giải đấu</span>
              <button type="button" onClick={() => setQrUrl(null)} className="text-[#A3ABB3] hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <img src={qrUrl} alt="QR Code" className="w-48 h-48 mx-auto rounded bg-white p-2" />
            <div className="text-[11px] text-[#A3ABB3]">Quét mã để mở nhanh trên điện thoại</div>
          </div>
        </div>
      )}
    </div>
  );
}
