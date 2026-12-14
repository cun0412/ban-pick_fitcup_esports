import { useEffect, useMemo, useRef, useState } from 'react';
import { BackButton } from '../components/ui';
import { useBroadcast } from '../hooks/useBroadcast';
import { useKeyboard } from '../hooks/useKeyboard';
import { uploadAssetFile } from '../lib/api';
import { getServerNow, syncServerTime } from '../lib/serverTime';
import {
  extractBroadcastPayload,
  useBroadcastStore,
} from '../stores/broadcastStore';
import { useSettingsStore } from '../stores/settingsStore';

type ControlTab =
  | 'live'
  | 'roster'
  | 'prepost'
  | 'standings'
  | 'master';

const MASTER_SCENES: { route: string; label: string; keyHint?: string }[] = [
  { route: '/overlay/starting', label: 'Sắp bắt đầu', keyHint: '1' },
  { route: '/overlay/preview', label: 'Giới thiệu trận', keyHint: '2' },
  { route: '/overlay/lineup', label: 'Đội hình', keyHint: '3' },
  { route: '/overlay/scorebug', label: 'Thanh tỉ số', keyHint: '4' },
  { route: '/overlay/cast', label: 'Khung cam BLV', keyHint: '5' },
  { route: '/overlay/intermission', label: 'Giải lao / BRB', keyHint: '6' },
  { route: '/overlay/result', label: 'Kết quả & MVP', keyHint: '7' },
  { route: '/overlay/standings', label: 'Bảng xếp hạng', keyHint: '8' },
  { route: '/overlay/bracket', label: 'Nhánh đấu', keyHint: '9' },
  { route: '/overlay/sponsors', label: 'Nhà tài trợ' },
  { route: '/overlay/champion', label: 'Nhà vô địch' },
  { route: '/overlay/ending', label: 'Kết thúc' },
  { route: '/overlay/pause', label: 'Tạm dừng' },
];

