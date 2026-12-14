import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Radio,
  Shuffle,
  Layers,
  Palette,
  ClipboardList,
  History,
  ArrowRight,
  Swords,
} from 'lucide-react';
import { Badge, Button, Card } from '../components/ui';
import BtcPublicSettingsPanel from '../components/public/BtcPublicSettingsPanel';

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * Trang chủ chọn bộ môn thi đấu - Giải đấu FITCUP (Khoa CNTT - NEU)
 */
export default function Home() {
  return (
    <div className="hub-modern min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col justify-between relative overflow-x-hidden">
      {/* Subtle top ambient accent */}
      <div
        className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-[900px] h-[240px] opacity-15"
        style={{ background: 'radial-gradient(ellipse at top, #FF4655 0%, transparent 70%)' }}
      />

      {/* Thanh đầu trang: Cụm nhận diện Khoa CNTT - ĐH Kinh tế Quốc dân */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 md:px-10 pt-5 pb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#343434]">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden shrink-0 border border-white/15">
            <img
              src="/logo-neu.png"
              alt="Đại học Kinh tế Quốc dân"
              className="w-full h-full object-cover rounded-full"
            />
          </div>
          <div className="leading-tight min-w-0">
            <div className="text-sm sm:text-base md:text-lg font-heading tracking-wide uppercase text-fc-blue">
              LIÊN CHI ĐOÀN KHOA CÔNG NGHỆ THÔNG TIN
            </div>
            <div className="text-xs font-normal text-fc-muted-fg mt-0.5">
              Faculty of Information Technology · FIT CUP Esports
            </div>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-start sm:justify-end">
          <Link to="/broadcast/control">
            <Button variant="primary" size="sm" icon={<Radio className="w-3.5 h-3.5" />}>
              Phát sóng
            </Button>
          </Link>
          <Link to="/draw/control">
            <Button variant="secondary" size="sm" icon={<Shuffle className="w-3.5 h-3.5" />}>
              Bốc thăm
            </Button>
          </Link>
          <Link to="/overlays">
            <Button variant="secondary" size="sm" icon={<Layers className="w-3.5 h-3.5" />}>
              Overlay
            </Button>
          </Link>
          <Link to="/theme">
            <Button variant="secondary" size="sm" icon={<Palette className="w-3.5 h-3.5" />}>
              Giao diện
            </Button>
          </Link>
          <Link to="/football/manage">
            <Button variant="secondary" size="sm" icon={<ClipboardList className="w-3.5 h-3.5" />}>
              Giải bóng đá
            </Button>
          </Link>
          <Link to="/football">
            <Button variant="secondary" size="sm" icon={<ClipboardList className="w-3.5 h-3.5" />}>
              Biên bản
            </Button>
          </Link>
          <Link to="/matches">
            <Button variant="ghost" size="sm" icon={<History className="w-3.5 h-3.5" />}>
              Lịch sử
            </Button>
          </Link>
        </nav>
      </header>

      {/* Nội dung chính */}
      <main className="relative z-10 flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-10 md:py-14 flex flex-col justify-center gap-10">
        {/* Khối tiêu đề căn trái */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
          className="max-w-2xl space-y-3"
        >
          <div className="flex items-center gap-2.5">
            <Badge variant="primary">FIT CUP SEASON 3</Badge>
            <span className="text-xs font-medium text-fc-muted-fg uppercase tracking-wider">
              Khoa Công nghệ Thông tin · NEU
            </span>
          </div>
          <h1 className="text-3xl md:text-5xl font-heading tracking-wide leading-[1.1] text-fc-fg uppercase">
            Điều khiển <span className="text-fc-primary">Ban/Pick</span> &amp; Quay Map
          </h1>
          <p className="text-base md:text-lg text-fc-muted-fg leading-relaxed">
            Hệ thống điều hành giải đấu Esports chuyên nghiệp: Cấm/Chọn, Veto bản đồ, Lịch thi đấu và Overlay phát sóng OBS thời gian thực.
          </p>
        </motion.div>

        {/* Hai bộ môn thi đấu */}
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.06, ease: EASE_OUT }}
          className="grid grid-cols-1 md:grid-cols-2 gap-6"
        >
          {/* Bộ môn 1: Liên Quân Mobile */}
          <Card accentTop="blue" chamfer hatch className="flex flex-col justify-between">
            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded bg-fc-elevated border border-fc-blue/30 flex items-center justify-center p-2 shrink-0">
                    <img
                      src="/icon-lq.png"
                      alt="Liên Quân Mobile"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h2 className="text-xl font-heading text-fc-fg tracking-wide">
                      Liên Quân Mobile
                    </h2>
                    <p className="text-xs text-fc-muted-fg tabular-nums mt-0.5">
                      5v5 · Cấm &amp; Chọn tướng
                    </p>
                  </div>
                </div>
                <Badge variant="blue">MOBA 5V5</Badge>
              </div>

              <p className="text-sm text-fc-muted-fg leading-relaxed">
                Vận hành lượt cấm chọn 5v5 theo thứ tự chuẩn giải đấu, hỗ trợ đồng hồ đếm ngược, Fearless Draft và nhập tên tuyển thủ.
              </p>

              {/* Bảng thông số gọn */}
              <dl className="divide-y divide-white/10 border-y border-white/10 text-xs">
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-fc-muted-fg">Luồng mặc định</dt>
                  <dd className="text-fc-fg tabular-nums font-medium">5 Ban / 5 Pick (tuỳ chỉnh 3–4 Ban)</dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-fc-muted-fg">Kho tướng</dt>
                  <dd className="text-fc-fg tabular-nums font-medium">130 tướng · Lọc vai trò &amp; tìm không dấu</dd>
                </div>
              </dl>
            </div>

            <div className="px-6 pb-6 pt-1 flex items-center justify-between gap-3">
              <Link to="/lq/control">
                <Button variant="blue" size="md" icon={<Swords className="w-4 h-4" />}>
                  Mở bảng điều khiển
                </Button>
              </Link>
              <Link
                to="/lq/schedule"
                className="text-xs text-fc-muted-fg hover:text-fc-blue inline-flex items-center gap-1 transition-colors"
              >
                Lịch thi đấu <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </Card>

          {/* Bộ môn 2: Valorant */}
          <Card accentTop="red" chamfer hatch className="flex flex-col justify-between">
            <div className="p-6 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded bg-fc-elevated border border-fc-red/30 flex items-center justify-center p-2.5 shrink-0">
                    <img
                      src="/icon-valorant.svg"
                      alt="Valorant"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div>
                    <h2 className="text-xl font-heading text-fc-fg tracking-wide">
                      Valorant
                    </h2>
                    <p className="text-xs text-fc-muted-fg tabular-nums mt-0.5">
                      5v5 · Veto &amp; Quay Map
                    </p>
                  </div>
                </div>
                <Badge variant="red">FPS TACTICAL</Badge>
              </div>

              <p className="text-sm text-fc-muted-fg leading-relaxed">
                Ban/Pick bản đồ theo thể thức Bo1, Bo3, Bo5 hoặc quay ngẫu nhiên bản đồ thi đấu với 3 hiệu ứng trực quan.
              </p>

              {/* Bảng thông số gọn */}
              <dl className="divide-y divide-white/10 border-y border-white/10 text-xs">
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-fc-muted-fg">Thể thức</dt>
                  <dd className="text-fc-fg tabular-nums font-medium">Bo1 / Bo3 / Bo5 · Ban trước khi quay</dd>
                </div>
                <div className="py-2.5 flex items-center justify-between gap-4">
                  <dt className="text-fc-muted-fg">Chế độ vận hành</dt>
                  <dd className="text-fc-fg tabular-nums font-medium">Veto chọn bên &amp; 3 kiểu quay map</dd>
                </div>
              </dl>
            </div>

            <div className="px-6 pb-6 pt-1 flex items-center justify-between gap-3">
              <Link to="/valorant/control">
                <Button variant="red" size="md" icon={<Swords className="w-4 h-4" />}>
                  Mở bảng điều khiển
                </Button>
              </Link>
            </div>
          </Card>
        </motion.div>

        <div className="mt-6">
          <BtcPublicSettingsPanel />
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 md:px-10 py-5 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-fc-muted-fg">
        <span>Trưởng Ban Tổ chức: Ngô Tiến Dũng</span>
        <span>Liên Chi Đoàn Khoa Công nghệ Thông tin · Đại học Kinh tế Quốc dân</span>
      </footer>
    </div>
  );
}
