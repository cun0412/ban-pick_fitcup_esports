import { useEffect, useRef, useState } from 'react';
import { BackButton } from '../../components/ui';
import { useScheduleStore, buildSchedulePayload } from '../../stores/scheduleStore';
import { useBroadcast } from '../../hooks/useBroadcast';
import { getServerNow, syncServerTime } from '../../lib/serverTime';
import { uploadAssetFile } from '../../lib/api';
import lqHeroesRaw from '../../data/lq-heroes.json';
import type { MatchStatus } from '../../stores/scheduleStore';

const ALL_HEROES = lqHeroesRaw as { id: string; name: string; image: string }[];
const BG_STYLES = [
  { value: 'gradient-blue', label: '🔵 Xanh giải đấu' },
  { value: 'gradient-dark', label: '⬛ Tối FIT CUP S3' },
  { value: 'gradient-ember', label: '🔥 Cam lửa ember' },
  { value: 'gradient-crimson', label: '♦️ Đỏ đô thể thao' },
  { value: 'custom', label: '🖼️ Ảnh nền tùy chỉnh' },
] as const;

const STATUS_OPTS: { value: MatchStatus; label: string; color: string }[] = [
  { value: 'vs', label: 'VS', color: '#3B82F6' },
  { value: 'next', label: 'NEXT', color: '#F59E0B' },
  { value: 'live', label: '🔴 LIVE', color: '#EF4444' },
  { value: 'done', label: '✓ Xong', color: '#6B7280' },
];