export default function BroadcastControl() {
  const b = useBroadcastStore();
  const settings = useSettingsStore();
  const { send, subscribe } = useBroadcast('overlay-channel');
  const [tab, setTab] = useState<ControlTab>('live');
  const [clockSec, setClockSec] = useState(b.countdownPausedRemaining);
  const autoHideTimerRef = useRef<number | null>(null);

  useEffect(() => {
    syncServerTime();
    settings.hydrate();
    b.hydrate();
  }, []);

  useEffect(() => {
    if (!b.hydrated) return;
    send('overlay-sync', extractBroadcastPayload(b));
  }, [b, send]);

  useEffect(() => {
    return subscribe((msg) => {
      if (msg.type === 'request-sync') {
        send('overlay-sync', extractBroadcastPayload(useBroadcastStore.getState()));
      }
    });
  }, [subscribe, send]);

  useEffect(() => {
    if (!b.countdownRunning || !b.countdownDeadline) {
      setClockSec(b.countdownPausedRemaining);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((b.countdownDeadline! - getServerNow()) / 1000));
      setClockSec(rem);
      if (rem === 0 && b.countdownRunning) b.countdownPause();
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => clearInterval(id);
  }, [b.countdownRunning, b.countdownDeadline, b.countdownPausedRemaining]);

  const showLowerThird = () => {
    if (autoHideTimerRef.current) clearTimeout(autoHideTimerRef.current);
    b.patchState({ lowerThirdVisible: true });
    if (b.lowerThirdAutoHideSec > 0) {
      autoHideTimerRef.current = window.setTimeout(() => {
        b.patchState({ lowerThirdVisible: false });
      }, b.lowerThirdAutoHideSec * 1000);
    }
  };

  useKeyboard(
    useMemo(
      () => ({
        escape: () => b.patchState({ lowerThirdVisible: false, pauseVisible: false }),
      }),
      [b]
    )
  );

  const fmtClock = (s: number) =>
    `${Math.floor(s / 60).toString().padStart(2, '0')}:${(s % 60).toString().padStart(2, '0')}`;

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
              Điều khiển Overlay Phát Sóng
            </h1>
            <p className="text-xs text-fc-muted-fg">
              Quản lý toàn bộ cảnh chung, đội hình tuyển thủ, bảng xếp hạng &amp; điều phối cảnh
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'live' as const, label: 'Scorebug / LowerThird / Ticker' },
            { id: 'roster' as const, label: 'Đội hình & Tuyển thủ' },
            { id: 'prepost' as const, label: 'Chờ / Giải lao / Kết quả' },
            { id: 'standings' as const, label: 'BXH / Nhánh đấu / Vô địch' },
            { id: 'master' as const, label: 'Điều phối cảnh (/overlay/master)' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition ${
                tab === t.id
                  ? 'bg-amber-500 text-black font-semibold'
                  : 'bg-white/5 hover:bg-white/10 text-gray-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">
        {tab === 'live' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Scorebug */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                  Thanh tỉ số trong trận (/overlay/scorebug)
                </h2>
                <button
                  type="button"
                  onClick={() => b.patchState({ scorebugVisible: !b.scorebugVisible })}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold ${
                    b.scorebugVisible
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white/10 text-gray-300'
                  }`}
                >
                  {b.scorebugVisible ? 'Đang HIỆN' : 'Đang ẨN'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-400">Viết tắt Đội A</label>
                  <input
                    type="text"
                    value={b.scorebugShortA}
                    onChange={(e) => b.patchState({ scorebugShortA: e.target.value })}
                    className="mt-1 w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-400">Viết tắt Đội B</label>
                  <input
                    type="text"
                    value={b.scorebugShortB}
                    onChange={(e) => b.patchState({ scorebugShortB: e.target.value })}
                    className="mt-1 w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm font-bold"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 bg-black/30 rounded-lg p-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => b.patchState({ scorebugScoreA: Math.max(0, b.scorebugScoreA - 1) })}
                    className="w-8 h-8 rounded bg-white/10 font-bold"
                  >
                    -
                  </button>
                  <span className="font-display font-bold text-2xl w-8 text-center text-blue-400">
                    {b.scorebugScoreA}
                  </span>
                  <button
                    type="button"
                    onClick={() => b.patchState({ scorebugScoreA: b.scorebugScoreA + 1 })}
                    className="w-8 h-8 rounded bg-blue-600 font-bold"
                  >
                    +
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={b.scorebugBoLabel}
                    onChange={(e) => b.patchState({ scorebugBoLabel: e.target.value })}
                    className="bg-black/50 border border-white/15 rounded px-2 py-1 text-xs"
                  >
                    <option value="BO1">BO1</option>
                    <option value="BO3">BO3</option>
                    <option value="BO5">BO5</option>
                  </select>
                  <input
                    type="number"
                    min={1}
                    max={7}
                    value={b.scorebugGameNumber}
                    onChange={(e) => b.patchState({ scorebugGameNumber: Number(e.target.value) || 1 })}
                    className="w-14 bg-black/50 border border-white/15 rounded px-2 py-1 text-xs text-center"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => b.patchState({ scorebugScoreB: Math.max(0, b.scorebugScoreB - 1) })}
                    className="w-8 h-8 rounded bg-white/10 font-bold"
                  >
                    -
                  </button>
                  <span className="font-display font-bold text-2xl w-8 text-center text-red-400">
                    {b.scorebugScoreB}
                  </span>
                  <button
                    type="button"
                    onClick={() => b.patchState({ scorebugScoreB: b.scorebugScoreB + 1 })}
                    className="w-8 h-8 rounded bg-red-600 font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">Kiểu hiển thị:</span>
                {(['center', 'corner'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => b.patchState({ scorebugStyle: st })}
                    className={`px-3 py-1.5 rounded-lg text-xs border ${
                      b.scorebugStyle === st
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-black/30 border-white/10 text-gray-300'
                    }`}
                  >
                    {st === 'center' ? 'Trên cùng giữa' : 'Góc trên trái'}
                  </button>
                ))}
              </div>
            </section>

            {/* Lower Third */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                  Lower Third (/overlay/lowerthird)
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={showLowerThird}
                    className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold"
                  >
                    Hiện
                  </button>
                  <button
                    type="button"
                    onClick={() => b.patchState({ lowerThirdVisible: false })}
                    className="px-4 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold"
                  >
                    Ẩn
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'caster' as const, label: 'BLV / Khách mời' },
                  { id: 'player' as const, label: 'Tuyển thủ' },
                  { id: 'announcement' as const, label: 'Thông báo 1 dòng' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => b.patchState({ lowerThirdMode: m.id })}
                    className={`px-2.5 py-2 rounded-lg text-xs border ${
                      b.lowerThirdMode === m.id
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-black/30 border-white/10 text-gray-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={b.lowerThirdTitle}
                  onChange={(e) => b.patchState({ lowerThirdTitle: e.target.value })}
                  placeholder="Tiêu đề / Tên"
                  className="bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={b.lowerThirdSubtitle}
                  onChange={(e) => b.patchState({ lowerThirdSubtitle: e.target.value })}
                  placeholder="Chức danh / Đội / Vai trò"
                  className="bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={b.lowerThirdBadge}
                  onChange={(e) => b.patchState({ lowerThirdBadge: e.target.value })}
                  placeholder="Nhãn (VD: BLV, MVP)"
                  className="bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm"
                />
                <div className="flex items-center gap-2">
                  <label className="text-xs text-gray-400 shrink-0">Tự ẩn (giây, 0=tắt):</label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={b.lowerThirdAutoHideSec}
                    onChange={(e) => b.patchState({ lowerThirdAutoHideSec: Number(e.target.value) || 0 })}
                    className="w-20 bg-black/40 border border-white/12 rounded-lg px-2 py-2 text-sm text-center"
                  />
                </div>
              </div>
            </section>

            {/* Ticker */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                  Dòng chữ chạy đáy (/overlay/ticker)
                </h2>
                <button
                  type="button"
                  onClick={() => b.patchState({ tickerVisible: !b.tickerVisible })}
                  className={`px-3 py-1 rounded-lg text-xs font-bold ${
                    b.tickerVisible ? 'bg-emerald-600' : 'bg-white/10'
                  }`}
                >
                  {b.tickerVisible ? 'Đang HIỆN' : 'Đang ẨN'}
                </button>
              </div>
              <textarea
                rows={3}
                value={b.tickerItems.join('\n')}
                onChange={(e) => b.patchState({ tickerItems: e.target.value.split('\n') })}
                placeholder="Mỗi dòng là một thông báo..."
                className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs"
              />
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-400">Tốc độ (giây/vòng):</span>
                <input
                  type="range"
                  min={8}
                  max={60}
                  value={b.tickerSpeedSec}
                  onChange={(e) => b.patchState({ tickerSpeedSec: Number(e.target.value) })}
                  className="flex-1 accent-amber-400"
                />
                <span className="text-xs font-mono">{b.tickerSpeedSec}s</span>
              </div>
            </section>

            {/* Cast & Pause */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                Khung cam BLV (/overlay/cast) &amp; Tạm dừng (/overlay/pause)
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400">Số ô cam:</span>
                {([1, 2] as const).map((cnt) => (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => b.patchState({ castCamCount: cnt })}
                    className={`px-3 py-1 rounded text-xs border ${
                      b.castCamCount === cnt
                        ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                        : 'bg-black/30 border-white/10'
                    }`}
                  >
                    {cnt} Cam
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={b.caster1Name}
                  onChange={(e) => b.patchState({ caster1Name: e.target.value })}
                  placeholder="Tên BLV 1"
                  className="bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                />
                <input
                  type="text"
                  value={b.caster1Title}
                  onChange={(e) => b.patchState({ caster1Title: e.target.value })}
                  placeholder="Chức danh BLV 1"
                  className="bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                />
                {b.castCamCount === 2 && (
                  <>
                    <input
                      type="text"
                      value={b.caster2Name}
                      onChange={(e) => b.patchState({ caster2Name: e.target.value })}
                      placeholder="Tên BLV 2"
                      className="bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={b.caster2Title}
                      onChange={(e) => b.patchState({ caster2Title: e.target.value })}
                      placeholder="Chức danh BLV 2"
                      className="bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                    />
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-300">Tạm dừng kỹ thuật</span>
                  <div className="flex items-center gap-2">
                    <select
                      value={b.pauseMode}
                      onChange={(e) =>
                        b.patchState({ pauseMode: e.target.value as 'banner' | 'fullscreen' })
                      }
                      className="bg-black/50 border border-white/15 rounded px-2 py-1 text-xs"
                    >
                      <option value="banner">Banner nhỏ</option>
                      <option value="fullscreen">Toàn màn hình</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => b.patchState({ pauseVisible: !b.pauseVisible })}
                      className={`px-3 py-1 rounded text-xs font-bold ${
                        b.pauseVisible ? 'bg-red-600' : 'bg-white/10'
                      }`}
                    >
                      {b.pauseVisible ? 'Đang HIỆN' : 'Đang ẨN'}
                    </button>
                  </div>
                </div>
                <input
                  type="text"
                  value={b.pauseMessage}
                  onChange={(e) => b.patchState({ pauseMessage: e.target.value })}
                  className="w-full bg-black/40 border border-white/12 rounded px-3 py-1.5 text-xs"
                />
              </div>
            </section>
          </div>
        )}

        {tab === 'roster' && (
          <div className="space-y-5">
            {/* Thông tin 2 đội dùng chung */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { label: 'Đội A (Trái)', team: settings.teamA, update: settings.updateTeamA },
                { label: 'Đội B (Phải)', team: settings.teamB, update: settings.updateTeamB },
              ].map((item, idx) => (
                <div key={idx} className="space-y-2 bg-black/30 border border-white/10 rounded-lg p-3.5">
                  <div className="text-xs font-semibold text-amber-400">{item.label}</div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.team.name}
                      onChange={(e) => item.update({ name: e.target.value })}
                      placeholder="Tên đội"
                      className="flex-1 bg-black/40 border border-white/12 rounded px-3 py-1.5 text-sm font-bold"
                    />
                    <input
                      type="color"
                      value={item.team.color}
                      onChange={(e) => item.update({ color: e.target.value })}
                      className="w-9 h-9 rounded bg-transparent cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.team.logo}
                      onChange={(e) => item.update({ logo: e.target.value })}
                      placeholder="URL logo đội"
                      className="flex-1 bg-black/40 border border-white/12 rounded px-3 py-1.5 text-xs"
                    />
                    <label className="px-3 py-1.5 rounded bg-white/10 hover:bg-white/20 text-xs cursor-pointer">
                      Upload
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          const r = await uploadAssetFile(f);
                          if (r.ok && r.url) item.update({ logo: r.url });
                        }}
                      />
                    </label>
                  </div>
                </div>
              ))}
            </section>

            {/* Hiển thị lineup */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">Hiển thị trên /overlay/lineup:</span>
              {(['both', 'left', 'right'] as const).map((side) => (
                <button
                  key={side}
                  type="button"
                  onClick={() => b.patchState({ lineupSide: side })}
                  className={`px-3 py-1.5 rounded-lg text-xs border ${
                    b.lineupSide === side
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-[#11141c] border-white/10 text-gray-300'
                  }`}
                >
                  {side === 'both' ? 'Cả hai đội' : side === 'left' ? 'Chỉ Đội Trái' : 'Chỉ Đội Phải'}
                </button>
              ))}
            </div>

            {/* 5 tuyển thủ mỗi đội */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {(['A', 'B'] as const).map((side) => {
                const list = side === 'A' ? b.playersA : b.playersB;
                const teamName = side === 'A' ? settings.teamA.name : settings.teamB.name;
                return (
                  <section
                    key={side}
                    className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-3"
                  >
                    <h3 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                      Đội hình {teamName} (5 tuyển thủ)
                    </h3>
                    {list.map((p, idx) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-lg bg-black/30 border border-white/10 grid grid-cols-2 sm:grid-cols-3 gap-2"
                      >
                        <input
                          type="text"
                          value={p.ign}
                          onChange={(e) => b.updatePlayer(side, idx, { ign: e.target.value })}
                          placeholder="ID thi đấu"
                          className="bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs font-bold"
                        />
                        <input
                          type="text"
                          value={p.fullName}
                          onChange={(e) => b.updatePlayer(side, idx, { fullName: e.target.value })}
                          placeholder="Họ và tên"
                          className="bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={p.role}
                          onChange={(e) => b.updatePlayer(side, idx, { role: e.target.value })}
                          placeholder="Vị trí / Vai trò"
                          className="bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={p.unit}
                          onChange={(e) => b.updatePlayer(side, idx, { unit: e.target.value })}
                          placeholder="Đơn vị / Trường"
                          className="bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          value={p.agent || ''}
                          onChange={(e) => b.updatePlayer(side, idx, { agent: e.target.value })}
                          placeholder="Agent (Valorant)"
                          className="bg-black/40 border border-white/12 rounded px-2.5 py-1.5 text-xs"
                        />
                        <div className="flex items-center gap-1">
                          <input
                            type="text"
                            value={p.photoUrl}
                            onChange={(e) => b.updatePlayer(side, idx, { photoUrl: e.target.value })}
                            placeholder="URL ảnh"
                            className="flex-1 min-w-0 bg-black/40 border border-white/12 rounded px-2 py-1.5 text-xs"
                          />
                          <label className="px-2 py-1.5 rounded bg-white/10 hover:bg-white/20 text-[11px] cursor-pointer shrink-0">
                            Ảnh
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const r = await uploadAssetFile(f);
                                if (r.ok && r.url) b.updatePlayer(side, idx, { photoUrl: r.url });
                              }}
                            />
                          </label>
                        </div>
                      </div>
                    ))}
                  </section>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'prepost' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Countdown & Starting / Intermission / Ending */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                Đồng hồ đếm ngược chung (Starting / Giải lao)
              </h2>
              <div className="flex items-center justify-between gap-4 bg-black/35 rounded-lg p-4">
                <div className="font-display font-bold text-4xl tabular-nums">
                  {fmtClock(clockSec)}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {b.countdownRunning ? (
                    <button
                      type="button"
                      onClick={b.countdownPause}
                      className="px-4 py-2 rounded-lg bg-amber-500 text-black font-bold text-xs"
                    >
                      Tạm dừng
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={b.countdownStart}
                      className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs"
                    >
                      Bắt đầu
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => b.countdownReset()}
                    className="px-3 py-2 rounded-lg bg-white/10 text-xs"
                  >
                    Reset
                  </button>
                  {[3, 5, 10, 15].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => b.countdownReset(m * 60)}
                      className="px-2.5 py-2 rounded-lg bg-white/5 hover:bg-white/15 text-xs"
                    >
                      {m}p
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="text-xs text-gray-400 block">Trận mở màn (/overlay/starting)</label>
                <input
                  type="text"
                  value={b.startingOpeningMatch}
                  onChange={(e) => b.patchState({ startingOpeningMatch: e.target.value })}
                  className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm"
                />
                <label className="text-xs text-gray-400 block">Trận tiếp theo (/overlay/intermission)</label>
                <input
                  type="text"
                  value={b.intermissionNextMatch}
                  onChange={(e) => b.patchState({ intermissionNextMatch: e.target.value })}
                  className="w-full bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={b.intermissionLastMatch}
                    onChange={(e) => b.patchState({ intermissionLastMatch: e.target.value })}
                    placeholder="Trận vừa xong"
                    className="col-span-1 bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    value={b.intermissionLastScoreA}
                    onChange={(e) => b.patchState({ intermissionLastScoreA: Number(e.target.value) })}
                    className="bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs text-center"
                  />
                  <input
                    type="number"
                    value={b.intermissionLastScoreB}
                    onChange={(e) => b.patchState({ intermissionLastScoreB: Number(e.target.value) })}
                    className="bg-black/40 border border-white/12 rounded-lg px-3 py-2 text-xs text-center"
                  />
                </div>
              </div>
            </section>

            {/* Preview & Result & Ending */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                Giới thiệu trận (/overlay/preview) &amp; Kết quả (/overlay/result)
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <input
                  type="text"
                  value={b.previewBoLabel}
                  onChange={(e) => b.patchState({ previewBoLabel: e.target.value })}
                  placeholder="BO3"
                  className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  value={b.previewMatchTime}
                  onChange={(e) => b.patchState({ previewMatchTime: e.target.value })}
                  placeholder="19:30"
                  className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  value={b.previewRecordA}
                  onChange={(e) => b.patchState({ previewRecordA: e.target.value })}
                  placeholder="Thành tích A"
                  className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs"
                />
                <input
                  type="text"
                  value={b.previewRecordB}
                  onChange={(e) => b.patchState({ previewRecordB: e.target.value })}
                  placeholder="Thành tích B"
                  className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs"
                />
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="text-xs font-semibold text-gray-300">Kết quả chung cuộc &amp; MVP</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <input
                    type="number"
                    value={b.resultScoreA}
                    onChange={(e) => b.patchState({ resultScoreA: Number(e.target.value) })}
                    className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs text-center font-bold"
                  />
                  <input
                    type="number"
                    value={b.resultScoreB}
                    onChange={(e) => b.patchState({ resultScoreB: Number(e.target.value) })}
                    className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs text-center font-bold"
                  />
                  <input
                    type="text"
                    value={b.resultMvpIgn}
                    onChange={(e) => b.patchState({ resultMvpIgn: e.target.value })}
                    placeholder="MVP ID"
                    className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs"
                  />
                  <select
                    value={b.resultMvpTeam}
                    onChange={(e) => b.patchState({ resultMvpTeam: e.target.value as 'A' | 'B' })}
                    className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs"
                  >
                    <option value="A">Đội A</option>
                    <option value="B">Đội B</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={b.resultMvpRole}
                    onChange={(e) => b.patchState({ resultMvpRole: e.target.value })}
                    placeholder="Vai trò MVP"
                    className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={b.resultMvpPhoto}
                    onChange={(e) => b.patchState({ resultMvpPhoto: e.target.value })}
                    placeholder="URL ảnh MVP"
                    className="bg-black/40 border border-white/12 rounded px-2.5 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="text-xs font-semibold text-gray-300">Kết thúc (/overlay/ending)</div>
                <input
                  type="text"
                  value={b.endingTitle}
                  onChange={(e) => b.patchState({ endingTitle: e.target.value })}
                  className="w-full bg-black/40 border border-white/12 rounded px-3 py-2 text-xs font-bold"
                />
                <input
                  type="text"
                  value={b.endingSubtitle}
                  onChange={(e) => b.patchState({ endingSubtitle: e.target.value })}
                  className="w-full bg-black/40 border border-white/12 rounded px-3 py-2 text-xs"
                />
              </div>
            </section>
          </div>
        )}

        {tab === 'standings' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Bảng xếp hạng */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                  Bảng xếp hạng (/overlay/standings)
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    b.patchState({
                      standingsGroups: [
                        ...b.standingsGroups,
                        {
                          id: Math.random().toString(36).slice(2, 9),
                          name: `Bảng ${String.fromCharCode(65 + b.standingsGroups.length)}`,
                          rows: [
                            { id: Math.random().toString(36).slice(2, 9), teamName: 'Đội mới', logo: '', played: 0, won: 0, lost: 0, diff: 0, points: 0 },
                          ],
                        },
                      ],
                    })
                  }
                  className="px-3 py-1 rounded bg-amber-500 text-black text-xs font-bold"
                >
                  + Thêm bảng
                </button>
              </div>

              {b.standingsGroups.map((grp, gIdx) => (
                <div key={grp.id} className="p-3 rounded-lg bg-black/30 border border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={grp.name}
                      onChange={(e) => {
                        const next = [...b.standingsGroups];
                        next[gIdx] = { ...grp, name: e.target.value };
                        b.patchState({ standingsGroups: next });
                      }}
                      className="bg-black/40 border border-white/12 rounded px-2.5 py-1 text-xs font-bold"
                    />
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const next = [...b.standingsGroups];
                          next[gIdx] = {
                            ...grp,
                            rows: [
                              ...grp.rows,
                              { id: Math.random().toString(36).slice(2, 9), teamName: 'Đội mới', logo: '', played: 0, won: 0, lost: 0, diff: 0, points: 0 },
                            ],
                          };
                          b.patchState({ standingsGroups: next });
                        }}
                        className="px-2 py-1 rounded bg-white/10 text-xs"
                      >
                        + Đội
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          b.patchState({
                            standingsGroups: b.standingsGroups.filter((x) => x.id !== grp.id),
                          })
                        }
                        className="px-2 py-1 rounded bg-red-500/20 text-xs text-red-300"
                      >
                        Xóa bảng
                      </button>
                    </div>
                  </div>

                  {grp.rows.map((row, rIdx) => (
                    <div key={row.id} className="grid grid-cols-7 gap-1.5 items-center text-xs">
                      <input
                        type="text"
                        value={row.teamName}
                        onChange={(e) => {
                          const next = [...b.standingsGroups];
                          const rows = [...grp.rows];
                          rows[rIdx] = { ...row, teamName: e.target.value };
                          next[gIdx] = { ...grp, rows };
                          b.patchState({ standingsGroups: next });
                        }}
                        className="col-span-2 bg-black/40 border border-white/12 rounded px-2 py-1"
                        placeholder="Tên đội"
                      />
                      {(['played', 'won', 'lost', 'diff', 'points'] as const).map((field) => (
                        <input
                          key={field}
                          type="number"
                          value={row[field]}
                          onChange={(e) => {
                            const next = [...b.standingsGroups];
                            const rows = [...grp.rows];
                            rows[rIdx] = { ...row, [field]: Number(e.target.value) };
                            next[gIdx] = { ...grp, rows };
                            b.patchState({ standingsGroups: next });
                          }}
                          title={field}
                          className="bg-black/40 border border-white/12 rounded px-1.5 py-1 text-center"
                        />
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </section>

            {/* Nhánh đấu & Nhà vô địch */}
            <section className="rounded-xl bg-[#11141c] border border-white/10 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                  Nhánh đấu (/overlay/bracket)
                </h2>
                <div className="flex items-center gap-2">
                  <select
                    value={b.bracketFormat}
                    onChange={(e) =>
                      b.patchState({
                        bracketFormat: e.target.value as 'single4' | 'single8' | 'single16' | 'double',
                      })
                    }
                    className="bg-black/50 border border-white/15 rounded px-2 py-1 text-xs"
                  >
                    <option value="single4">Loại trực tiếp 4 đội</option>
                    <option value="single8">Loại trực tiếp 8 đội</option>
                    <option value="single16">Loại trực tiếp 16 đội</option>
                    <option value="double">Nhánh thắng / Nhánh thua</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      b.patchState({
                        bracketMatches: [
                          ...b.bracketMatches,
                          {
                            id: Math.random().toString(36).slice(2, 9),
                            roundLabel: 'Trận mới',
                            bracket: 'upper',
                            teamA: 'Đội A',
                            teamB: 'Đội B',
                            scoreA: 0,
                            scoreB: 0,
                          },
                        ],
                      })
                    }
                    className="px-2.5 py-1 rounded bg-amber-500 text-black text-xs font-bold"
                  >
                    + Trận
                  </button>
                </div>
              </div>

              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {b.bracketMatches.map((m, idx) => (
                  <div key={m.id} className="p-2.5 rounded bg-black/30 border border-white/10 grid grid-cols-12 gap-1.5 items-center text-xs">
                    <input
                      type="text"
                      value={m.roundLabel}
                      onChange={(e) => {
                        const next = [...b.bracketMatches];
                        next[idx] = { ...m, roundLabel: e.target.value };
                        b.patchState({ bracketMatches: next });
                      }}
                      className="col-span-3 bg-black/40 border border-white/12 rounded px-2 py-1"
                    />
                    <input
                      type="text"
                      value={m.teamA}
                      onChange={(e) => {
                        const next = [...b.bracketMatches];
                        next[idx] = { ...m, teamA: e.target.value };
                        b.patchState({ bracketMatches: next });
                      }}
                      className="col-span-3 bg-black/40 border border-white/12 rounded px-2 py-1"
                    />
                    <input
                      type="number"
                      value={m.scoreA}
                      onChange={(e) => {
                        const next = [...b.bracketMatches];
                        next[idx] = { ...m, scoreA: Number(e.target.value) };
                        b.patchState({ bracketMatches: next });
                      }}
                      className="col-span-1 bg-black/40 border border-white/12 rounded px-1 py-1 text-center"
                    />
                    <input
                      type="number"
                      value={m.scoreB}
                      onChange={(e) => {
                        const next = [...b.bracketMatches];
                        next[idx] = { ...m, scoreB: Number(e.target.value) };
                        b.patchState({ bracketMatches: next });
                      }}
                      className="col-span-1 bg-black/40 border border-white/12 rounded px-1 py-1 text-center"
                    />
                    <input
                      type="text"
                      value={m.teamB}
                      onChange={(e) => {
                        const next = [...b.bracketMatches];
                        next[idx] = { ...m, teamB: e.target.value };
                        b.patchState({ bracketMatches: next });
                      }}
                      className="col-span-3 bg-black/40 border border-white/12 rounded px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...b.bracketMatches];
                        next[idx] = { ...m, live: !m.live };
                        b.patchState({ bracketMatches: next });
                      }}
                      className={`col-span-1 py-1 rounded text-[10px] font-bold ${
                        m.live ? 'bg-red-600 text-white' : 'bg-white/10 text-gray-400'
                      }`}
                    >
                      LIVE
                    </button>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-xs font-semibold text-amber-400 uppercase tracking-widest">
                  Nhà vô địch (/overlay/champion)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={b.championTeamName}
                    onChange={(e) => b.patchState({ championTeamName: e.target.value })}
                    placeholder="Tên đội vô địch"
                    className="bg-black/40 border border-white/12 rounded px-3 py-2 text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={b.championTeamLogo}
                    onChange={(e) => b.patchState({ championTeamLogo: e.target.value })}
                    placeholder="URL logo vô địch"
                    className="bg-black/40 border border-white/12 rounded px-3 py-2 text-xs"
                  />
                </div>
                <input
                  type="text"
                  value={b.championRosterText}
                  onChange={(e) => b.patchState({ championRosterText: e.target.value })}
                  placeholder="Danh sách thành viên đội vô địch"
                  className="w-full bg-black/40 border border-white/12 rounded px-3 py-2 text-xs"
                />
              </div>
            </section>
          </div>
        )}

        {tab === 'master' && (
          <section className="rounded-xl bg-[#11141c] border border-white/10 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Điều phối cảnh tổng hợp (/overlay/master)
                </h2>
                <p className="text-xs text-gray-400">
                  Bấm để chuyển cảnh tức thì trên Browser Source duy nhất trong OBS
                </p>
              </div>
              <a
                href={`${window.location.origin}/overlay/master`}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold"
              >
                Mở /overlay/master
              </a>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {MASTER_SCENES.map((sc) => {
                const active = b.masterActiveScene === sc.route;
                return (
                  <button
                    key={sc.route}
                    type="button"
                    onClick={() => b.patchState({ masterActiveScene: sc.route })}
                    className={`p-4 rounded-xl border text-left transition ${
                      active
                        ? 'bg-amber-500/20 border-amber-400 text-white'
                        : 'bg-black/35 border-white/10 text-gray-300 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-sm">{sc.label}</span>
                      {sc.keyHint && (
                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono">
                          {sc.keyHint}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-gray-400 mt-1">{sc.route}</div>
                  </button>
                );
              })}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
