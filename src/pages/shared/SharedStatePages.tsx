import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { loginWithCredentials } from '../../lib/api';

function SharedStateShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
      {/* State navigation (#0F1923) */}
      <header className="bg-[#0F1923] border-b border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3">
            <div className="w-8 h-8 bg-[#FF4655] flex items-center justify-center font-anton text-[18px] text-[#0F1923]">
              F
            </div>
            <span className="pub-ui font-bold text-[15px] tracking-[0.04em] uppercase text-[#F9F9F9]">
              FIT CUP S3 / FIT ESPORT S2
            </span>
          </Link>
          <Link
            to="/"
            className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] hover:text-[#F9F9F9]"
          >
            TRANG CHỦ →
          </Link>
        </div>
      </header>

      {/* State content (#1A242E) */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">{children}</main>

      {/* State footer (#0F1923) */}
      <footer className="bg-[#0F1923] border-t border-[#343434]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-6 flex flex-wrap items-center justify-between gap-4">
          <div className="pub-ui font-bold text-[14px] uppercase text-[#F9F9F9]">
            FIT CUP S3 / FIT ESPORT S2
          </div>
          <div className="text-[12px] text-[#A3ABB3]">
            Khoa Công nghệ Thông tin · Đại học Kinh tế Quốc dân
          </div>
        </div>
      </footer>
    </div>
  );
}

/* ==================== Shared · Đăng nhập (/admin) ==================== */
export function SharedLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = (location.state as { from?: string } | null)?.from;
  const [account, setAccount] = useState('ban-to-chuc');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }
    setSubmitting(true);
    setError(null);
    const res = await loginWithCredentials(username.trim(), password.trim());
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Tài khoản hoặc mật khẩu không chính xác.');
      return;
    }
    if (account === 'trong-tai') navigate('/trong-tai');
    else navigate(fromPath && fromPath !== '/admin' ? fromPath : '/quan-tri');
  };

  return (
    <SharedStateShell>
      <div className="bg-[#212E3B] border border-[#343434] p-8 sm:p-10 max-w-md w-full space-y-6">
        <div className="space-y-2">
          <div className="text-[12px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3]">
            BAN TỔ CHỨC · QUẢN TRỊ GIẢI ĐẤU
          </div>
          <h1 className="font-anton text-[40px] leading-none uppercase text-[#F9F9F9]">
            ĐĂNG NHẬP ADMIN
          </h1>
          <p className="text-[15px] text-[#A3ABB3]">
            Đăng nhập bằng tài khoản quản trị để điều hành giải đấu.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-[13px]">
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
              KHU VỰC ĐIỀU HÀNH
            </label>
            <select
              value={account}
              onChange={(e) => setAccount(e.target.value)}
              className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
            >
              <option value="ban-to-chuc">Ban tổ chức (/quan-tri)</option>
              <option value="trong-tai">Trọng tài (/trong-tai)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
              TÊN ĐĂNG NHẬP
            </label>
            <input
              type="text"
              autoComplete="username"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Nhập tên đăng nhập"
              className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-[0.08em] text-[#A3ABB3] mb-1.5">
              MẬT KHẨU
            </label>
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              className="w-full bg-[#0F1923] border border-[#343434] focus:border-[#FF4655] outline-none px-3.5 py-2.5 text-[#F9F9F9]"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-500/15 border border-red-500/40 text-[13px] text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="pub-btn-primary w-full disabled:opacity-50"
          >
            {submitting ? 'ĐANG XÁC THỰC...' : 'ĐĂNG NHẬP'}
          </button>
        </form>
      </div>
    </SharedStateShell>
  );
}

/* ==================== Shared · Không tìm thấy (/404) ==================== */
export function SharedNotFoundPage() {
  return (
    <SharedStateShell>
      <div className="bg-[#212E3B] border border-[#343434] p-8 sm:p-10 max-w-lg w-full space-y-5">
        <div className="font-anton text-[56px] leading-none text-[#FF4655]">404</div>
        <h1 className="font-anton text-[32px] leading-tight uppercase text-[#F9F9F9]">
          KHÔNG TÌM THẤY TRANG
        </h1>
        <p className="text-[15px] text-[#A3ABB3]">
          Đường dẫn không tồn tại hoặc nội dung đã được chuyển.
        </p>
        <div>
          <Link to="/" className="pub-btn-primary inline-block">
            VỀ TRUNG TÂM GIẢI ĐẤU
          </Link>
        </div>
      </div>
    </SharedStateShell>
  );
}

/* ==================== Shared · Mất kết nối (/mat-ket-noi) ==================== */
export function SharedOfflinePage() {
  return (
    <SharedStateShell>
      <div className="bg-[#212E3B] border border-[#343434] p-8 sm:p-10 max-w-lg w-full space-y-5">
        <h1 className="font-anton text-[32px] leading-tight uppercase text-[#F9F9F9]">
          KẾT NỐI BỊ GIÁN ĐOẠN
        </h1>
        <p className="text-[15px] text-[#A3ABB3]">
          Không thể cập nhật dữ liệu lúc này. Kiểm tra kết nối và thử lại.
        </p>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="pub-btn-primary"
          >
            THỬ LẠI
          </button>
          <Link to="/" className="pub-btn-secondary">
            VỀ TRUNG TÂM
          </Link>
        </div>
      </div>
    </SharedStateShell>
  );
}

/* ==================== Shared · Chưa có dữ liệu (/trang-thai-rong) ==================== */
export function SharedEmptyPage() {
  return (
    <SharedStateShell>
      <div className="bg-[#212E3B] border border-[#343434] p-8 sm:p-10 max-w-lg w-full space-y-5">
        <h1 className="font-anton text-[32px] leading-tight uppercase text-[#F9F9F9]">
          CHƯA CÓ TRẬN ĐẤU
        </h1>
        <p className="text-[15px] text-[#A3ABB3]">
          Không có trận phù hợp với bộ lọc hiện tại. Thử chọn bộ môn hoặc ngày khác.
        </p>
        <div>
          <Link to="/lich-dau" className="pub-btn-primary inline-block">
            XÓA BỘ LỌC
          </Link>
        </div>
      </div>
    </SharedStateShell>
  );
}

/* ==================== Shared · Đang tải (/dang-tai) ==================== */
export function SharedLoadingPage() {
  return (
    <SharedStateShell>
      <div className="bg-[#212E3B] border border-[#343434] p-8 sm:p-10 max-w-lg w-full space-y-5">
        <div className="space-y-2">
          <h1 className="font-anton text-[32px] leading-tight uppercase text-[#F9F9F9]">
            ĐANG TẢI DỮ LIỆU
          </h1>
          <p className="text-[15px] text-[#A3ABB3]">
            Vui lòng chờ trong giây lát khi hệ thống đang đồng bộ.
          </p>
        </div>

        <div className="space-y-3 pt-1">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="bg-[#0F1923] border border-[#343434] p-4 space-y-2.5 animate-pulse"
            >
              <div className="h-3.5 w-2/3 bg-[#2A3948]" />
              <div className="h-3 w-1/3 bg-[#1A242E]" />
            </div>
          ))}
        </div>
      </div>
    </SharedStateShell>
  );
}
