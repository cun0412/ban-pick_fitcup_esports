export type OverlayGroup = 'common' | 'lq' | 'valorant';

export type OverlayBgOption = 'transparent' | 'chroma' | 'dark' | 'theme';

export interface OverlayRegistryItem {
  id: string;
  group: OverlayGroup;
  name: string;
  description: string;
  route: string;
  controlRoute: string;
  supportedParams: string[];
  recommendedSize?: string;
}

export const OVERLAY_GROUP_LABELS: Record<OverlayGroup, string> = {
  common: 'Chung',
  lq: 'Liên Quân Mobile',
  valorant: 'Valorant',
};

export const OVERLAY_BG_OPTIONS: { value: OverlayBgOption; label: string }[] = [
  { value: 'transparent', label: 'Trong suốt' },
  { value: 'chroma', label: 'Xanh lá' },
  { value: 'dark', label: 'Tối' },
  { value: 'theme', label: 'Theo giao diện giải' },
];

/**
 * Cấu hình tập trung toàn bộ Overlay phát sóng.
 * Thêm overlay mới chỉ cần thêm một mục vào mảng này.
 */
export const OVERLAY_REGISTRY: OverlayRegistryItem[] = [
  // ===== CHUNG =====
  {
    id: 'lq-schedule',
    group: 'common',
    name: 'Lịch thi đấu & Đếm ngược',
    description: 'Danh sách cặp đấu, tỉ số, trạng thái VS/NEXT/LIVE và đồng hồ đếm ngược.',
    route: '/lq/overlay/schedule',
    controlRoute: '/lq/schedule',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-starting',
    group: 'common',
    name: 'Sắp bắt đầu (Starting)',
    description: 'Đếm ngược giờ lên sóng, tên giải, vòng đấu, trận mở màn và nhà tài trợ.',
    route: '/overlay/starting',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-intermission',
    group: 'common',
    name: 'Giải lao / BRB',
    description: 'Đếm ngược thời gian nghỉ, trận tiếp theo và kết quả trận vừa xong.',
    route: '/overlay/intermission',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-ending',
    group: 'common',
    name: 'Kết thúc phát sóng',
    description: 'Lời cảm ơn, kênh mạng xã hội giải đấu và dải nhà tài trợ.',
    route: '/overlay/ending',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-pause',
    group: 'common',
    name: 'Tạm dừng kỹ thuật',
    description: 'Thông báo tạm dừng dạng banner nhỏ hoặc toàn màn hình.',
    route: '/overlay/pause',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-preview',
    group: 'common',
    name: 'Giới thiệu cặp trận',
    description: 'Logo hai đội, thể thức BO, giờ thi đấu và thành tích đối đầu.',
    route: '/overlay/preview',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-lineup',
    group: 'common',
    name: 'Đội hình tuyển thủ',
    description: '5 tuyển thủ mỗi đội (ảnh, ID, vị trí, đơn vị); chọn trái/phải/cả hai.',
    route: '/overlay/lineup',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-scorebug',
    group: 'common',
    name: 'Thanh tỉ số trong trận (Scorebug)',
    description: 'Logo, tên viết tắt, tỉ số BO và ván hiện tại ở đỉnh hoặc góc trên.',
    route: '/overlay/scorebug',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-result',
    group: 'common',
    name: 'Kết quả trận & MVP',
    description: 'Tỉ số chung cuộc, chi tiết từng ván đấu và thẻ vinh danh MVP.',
    route: '/overlay/result',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-standings',
    group: 'common',
    name: 'Bảng xếp hạng',
    description: 'Nhiều bảng đấu, tự động sắp xếp theo điểm và hiệu số.',
    route: '/overlay/standings',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-bracket',
    group: 'common',
    name: 'Nhánh đấu (Bracket)',
    description: 'Hỗ trợ loại trực tiếp 4/8/16 đội và nhánh thắng/nhánh thua.',
    route: '/overlay/bracket',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-lowerthird',
    group: 'common',
    name: 'Lower Third (Thẻ tên / Thông báo)',
    description: 'Hiển thị tên BLV, tuyển thủ hoặc thông báo một dòng có tự ẩn.',
    route: '/overlay/lowerthird',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-ticker',
    group: 'common',
    name: 'Dòng chữ chạy đáy (Ticker)',
    description: 'Dải tin tức giải đấu chạy ngang ở mép dưới màn hình.',
    route: '/overlay/ticker',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-cast',
    group: 'common',
    name: 'Khung cam Bình luận viên',
    description: 'Khung 1 hoặc 2 ô camera trong suốt kèm tên và chức danh BLV.',
    route: '/overlay/cast',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-sponsors',
    group: 'common',
    name: 'Dải Nhà tài trợ',
    description: 'Quay vòng logo nhà tài trợ và khung đơn vị tổ chức giải.',
    route: '/overlay/sponsors',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-champion',
    group: 'common',
    name: 'Nhà vô địch',
    description: 'Vinh danh đội vô địch với logo, đội hình và biểu tượng cúp.',
    route: '/overlay/champion',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-draw',
    group: 'common',
    name: 'Bốc thăm Giải đấu (Chia bảng / Ghép cặp)',
    description: 'Bốc thăm chia bảng A/B/C/D hoặc ghép cặp đối đầu trực tiếp với hiệu ứng chọn đội.',
    route: '/overlay/draw',
    controlRoute: '/draw/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'common-master',
    group: 'common',
    name: 'Điều phối cảnh tổng hợp (Master)',
    description: 'Một Browser Source duy nhất chuyển đổi qua lại giữa tất cả cảnh.',
    route: '/overlay/master',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },

  // ===== LIÊN QUÂN MOBILE =====
  {
    id: 'lq-banpick',
    group: 'lq',
    name: 'Ban/Pick Toàn Màn Hình',
    description: 'Màn hình cấm/chọn 5v5 Liên Quân Mobile hiển thị đầy đủ đội hình và đồng hồ.',
    route: '/lq/overlay',
    controlRoute: '/lq/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'lq-stream-bar',
    group: 'lq',
    name: 'Thanh Ban/Pick Dưới (Livestream)',
    description: 'Thanh HUD đặt đáy màn hình OBS gồm lượt ban, 5 thẻ tướng mỗi đội và tỉ số.',
    route: '/lq/overlay/stream',
    controlRoute: '/lq/control',
    supportedParams: ['bg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'lq-lineup-heroes',
    group: 'lq',
    name: 'Đội hình 5 Tướng sau Pick',
    description: 'Hiển thị 5 tướng mỗi đội dạng thẻ lớn kèm tên tuyển thủ và phe Xanh/Đỏ.',
    route: '/lq/overlay/lineup-heroes',
    controlRoute: '/lq/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },

  // ===== VALORANT =====
  {
    id: 'valorant-veto',
    group: 'valorant',
    name: 'Veto & Quay Map Valorant',
    description: 'Màn hình cấm/chọn bản đồ Bo1/Bo3/Bo5 và vòng quay map 60fps.',
    route: '/valorant/overlay',
    controlRoute: '/valorant/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'valorant-veto-bar',
    group: 'valorant',
    name: 'Thanh Veto Ngang (Veto Bar)',
    description: 'Dải ngang hiển thị thứ tự ban/pick/decider và bên Attack/Defense.',
    route: '/valorant/overlay/veto-bar',
    controlRoute: '/valorant/control',
    supportedParams: ['bg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'valorant-series',
    group: 'valorant',
    name: 'Chuỗi bản đồ thi đấu (Series Bar)',
    description: 'Hiển thị các map trong chuỗi BO, đội chọn, phe và điểm hiện tại.',
    route: '/valorant/overlay/series',
    controlRoute: '/valorant/control',
    supportedParams: ['bg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'valorant-lineup',
    group: 'valorant',
    name: 'Đội hình kèm Agent',
    description: '5 tuyển thủ mỗi đội kèm ảnh đặc vụ Valorant và đơn vị thi đấu.',
    route: '/valorant/overlay/lineup',
    controlRoute: '/broadcast/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
  {
    id: 'valorant-map-pool',
    group: 'valorant',
    name: 'Trạng thái Map Pool',
    description: 'Toàn bộ bản đồ hợp lệ và trạng thái còn lại, đã ban hoặc đã chọn.',
    route: '/valorant/overlay/map-pool',
    controlRoute: '/valorant/control',
    supportedParams: ['bg', 'bgimg', 'accent'],
    recommendedSize: '1920x1080',
  },
];

export function buildOverlayUrl(
  route: string,
  bg: OverlayBgOption = 'transparent',
  origin?: string
): string {
  const base =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  const sep = route.includes('?') ? '&' : '?';
  return `${base}${route}${sep}bg=${encodeURIComponent(bg)}`;
}
