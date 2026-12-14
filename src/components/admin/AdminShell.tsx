import { Link, useLocation, useNavigate } from 'react-router-dom';
import { logoutPin } from '../../lib/api';

const ADMIN_NAV_ITEMS = [
  { label: 'TỔNG QUAN', to: '/quan-tri' },
  { label: 'ĐỘI & TUYỂN THỦ', to: '/quan-tri/doi-tuyen' },
  { label: 'CHIA BẢNG', to: '/quan-tri/boc-tham' },
  { label: 'XẾP LỊCH', to: '/quan-tri/xep-lich' },
  { label: 'NHẬP KẾT QUẢ', to: '/quan-tri/ket-qua' },
  { label: 'XẾP HẠNG & NHÁNH', to: '/quan-tri/xep-hang' },
  { label: 'PHÁT SÓNG', to: '/quan-tri/phat-song' },
  { label: 'GIAO DIỆN GIẢI', to: '/quan-tri/giao-dien' },
  { label: 'CÀI ĐẶT', to: '/quan-tri/cai-dat' },
];

const ESPORTS_TOOLS = [
  { label: 'Ban/Pick Liên Quân', to: '/lq/control' },
  { label: 'Veto Valorant', to: '/valorant/control' },
  { label: 'Quản lý Overlay', to: '/overlays' },
  { label: 'Lịch & Bốc thăm Esports', to: '/draw/control' },
  { label: 'Biên bản bóng đá', to: '/football' },
  { label: 'Trọng tài', to: '/trong-tai' },
];

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logoutPin();
    navigate('/admin');
  };

  return (
    <div className="min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
      {/* AdminNavbar (#0F1923) */}
      <header className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/quan-tri" className="flex items-center gap-3 shrink-0" title="Về Trang chủ Quản trị">
            <div className="w-8 h-8 bg-[#FF4655] flex items-center justify-center font-anton text-[18px] text-[#0F1923]">
              F
            </div>
            <span className="pub-ui font-bold text-[15px] tracking-[0.04em] uppercase text-[#F9F9F9]">
              FIT CUP S3 / FIT ESPORT S2
            </span>
          </Link>

          <div className="flex items-center gap-2.5 flex-wrap justify-end">
            <span className="hidden xl:inline text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
              BAN TỔ CHỨC · TÀI KHOẢN QUẢN TRỊ
            </span>
            {pathname !== '/quan-tri' && (
              <Link
                to="/quan-tri"
                className="border border-[#FF4655] bg-[#FF4655]/15 hover:bg-[#FF4655] hover:text-[#0F1923] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] transition whitespace-nowrap"
              >
                ← TRANG CHỦ ADMIN
              </Link>
            )}
            <Link
              to="/"
              className="border border-[#343434] bg-[#212E3B] hover:border-[#FF4655] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#F9F9F9] transition whitespace-nowrap"
            >
              TRANG CÔNG KHAI →
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="border border-[#343434] bg-[#0F1923] hover:border-[#FF4655] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9] transition cursor-pointer whitespace-nowrap"
            >
              ĐĂNG XUẤT
            </button>
          </div>
        </div>
      </header>

      {/* Admin workspace */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto flex flex-col lg:flex-row">
        {/* Left Admin navigation (#0F1923) */}
        <aside className="w-full lg:w-[240px] shrink-0 bg-[#0F1923] border-b lg:border-b-0 lg:border-r border-[#343434] p-4 sm:p-5 space-y-6">
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] px-3 pb-1">
              ĐIỀU HÀNH
            </div>
            <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
              {ADMIN_NAV_ITEMS.map((item) => {
                const active = pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`px-3 py-2.5 text-[12px] font-bold uppercase tracking-[0.06em] whitespace-nowrap transition ${
                      active
                        ? 'bg-[#212E3B] text-[#F9F9F9] border-l-2 border-[#FF4655]'
                        : 'text-[#A3ABB3] hover:text-[#F9F9F9] hover:bg-[#1A242E]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="hidden lg:block space-y-1.5 pt-4 border-t border-[#343434]">
            <div className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] px-3 pb-1">
              ESPORTS &amp; CÔNG CỤ
            </div>
            <nav className="flex flex-col gap-1">
              {ESPORTS_TOOLS.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="px-3 py-2 text-[12px] font-bold uppercase tracking-[0.06em] text-[#A3ABB3] hover:text-[#F9F9F9] hover:bg-[#1A242E] transition"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </aside>

        {/* Admin content */}
        <main className="flex-1 min-w-0 p-5 sm:p-8 lg:p-10">{children}</main>
      </div>
    </div>
  );
}