function HeroPickModal({
  current,
  onSelect,
  onClose,
}: {
  current: string;
  onSelect: (url: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const filtered = ALL_HEROES.filter((h) =>
    h.name.toLowerCase().includes(query.toLowerCase())
  );
  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-[#0d0f18] border border-white/15 rounded-2xl w-full max-w-3xl max-h-[80vh] flex flex-col shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10">
          <span className="font-display font-black text-lg tracking-wide text-white">Chọn tướng</span>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">✕</button>
        </div>
        <div className="px-4 py-2.5 border-b border-white/10">
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm tên tướng..."
            className="w-full bg-white/5 border border-white/15 rounded-xl px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-amber-400"
          />
        </div>
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-5 sm:grid-cols-7 md:grid-cols-9 gap-2">
          {filtered.map((h) => (
            <button
              key={h.id}
              onClick={() => { onSelect(h.image); onClose(); }}
              className={`flex flex-col items-center gap-1 p-1.5 rounded-lg hover:bg-amber-500/20 transition ${
                current === h.image ? 'ring-2 ring-amber-400 bg-amber-500/15' : ''
              }`}
            >
              <div className="w-14 h-14 rounded-lg overflow-hidden bg-black/60">
                <img src={h.image} alt={h.name} className="w-full h-full object-cover object-top" />
              </div>
              <span className="text-[9px] text-gray-300 text-center truncate max-w-full">{h.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function ScheduleControl() {
  const s = useScheduleStore();
  const { send, subscribe } = useBroadcast('schedule-channel');
  const [copied, setCopied] = useState(false);
  const [heroPickTarget, setHeroPickTarget] = useState<null | 'left' | 'right'>(null);
  const [uploadingBg, setUploadingBg] = useState<string | null>(null);

  // Đồng hồ hiển thị
  const [displaySeconds, setDisplaySeconds] = useState(s.timerPausedRemaining);
  const displayRef = useRef(displaySeconds);
  displayRef.current = displaySeconds;

  useEffect(() => {
    syncServerTime();
    s.hydrate();
  }, []);

  // Trả lời request-sync / request-schedule-sync từ Overlay mới mở
  useEffect(() => {
    return subscribe((msg) => {
      if (msg.type === 'request-sync' || msg.type === 'request-schedule-sync') {
        send('schedule-sync', buildSchedulePayload(useScheduleStore.getState()));
      }
    });
  }, [subscribe, send]);

  // Broadcast mỗi khi state thay đổi
  useEffect(() => {
    send('schedule-sync', buildSchedulePayload(s));
  }, [
    s.tournamentName, s.tournamentSub, s.roundName, s.bgStyle, s.customBg,
    s.watermarkImage, s.watermarkOpacity, s.watermarkBlur, s.matchMotion,
    s.gameIcon, s.gameLabel, s.footerLogo,
    s.heroLeft, s.heroRight, s.showHeroes, s.matches,
    s.timerRunning, s.timerDeadline, s.timerPausedRemaining, s.timerTotalSeconds,
  ]);

  // Đồng hồ local (tính theo giờ server)
  useEffect(() => {
    if (!s.timerRunning || !s.timerDeadline) {
      setDisplaySeconds(s.timerPausedRemaining);
      return;
    }
    const update = () => {
      const rem = Math.max(0, Math.ceil((s.timerDeadline! - getServerNow()) / 1000));
      setDisplaySeconds(rem);
      if (rem === 0 && s.timerRunning) s.timerPause();
    };
    update();
    const id = setInterval(update, 200);
    return () => clearInterval(id);
  }, [s.timerRunning, s.timerDeadline, s.timerPausedRemaining]);

  const overlayUrl = `${window.location.origin}/lq/overlay/schedule`;

  const fmtTime = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const ss = (sec % 60).toString().padStart(2, '0');
    return `${m}:${ss}`;
  };

  return (
    <div className="hub-modern min-h-screen bg-[#1A242E] text-[#F9F9F9] flex flex-col">
      {/* Header */}
      <header className="border-b border-[#343434] bg-[#0F1923] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BackButton fallbackTo="/quan-tri" />
          <h1 className="font-heading text-lg tracking-wider text-fc-primary uppercase">
            LỊCH THI ĐẤU OVERLAY
          </h1>
        </div>
      </header>

      <main className="flex-1 p-4 max-w-5xl w-full mx-auto flex flex-col gap-5">

        {/* === ĐỒNG HỒ ĐẾM NGƯỢC === */}
        <section className="glass rounded-2xl p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div>
              <div className="text-[11px] uppercase tracking-widest text-gray-400 mb-1">Đồng hồ đếm ngược</div>
              <div className={`font-display font-black text-5xl tabular-nums ${
                displaySeconds <= 30 ? 'text-red-400' : 'text-white'
              }`}>
                {fmtTime(displaySeconds)}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <label className="text-xs text-gray-400">Đặt thời gian:</label>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={Math.floor(s.timerTotalSeconds / 60)}
                  onChange={(e) => s.setTimerTotal(Number(e.target.value) * 60 + (s.timerTotalSeconds % 60))}
                  className="w-14 bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-center text-sm font-bold focus:outline-none focus:border-amber-400"
                />
                <span className="text-xs text-gray-400">phút</span>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={s.timerTotalSeconds % 60}
                  onChange={(e) => s.setTimerTotal(Math.floor(s.timerTotalSeconds / 60) * 60 + Number(e.target.value))}
                  className="w-14 bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-center text-sm font-bold focus:outline-none focus:border-amber-400"
                />
                <span className="text-xs text-gray-400">giây</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {s.timerRunning ? (
                  <button onClick={s.timerPause} className="flex-1 min-w-[120px] px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-display font-bold text-sm whitespace-nowrap">
                    ⏸ Tạm dừng
                  </button>
                ) : (
                  <button onClick={s.timerStart} className="flex-1 min-w-[120px] px-4 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white font-display font-bold text-sm whitespace-nowrap">
                    ▶ Bắt đầu
                  </button>
                )}
                <button onClick={() => s.timerReset()} className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 font-semibold text-sm whitespace-nowrap">
                  ↺ Reset
                </button>
                {/* Nút nhanh */}
                {[1, 3, 5, 10, 15].map((m) => (
                  <button key={m} onClick={() => s.timerReset(m * 60)} className="px-3 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold whitespace-nowrap">
                    {m}p
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* === THÔNG TIN GIẢI ĐẤU === */}
        <section className="glass rounded-2xl p-5 flex flex-col gap-3">
          <div className="text-[11px] uppercase tracking-widest text-gray-400">Thông tin giải đấu</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-gray-400">Tên giải (dòng lớn)</label>
              <input
                type="text"
                value={s.tournamentName}
                onChange={(e) => s.setTournamentName(e.target.value)}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:border-blue-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-gray-400">Phụ đề (dòng nhỏ bên dưới tên giải)</label>
              <input
                type="text"
                value={s.tournamentSub}
                onChange={(e) => s.setTournamentSub(e.target.value)}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-gray-400">Vòng đấu (góc phải overlay)</label>
              <input
                type="text"
                value={s.roundName}
                onChange={(e) => s.setRoundName(e.target.value)}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:border-amber-400"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-gray-400">Bộ môn & Logo góc dưới / bên trái</label>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => s.setGamePreset('lq')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    (s.footerLogo ?? '/logo-lq.png') === '/logo-lq.png'
                      ? 'bg-amber-500 text-black'
                      : 'bg-white/10 hover:bg-white/20 text-gray-200'
                  }`}
                >
                  Liên Quân Mobile
                </button>
                <button
                  type="button"
                  onClick={() => s.setGamePreset('valorant')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    s.footerLogo === '/logo-valorant.svg'
                      ? 'bg-amber-500 text-black'
                      : 'bg-white/10 hover:bg-white/20 text-gray-200'
                  }`}
                >
                  Valorant
                </button>
                <button
                  type="button"
                  onClick={() => {
                    s.setGameIcon('');
                    s.setGameLabel('');
                    s.setFooterLogo('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    !s.footerLogo && !s.gameIcon
                      ? 'bg-amber-500 text-black'
                      : 'bg-white/10 hover:bg-white/20 text-gray-200'
                  }`}
                >
                  Ẩn logo
                </button>
              </div>
              <div className="flex gap-2 mt-1">
                <input
                  type="text"
                  value={s.footerLogo ?? '/logo-lq.png'}
                  onChange={(e) => s.setFooterLogo(e.target.value)}
                  placeholder="URL logo góc phải dưới (vd: /logo-valorant.svg)"
                  className="flex-1 bg-black/40 border border-white/15 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-amber-400"
                />
                <label className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer flex items-center">
                  {uploadingBg === 'footerLogo' ? 'Đang tải...' : 'Tải logo'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingBg('footerLogo');
                      const res = await uploadAssetFile(f);
                      setUploadingBg(null);
                      if (res.ok && res.url) s.setFooterLogo(res.url);
                    }}
                  />
                </label>
              </div>
            </div>
          </div>
        </section>

        {/* === NỀN & GIAO DIỆN === */}
        <section className="glass rounded-2xl p-5 flex flex-col gap-3">
          <div className="text-[11px] uppercase tracking-widest text-gray-400">Nền & Giao diện</div>
          <div className="flex flex-wrap gap-2">
            {BG_STYLES.map((bg) => (
              <button
                key={bg.value}
                onClick={() => s.setBgStyle(bg.value)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                  s.bgStyle === bg.value
                    ? 'bg-amber-500 text-black'
                    : 'bg-white/10 hover:bg-white/20 text-gray-200'
                }`}
              >
                {bg.label}
              </button>
            ))}
          </div>
          {s.bgStyle === 'custom' && (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs text-gray-400">URL ảnh nền tùy chỉnh hoặc tải ảnh lên</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={s.customBg}
                  onChange={(e) => s.setCustomBg(e.target.value)}
                  placeholder="https://... hoặc /fitcup-s3-banner.jpg"
                  className="flex-1 bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-blue-400"
                />
                <label className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer flex items-center">
                  {uploadingBg === 'custom' ? 'Đang tải...' : 'Tải ảnh'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingBg('custom');
                      const res = await uploadAssetFile(f);
                      setUploadingBg(null);
                      if (res.ok && res.url) s.setCustomBg(res.url);
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {/* Hình mờ nền (Watermark) & độ mờ */}
          <div className="rounded-xl bg-black/25 border border-white/10 p-3 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-gray-300">
                {s.bgStyle === 'custom' ? 'Độ mờ ảnh nền' : 'Hình mờ nền (Watermark phủ sau màu nền)'}
              </span>
              {s.bgStyle !== 'custom' && (
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Banner FIT CUP', url: '/fitcup-s3-banner.jpg' },
                    { label: 'Logo IT NEU', url: '/logo-it-neu.png' },
                    { label: 'Tắt hình mờ', url: '' },
                  ].map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => s.setWatermarkImage(p.url)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition ${
                        (s.watermarkImage ?? '/fitcup-s3-banner.jpg') === p.url
                          ? 'bg-amber-500 text-black'
                          : 'bg-white/10 hover:bg-white/20 text-gray-300'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {s.bgStyle !== 'custom' && (
              <div className="flex gap-2">
                <input
                  type="text"
                  value={s.watermarkImage ?? '/fitcup-s3-banner.jpg'}
                  onChange={(e) => s.setWatermarkImage(e.target.value)}
                  placeholder="/fitcup-s3-banner.jpg hoặc URL ảnh..."
                  className="flex-1 bg-black/40 border border-white/15 rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-amber-400"
                />
                <label className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer flex items-center">
                  {uploadingBg === 'wm' ? 'Đang tải...' : 'Tải ảnh'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setUploadingBg('wm');
                      const res = await uploadAssetFile(f);
                      setUploadingBg(null);
                      if (res.ok && res.url) s.setWatermarkImage(res.url);
                    }}
                  />
                </label>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {s.bgStyle !== 'custom' && (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-gray-400 w-24 shrink-0">Độ rõ hình mờ</span>
                  <input
                    type="range"
                    min={0}
                    max={80}
                    value={s.watermarkOpacity ?? 24}
                    onChange={(e) => s.setWatermarkOpacity(Number(e.target.value))}
                    className="flex-1 accent-amber-400"
                  />
                  <span className="text-[11px] font-mono text-gray-300 w-9 text-right">
                    {s.watermarkOpacity ?? 24}%
                  </span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-gray-400 w-24 shrink-0">Độ mờ (Blur)</span>
                <input
                  type="range"
                  min={0}
                  max={24}
                  value={s.watermarkBlur ?? 8}
                  onChange={(e) => s.setWatermarkBlur(Number(e.target.value))}
                  className="flex-1 accent-amber-400"
                />
                <span className="text-[11px] font-mono text-gray-300 w-9 text-right">
                  {s.watermarkBlur ?? 8}px
                </span>
              </div>
            </div>
          </div>

          {/* Hiệu ứng cặp đấu */}
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <label className="text-xs text-gray-400 shrink-0">Hiệu ứng cặp đấu:</label>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => s.setMatchMotion('gentle')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  (s.matchMotion ?? 'gentle') === 'gentle'
                    ? 'bg-amber-500 text-black'
                    : 'bg-white/10 hover:bg-white/20 text-gray-300'
                }`}
              >
                Rung động nhẹ & Quét sáng
              </button>
              <button
                type="button"
                onClick={() => s.setMatchMotion('static')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                  s.matchMotion === 'static'
                    ? 'bg-amber-500 text-black'
                    : 'bg-white/10 hover:bg-white/20 text-gray-300'
                }`}
              >
                Tĩnh
              </button>
            </div>
          </div>

          {/* Hero characters */}
          <div className="flex items-center gap-3 mt-1">
            <label className="text-xs text-gray-400 shrink-0">Hiển thị ảnh tướng:</label>
            <button
              onClick={() => s.setShowHeroes(!s.showHeroes)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${s.showHeroes ? 'bg-green-600' : 'bg-white/10'}`}
            >
              {s.showHeroes ? '✓ Bật' : 'Tắt'}
            </button>
          </div>

          {s.showHeroes && (
            <div className="grid grid-cols-2 gap-4 mt-1">
              {(['left', 'right'] as const).map((side) => {
                const url = side === 'left' ? s.heroLeft : s.heroRight;
                const setUrl = side === 'left' ? s.setHeroLeft : s.setHeroRight;
                return (
                  <div key={side} className="flex flex-col gap-2">
                    <label className="text-xs text-gray-400 capitalize">Tướng {side === 'left' ? 'Trái' : 'Phải'}</label>
                    <div className="flex gap-2 items-center">
                      <div className="w-16 h-16 rounded-xl overflow-hidden bg-black/60 border border-white/15 shrink-0">
                        {url && <img src={url} alt="" className="w-full h-full object-cover object-top" />}
                      </div>
                      <div className="flex flex-col gap-1 flex-1">
                        <button
                          onClick={() => setHeroPickTarget(side)}
                          className="px-3 py-1.5 bg-blue-600/80 hover:bg-blue-500 rounded-lg text-xs font-semibold"
                        >
                          Chọn từ danh sách tướng
                        </button>
                        <input
                          type="text"
                          value={url}
                          onChange={(e) => setUrl(e.target.value)}
                          placeholder="Hoặc dán URL ảnh..."
                          className="bg-black/40 border border-white/15 rounded-lg px-2 py-1 text-xs focus:outline-none focus:border-blue-400"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* === DANH SÁCH TRẬN === */}
        <section className="glass rounded-2xl p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="text-[11px] uppercase tracking-widest text-gray-400">Danh sách trận đấu ({s.matches.length})</div>
            <button
              onClick={s.addMatch}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-xs font-bold"
            >
              + Thêm trận
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {s.matches.map((match, idx) => (
              <div key={match.id} className="bg-black/30 border border-white/10 rounded-2xl p-4 flex flex-col gap-3">
                {/* Row header: index + status + BO + move/delete */}
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="w-7 h-7 bg-white/10 rounded-full flex items-center justify-center text-xs font-black text-gray-300 shrink-0">
                    {idx + 1}
                  </span>

                  {/* Status selector */}
                  <div className="flex gap-1 flex-wrap">
                    {STATUS_OPTS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => s.updateMatch(match.id, { status: opt.value })}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                          match.status === opt.value
                            ? 'text-black'
                            : 'bg-white/10 text-gray-300 hover:bg-white/20'
                        }`}
                        style={match.status === opt.value ? { backgroundColor: opt.color } : {}}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {/* BO label */}
                  <select
                    value={match.boLabel}
                    onChange={(e) => s.updateMatch(match.id, { boLabel: e.target.value })}
                    className="bg-black/50 border border-white/15 rounded-lg px-2 py-1 text-xs text-gray-200 focus:outline-none"
                  >
                    {['BO1', 'BO3', 'BO5', 'BO2'].map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>

                  <div className="ml-auto flex gap-1">
                    <button onClick={() => s.moveMatch(match.id, 'up')} disabled={idx === 0} className="w-7 h-7 bg-white/10 hover:bg-white/20 rounded-lg text-xs disabled:opacity-30">↑</button>
                    <button onClick={() => s.moveMatch(match.id, 'down')} disabled={idx === s.matches.length - 1} className="w-7 h-7 bg-white/10 hover:bg-white/20 rounded-lg text-xs disabled:opacity-30">↓</button>
                    <button onClick={() => s.removeMatch(match.id)} className="w-7 h-7 bg-red-600/60 hover:bg-red-500 rounded-lg text-xs">✕</button>
                  </div>
                </div>

                {/* Team A | Score | Team B */}
                <div className="grid grid-cols-[1fr_auto_1fr] gap-3 items-center">
                  {/* Đội A */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-blue-400 font-bold uppercase tracking-wider">Đội A (Trái)</label>
                    <input
                      type="text"
                      value={match.teamAName}
                      onChange={(e) => s.updateMatch(match.id, { teamAName: e.target.value })}
                      placeholder="Tên đội A"
                      className="bg-black/40 border border-blue-500/40 rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:border-blue-400"
                    />
                    <input
                      type="text"
                      value={match.teamALogo}
                      onChange={(e) => s.updateMatch(match.id, { teamALogo: e.target.value })}
                      placeholder="URL logo đội A"
                      className="bg-black/40 border border-white/10 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-blue-400"
                    />
                  </div>

                  {/* Tỉ số giữa */}
                  <div className="flex flex-col items-center gap-1.5">
                    {(match.status === 'done' || match.status === 'live') ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="number" min={0} max={99}
                          value={match.scoreA}
                          onChange={(e) => s.updateMatch(match.id, { scoreA: Number(e.target.value) })}
                          className="w-12 bg-black/40 border border-white/15 rounded-lg text-center font-black text-lg focus:outline-none focus:border-amber-400"
                        />
                        <span className="text-gray-500 font-black">-</span>
                        <input
                          type="number" min={0} max={99}
                          value={match.scoreB}
                          onChange={(e) => s.updateMatch(match.id, { scoreB: Number(e.target.value) })}
                          className="w-12 bg-black/40 border border-white/15 rounded-lg text-center font-black text-lg focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    ) : (
                      <div className="text-sm font-black text-gray-500 py-2">
                        {match.status === 'next' ? 'NEXT' : 'VS'}
                      </div>
                    )}
                  </div>

                  {/* Đội B */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[10px] text-red-400 font-bold uppercase tracking-wider">Đội B (Phải)</label>
                    <input
                      type="text"
                      value={match.teamBName}
                      onChange={(e) => s.updateMatch(match.id, { teamBName: e.target.value })}
                      placeholder="Tên đội B"
                      className="bg-black/40 border border-red-500/40 rounded-xl px-3 py-2 text-sm font-bold focus:outline-none focus:border-red-400"
                    />
                    <input
                      type="text"
                      value={match.teamBLogo}
                      onChange={(e) => s.updateMatch(match.id, { teamBLogo: e.target.value })}
                      placeholder="URL logo đội B"
                      className="bg-black/40 border border-white/10 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-red-400"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Hero Pick Modal */}
      {heroPickTarget && (
        <HeroPickModal
          current={heroPickTarget === 'left' ? s.heroLeft : s.heroRight}
          onSelect={(url) => {
            if (heroPickTarget === 'left') s.setHeroLeft(url);
            else s.setHeroRight(url);
          }}
          onClose={() => setHeroPickTarget(null)}
        />
      )}
    </div>
  );
}
